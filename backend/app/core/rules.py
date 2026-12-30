"""Pure game rules from RULES.md: the engine decides, the LLM only speaks.

No DB access, no LLM calls — callers pass plain values/objects in and get
decisions out, so every rule is unit-testable without Neon or Gemini.
One game = one playthrough of one case: 3 rounds, then one accusation.
"""

from db.cases_models import Evidence, EvidenceKind, Fact
from db.game_models import Difficulty, GameEvidence, SuspectStatus

MAX_ROUNDS = 3
MAX_DISCARDS_PER_ROUND = 2


# value onto the game at creation.
QUESTIONS_PER_ROUND = {"easy": 8, "normal": 7 , "hard" : 6 }


def questions_for_difficulty(difficulty: Difficulty | str) -> int:
    """Questions allowed per round (accepts the enum or 'easy'/'normal'/'hard')."""
    key = difficulty.value if isinstance(difficulty, Difficulty) else str(difficulty)
    try:
        return QUESTIONS_PER_ROUND[key]
    except KeyError:
        raise ValueError(f"Unknown difficulty: {difficulty!r}") from None


def questions_left(questions_per_round: int, detective_questions_used: int) -> int:
    """Questions remaining THIS round. Derived, never stored: the caller
    counts this round's detective messages. Each question costs exactly 1
    (a played card costs nothing extra), unused questions never carry
    over (the count is per-round), floored at 0."""
    return max(0, questions_per_round - detective_questions_used)


def can_ask(
    *,
    suspect_status: SuspectStatus | str,
    questions_per_round: int,
    detective_questions_used: int,
) -> bool:
    """May the detective ask this suspect now? (RULES.md 3, 5, 6)

    False if the suspect was discarded, or no questions remain — the
    route maps False to HTTP 409. Notebook/notes/suspicion meter cost
    nothing and are NOT gated by this."""
    try:
        status = SuspectStatus(suspect_status)
    except ValueError:
        return False
    return status == SuspectStatus.active and questions_left(
        questions_per_round, detective_questions_used
    ) > 0


def _validate_round(round_no: int) -> None:
    if not 1 <= round_no <= MAX_ROUNDS:
        raise ValueError(f"Round must be 1..{MAX_ROUNDS}, got {round_no}")


def round_after(current_round: int) -> int | None:
    """Next round number, or None after round 3 (move to accusation)."""
    _validate_round(current_round)
    return current_round + 1 if current_round < MAX_ROUNDS else None


def fact_is_unlocked(fact: Fact, presented_evidence_ids: set[int]) -> bool:
    """RULES.md 8: a fact opens only if its unlock card was played on
    THIS suspect. The caller passes this game's presented ids for this
    suspect; ids only accumulate, so an opened fact stays open."""
    return (
        fact.unlock_evidence_id is None
        or fact.unlock_evidence_id in presented_evidence_ids
    )


def filter_unlocked_facts(
    known_facts: list[Fact], presented_evidence_ids: set[int]
) -> list[Fact]:
    """The subset of a suspect's known facts usable in a prompt right now.
    (Canonical home of the filter currently inlined in knowledge.py.)"""
    return [f for f in known_facts if fact_is_unlocked(f, presented_evidence_ids)]


def accepted_fact_ids(reported_ids: list[str], allowed_ids: set[str]) -> list[str]:
    """RULES.md 22: model-reported fact ids kept ONLY if they were in this
    suspect's allowed list — reported order preserved, duplicates removed.
    Invented ids are silently dropped here; guardrails handle the reply."""
    seen: set[str] = set()
    accepted: list[str] = []
    for fid in reported_ids:
        if fid in allowed_ids and fid not in seen:
            seen.add(fid)
            accepted.append(fid)
    return accepted


def can_present_card(
    presented_evidence_id: int | None, owned_evidence_ids: set[int]
) -> bool:
    """RULES.md 7: a card can be played only if it's in the detective's
    hand (played on exactly one suspect — the message row records which).
    None (no card with this question) is always allowed."""
    return presented_evidence_id is None or presented_evidence_id in owned_evidence_ids


def card_granted_by_fact(fact: Fact, owned_evidence_ids: set[int]) -> int | None:
    """RULES.md 9: when a revealed fact grants a card, return its id so
    the caller adds it to the hand — ONCE only. Already owned -> None."""
    if fact.grants_evidence_id is None or fact.grants_evidence_id in owned_evidence_ids:
        return None
    return fact.grants_evidence_id


def routine_evidence_for_round(
    evidence_items: list[Evidence], round_no: int
) -> list[Evidence]:
    """RULES.md 1, 10, 13: routine cards available at the START of
    `round_no`. Creation calls this with 1 (starting hand); ending round
    N calls it with N+1. Earned cards never appear here (play-only)."""
    _validate_round(round_no)
    return [
        e for e in evidence_items
        if e.kind == EvidenceKind.routine and e.release_round == round_no
    ]


def routine_card_is_valid(card: Evidence) -> bool:
    """RULES.md 10: routine cards never hold a case-solving clue (never
    is_key_clue) and always have a release round 1..3. Earned cards are
    constrained by play instead, so they pass here."""
    if card.kind != EvidenceKind.routine:
        return True
    return (
        card.release_round is not None
        and 1 <= card.release_round <= MAX_ROUNDS
        and not card.is_key_clue
    )


def can_discard(*, round_no: int, discarded_this_round: int) -> bool:
    """RULES.md 12: discards only at the end of rounds 1 and 2, up to 2
    per round, final in v1 (no undiscard). Discarded suspects remain
    accusable — that is decided at accusation time, not here."""
    return round_no in (1, 2) and 0 <= discarded_this_round < MAX_DISCARDS_PER_ROUND


def validate_bulk_discards(
    *,
    round_no: int,
    already_discarded_this_round: int,
    requested_ids: list[int],
    valid_suspect_ids: set[int],
    already_discarded_ids: set[int],
) -> list[str]:
    """Validate one bulk discard request for POST /end-round.

    Returns error strings (empty = valid) so the route/node can reject
    the whole request atomically — no partial discards. Discarding is
    final in v1, but discarded suspects remain accusable later."""
    errors: list[str] = []

    if len(requested_ids) > MAX_DISCARDS_PER_ROUND:
        errors.append(f"At most {MAX_DISCARDS_PER_ROUND} suspects may be discarded per round")
    if len(set(requested_ids)) != len(requested_ids):
        errors.append("Discard list contains duplicates")
    if round_no not in (1, 2) and requested_ids:
        errors.append("Discards are only allowed at the end of rounds 1 and 2")
    if already_discarded_this_round + len(set(requested_ids)) > MAX_DISCARDS_PER_ROUND:
        errors.append(f"At most {MAX_DISCARDS_PER_ROUND} suspects may be discarded per round")

    unknown_ids = [sid for sid in requested_ids if sid not in valid_suspect_ids]
    if unknown_ids:
        errors.append(f"Suspects not in this game: {unknown_ids}")

    already_ids = [sid for sid in requested_ids if sid in already_discarded_ids]
    if already_ids:
        errors.append(f"Suspects already discarded: {already_ids}")

    return errors


def should_give_captains_nudge(round_no: int, game_evidence: list[GameEvidence]) -> bool:
    """RULES.md 13: at the end of rounds 1 and 2, if the detective earned
    NO card this round, the captain gives a vague nudge. 'Earned' = a hand
    row from this round granted by a fact (unlocked_by_fact_id set);
    routine arrivals don't count as earned. Ending a round early simply
    means fewer chances to have earned one — unused questions are lost."""
    if round_no not in (1, 2):
        return False
    earned_this_round = any(
        g.unlocked_in_round == round_no and g.unlocked_by_fact_id is not None
        for g in game_evidence
    )
    return not earned_this_round


def validate_accusation(
    *,
    round_no: int,
    phase: str,
    already_accused: bool,
    accused_suspect_id: int,
    valid_suspect_ids: set[int],
) -> list[str]:
    """RULES.md 15: exactly ONE accusation per game, only after round 3
    has ENDED (game status == "accusation" — set by end_round_node when
    round 3 closes), naming one suspect. No motive, no evidence cards
    required. Discarded suspects are still valid choices — pass ALL case
    suspect ids in valid_suspect_ids whatever their status. Returns
    errors (empty = valid) so the route can reply 422 with everything
    wrong at once."""
    errors: list[str] = []
    if already_accused:
        errors.append("This game already has its one accusation")
    if phase != "accusation":
        errors.append("Accusation is only allowed after round 3 ends")
    if accused_suspect_id not in valid_suspect_ids:
        errors.append("Accused suspect is not part of this case")
    return errors


def is_winning_accusation(accused_suspect_id: int, killer_ids: set[int]) -> bool:
    """RULES.md 16: right killer = detective wins; any other = loses.
    killer_ids is a set so a future 2nd killer needs no rule change.
    The game then ends and Truth Replay unlocks (RULES.md 17) — that
    gating lives in the replay route, not here. Points, if ever added,
    belong in scoring.py."""
    return accused_suspect_id in killer_ids
