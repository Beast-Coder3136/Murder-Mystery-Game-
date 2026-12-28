"""LangGraph state for one game run.

WHY this is small: the DATABASE is the source of truth (messages,
claims, hand, discards all live in tables). The graph state is only
the checkpointed control flow — which phase we're in, which round,
and scratch values for the turn currently being processed — so a run
can resume after a restart without re-asking or re-granting cards.
Nodes return partial dicts; LangGraph merges them into this.
"""

from typing import Literal, TypedDict

from db.game_models import Difficulty

# Graph-internal phase (finer than the DB's in_progress/finished status).
Phase = Literal["briefing", "interrogation", "end_round", "accusation", "finished"]


class GameState(TypedDict, total=False):
    """Everything a graph node may read/write. total=False: a node only
    sets the keys it changes; the rest keep their checkpointed values.

    Invariant: game_id/case_id/difficulty/questions_per_round are set
    by initial_state() at creation and never change afterwards
    (questions_per_round is the snapshot taken at game creation).
    """

    # --- identity & control (persist for the whole run) ---
    game_id: str            # games.id as str — also the LangGraph thread_id
    case_id: int            # cases.id (one game = one case)
    difficulty: str         # "easy" | "hard" (stored on the game row)
    questions_per_round: int
    current_round: int      # 1..3
    phase: Phase

    # --- current question (this turn only, overwritten each ask) ---
    suspect_id: int | None               # suspects.id being questioned
    question: str                        # detective's free-text question
    presented_evidence_id: int | None    # card played with it, if any

    # --- current reply (this turn only) ---
    # NOTE: the system prompt is deliberately NOT stored — it's rebuilt
    # by knowledge.build_prompt() on every ask from DB state.
    last_answer: str | None
    used_fact_keys: list[str]            # accepted ids only (rules.py)
    new_claims: list[str]                # suspect's claims from last_answer
    newly_granted_evidence_ids: list[int]  # cards earned by this reply

    # --- end-of-round scratch (rounds 1 and 2 only) ---
    discarded_this_round: int            # reset to 0 each new round
    discard_suspect_ids: list[int]       # bulk discards for this end-round request
    discarded_suspect_ids: list[int]     # suspects actually discarded by end_round_node
    routine_evidence_released_ids: list[int]  # cards added for next round
    captains_nudge: str | None           # set iff no card was earned

    # --- accusation (after round 3, exactly once) ---
    accused_suspect_id: int | None
    accusation_won: bool | None          # None until accused; then win/lose


def initial_state(
    *,
    game_id: str,
    case_id: int,
    difficulty: Difficulty | str,
    questions_per_round: int,
) -> GameState:
    """Build the starting state for a newly created game (briefing, round 1)."""
    return {
        "game_id": game_id,
        "case_id": case_id,
        "difficulty": difficulty.value if isinstance(difficulty, Difficulty) else str(difficulty),
        "questions_per_round": questions_per_round,
        "current_round": 1,
        "phase": "briefing",
        "suspect_id": None,
        "question": "",
        "presented_evidence_id": None,
        "last_answer": None,
        "used_fact_keys": [],
        "new_claims": [],
        "newly_granted_evidence_ids": [],
        "discarded_this_round": 0,
        "discard_suspect_ids": [],
        "discarded_suspect_ids": [],
        "routine_evidence_released_ids": [],
        "captains_nudge": None,
        "accused_suspect_id": None,
        "accusation_won": None,
    }
