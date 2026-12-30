"""LangGraph nodes: one function per phase transition.

GRAPH SHAPE (per HTTP request; the checkpoint resumes between requests):
  START --route_by_phase--> setup ─────────────────────────────► END
                          -> interrogate -> persist_reply ────► END
                          -> discard ──(suspect_id set)───────► END (stay)
                          -> discard ──(suspect_id None)──────► end_round -> END
                          -> accuse ──────────────────────────► END

The game DB rows are created by POST /api/games BEFORE the graph runs;
setup_node only loads/validates them. Nodes re-read the DB every turn
(the DB is the source of truth) and return partial state updates.
Errors raise ValueError — the API layer maps them to HTTP codes
(e.g. cannot-ask -> 409, invalid accusation -> 422) later.
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from agents.suspect import ask_suspect
from core import rules
from core.knowledge import build_prompt
from db.cases_models import Case, Fact, Suspect 
from db.game_models import (
    Accusation,
    Claim,
    Game,
    GameEvidence,
    GameSuspect,
    GameStatus,
    Message,
    MessageRole,
    SuspectStatus
)
from db.session import SessionLocal
from graph.state import GameState


def _game_id(state: GameState) -> uuid.UUID:
    return uuid.UUID(state["game_id"])


def _load_game(db, state: GameState) -> Game:
    game = db.get(Game, _game_id(state))
    if game is None:
        raise ValueError(f"Game not found: {state.get('game_id')}")
    return game


def _owned_evidence_ids(db, game_id: uuid.UUID) -> set[int]:
    return set(
        db.scalars(
            select(GameEvidence.evidence_id).where(GameEvidence.game_id == game_id)
        )
    )


def _detective_question_count(db, game_id: uuid.UUID, round_no: int) -> int:
    """Questions used this round — derived from messages, never stored."""
    return db.scalar(
        select(func.count(Message.id)).where(
            Message.game_id == game_id,
            Message.round_no == round_no,
            Message.role == MessageRole.detective,
        )
    ) or 0


def _presented_ids_for(
    db, game_id: uuid.UUID, suspect_id: int, current_presented_id: int | None
) -> set[int]:
    """Evidence ids already played on this suspect in this game.

    Includes the card played with THIS question: confronting with it is
    what opens facts for this very reply. Once a message row exists the
    card stays presented for the rest of the game (RULES.md 8).
    """
    ids = set(
        db.scalars(
            select(Message.presented_evidence_id).where(
                Message.game_id == game_id,
                Message.suspect_id == suspect_id,
                Message.presented_evidence_id.is_not(None),
            )
        )
    )
    if current_presented_id is not None:
        ids.add(current_presented_id)
    return ids


# ---------------------------------------------------------------- setup 
## Loading the game 
def setup_node(state: GameState) -> dict:
    """Load the API-created game row into state; move briefing -> interrogation.
    Creates NO rows (POST /api/games already did) and is idempotent, so
    resuming it after a restart is harmless.
    """
    with SessionLocal() as db:
        game = _load_game(db, state)
        return {
            "case_id": game.case_id,
            "difficulty": game.difficulty.value,
            "questions_per_round": game.questions_per_round,
            "current_round": game.current_round,
            "phase": "interrogation",
        }


# ------------------------------------------------------- interrogation
def interrogate_node(state: GameState) -> dict:
    """Validate the question, build this suspect's prompt, ask Gemini.
    Writes ONLY scratch state (last_answer/new_claims/used_fact_keys);
    persist_reply_node does the DB writes, so a crash between the two
    resumes without calling Gemini again. The DB session is closed
    before the LLM call — we never hold a connection while waiting.
    """
    suspect_id = state.get("suspect_id")
    if suspect_id is None:
        raise ValueError("suspect_id is required to ask a question")
    question = (state.get("question") or "").strip()
    if not question:
        raise ValueError("question is required")
    with SessionLocal() as db:
        # ONE eager-loaded query replaces the old chain of db.get() calls:
        # game + game_suspects (with suspect.facts) + game_evidence arrive
        # together, so status/facts/hand are in memory — no lazy loads.
        game = db.scalar(
            select(Game)
            .where(Game.id == _game_id(state))
            .options(
                selectinload(Game.game_suspects)
                .joinedload(GameSuspect.suspect)
                .selectinload(Suspect.facts),
                selectinload(Game.game_evidence),
            )
        )
        if game is None:
            raise ValueError(f"Game not found: {state.get('game_id')}")

        game_suspect = next(
            (gs for gs in game.game_suspects if gs.suspect_id == suspect_id), None
        )
        if game_suspect is None:
            raise ValueError("Suspect is not part of this game")
        suspect = game_suspect.suspect
        if suspect is None:
            raise ValueError("Suspect not found")

        used = _detective_question_count(db, game.id, game.current_round)
        if not rules.can_ask(
            suspect_status=game_suspect.status,
            questions_per_round=game.questions_per_round,
            detective_questions_used=used,
        ):
            raise ValueError("Cannot ask: suspect discarded or no questions left")

        presented_id = state.get("presented_evidence_id")
        owned_ids = {ge.evidence_id for ge in game.game_evidence}
        if not rules.can_present_card(presented_id, owned_ids):
            raise ValueError("Evidence card is not in the detective's hand")

        claim_texts = list(
            db.scalars(
                select(Claim.text)
                .where(Claim.game_id == game.id, Claim.suspect_id == suspect_id)
                .order_by(Claim.id.desc())
                .limit(10)
            )
        )
        recent_rows = list(
            db.scalars(
                select(Message)
                .where(Message.game_id == game.id, Message.suspect_id == suspect_id)
                .order_by(Message.id.desc())
                .limit(6)
            )
        )
        recent_messages = [
            (m.role.value if hasattr(m.role, "value") else str(m.role), m.content)
            for m in reversed(recent_rows)
        ]

        system_prompt, allowed_fact_ids = build_prompt(
            suspect,
            list(suspect.facts),  # known via suspect_facts — isolation starts here
            _presented_ids_for(db, game.id, suspect_id, presented_id),
            claim_texts,
            recent_messages,
        )

    reply = ask_suspect(system_prompt, allowed_fact_ids, question)

    return {
        "last_answer": reply.answer,
        "used_fact_keys": reply.used_fact_ids,
        "new_claims": reply.claims,
        "phase": "interrogation",
    }


def persist_reply_node(state: GameState) -> dict:
    """Save one full exchange in ONE transaction: detective message,
    suspect message, revealed-fact links, claims, and any card the
    revealed facts grant (once only). Then route the NEXT request:
    questions left -> stay interrogating, none left -> end_round."""
    if not state.get("last_answer"):
        raise ValueError("Nothing to persist: interrogate_node has not run")

    with SessionLocal() as db:
        game = _load_game(db, state)
        round_no = game.current_round
        suspect_id = state["suspect_id"]

        detective_msg = Message(
            game_id=game.id,
            suspect_id=suspect_id,
            round_no=round_no,
            role=MessageRole.detective,
            content=state.get("question", ""),
            presented_evidence_id=state.get("presented_evidence_id"),
        )
        suspect_msg = Message(
            game_id=game.id,
            suspect_id=suspect_id,
            round_no=round_no,
            role=MessageRole.suspect,
            content=state["last_answer"],
            presented_evidence_id=None,
        )
        db.add_all([detective_msg, suspect_msg])
        db.flush()  # assign message ids for claims/links below

        used_keys = state.get("used_fact_keys") or []
        revealed_facts: list[Fact] = []
        if used_keys:
            facts_by_key = {
                f.key: f
                for f in db.scalars(
                    select(Fact).where(
                        Fact.case_id == game.case_id, Fact.key.in_(used_keys)
                    )
                )
            }
            revealed_facts = [facts_by_key[k] for k in used_keys if k in facts_by_key]
        suspect_msg.revealed_facts = revealed_facts

        for text in state.get("new_claims") or []:
            db.add(
                Claim(
                    game_id=game.id,
                    suspect_id=suspect_id,
                    message_id=suspect_msg.id,
                    text=text,
                )
            )

        owned_ids = _owned_evidence_ids(db, game.id)
        newly_granted: list[int] = []
        for fact in revealed_facts:
            granted_id = rules.card_granted_by_fact(fact, owned_ids)
            if granted_id is not None:
                db.add(
                    GameEvidence(
                        game_id=game.id,
                        evidence_id=granted_id,
                        unlocked_in_round=round_no,
                        unlocked_by_fact_id=fact.id,
                    )
                )
                owned_ids.add(granted_id)
                newly_granted.append(granted_id)

        used_after = _detective_question_count(db, game.id, round_no) + 1
        next_phase = (
            "interrogation"
            if rules.questions_left(game.questions_per_round, used_after) > 0
            else "end_round"
        )

        db.commit()

    return {"newly_granted_evidence_ids": newly_granted, "phase": next_phase}


# ------------------------------------------------------------ end round
def end_round_node(state: GameState) -> dict:
    """Atomically discard the requested suspects (max 2), release the
    next round's routine cards, maybe add the captain's nudge, advance
    the round — or move to accusation after round 3.

    All validation happens before any write in this same transaction, so
    an invalid bulk discard (duplicate, unknown, already discarded,
    round 3, or >2) rejects the whole end-round request with no partial
    discard. Discarding itself is final in v1, but discarded suspects
    remain accusable (RULES.md 12/15).
    """
    requested_ids = list(state.get("discard_suspect_ids") or [])

    with SessionLocal() as db:
        game = _load_game(db, state)
        current_round = game.current_round
        next_round = rules.round_after(current_round)

        discarded_this_round = db.scalar(
            select(func.count(GameSuspect.suspect_id)).where(
                GameSuspect.game_id == game.id,
                GameSuspect.discarded_in_round == current_round,
            )
        ) or 0
        already_discarded_ids = {
            gs.suspect_id
            for gs in game.game_suspects
            if gs.status == SuspectStatus.discarded
        }
        errors = rules.validate_bulk_discards(
            round_no=current_round,
            already_discarded_this_round=discarded_this_round,
            requested_ids=requested_ids,
            valid_suspect_ids={gs.suspect_id for gs in game.game_suspects},
            already_discarded_ids=already_discarded_ids,
        )
        if errors:
            raise ValueError("; ".join(errors))

        discarded_now: list[int] = []
        suspects_by_id = {gs.suspect_id: gs for gs in game.game_suspects}
        for suspect_id in requested_ids:
            game_suspect = suspects_by_id[suspect_id]
            game_suspect.status = SuspectStatus.discarded  # final in v1
            game_suspect.discarded_in_round = current_round
            discarded_now.append(suspect_id)

        released_ids: list[int] = []
        nudge: str | None = None

        if next_round is not None:
            earned_check = list(game.game_evidence)  # snapshot before adding routine
            case = db.get(Case, game.case_id)
            owned_ids = {g.evidence_id for g in earned_check}
            for card in rules.routine_evidence_for_round(
                list(case.evidence_items), next_round
            ):
                if card.id not in owned_ids:
                    db.add(
                        GameEvidence(
                            game_id=game.id,
                            evidence_id=card.id,
                            unlocked_in_round=next_round,
                            unlocked_by_fact_id=None,
                        )
                    )
                    owned_ids.add(card.id)
                    released_ids.append(card.id)

            if rules.should_give_captains_nudge(current_round, earned_check):
                # Placeholder wording; captain persona/flavour comes later.
                nudge = (
                    "Captain: Something in this case isn't adding up. "
                    "Press them on what they can prove happened."
                )
                db.add(
                    Message(
                        game_id=game.id,
                        suspect_id=None,
                        round_no=current_round,
                        role=MessageRole.system,
                        content=nudge,
                    )
                )

            game.current_round = next_round

        # Persisted on the game row (not just graph state) so the accusation
        # gate survives restarts and cannot be forged by the client.
        game.status = (
            GameStatus.in_progress if next_round is not None
            else GameStatus.accusation
        )

        db.commit()

    return {
        "phase": "interrogation" if next_round is not None else "accusation",
        "current_round": game.current_round,
        "discarded_this_round": 0,
        "discard_suspect_ids": [],
        "discarded_suspect_ids": discarded_now,
        "routine_evidence_released_ids": released_ids,
        "captains_nudge": nudge,
    }


# ----------------------------------------------------------- accusation
def accuse_node(state: GameState) -> dict:
    """Save the one final accusation and decide win/lose (RULES.md 15-17).

    No motive/evidence from the player. TODO(db): Accusation.motive_id is
    still NOT NULL and score is NOT NULL from the old design, so until a
    migration makes motive_id nullable we store the solution's motive id
    as a placeholder and score=1/0 for win/lose. Remove both then.
    """
    accused_id = state.get("accused_suspect_id")
    if accused_id is None:
        raise ValueError("accused_suspect_id is required")

    with SessionLocal() as db:
        game = _load_game(db, state)
        case = db.get(Case, game.case_id)
        valid_suspect_ids = {s.id for s in case.suspects}  # discarded included
        already_accused = (
            db.scalar(
                select(Accusation).where(Accusation.game_id == game.id)
            )
            is not None
        )

        errors = rules.validate_accusation(
            round_no=game.current_round,
            phase=game.status.value,
            already_accused=already_accused,
            accused_suspect_id=accused_id,
            valid_suspect_ids=valid_suspect_ids,
        )
        if errors:
            raise ValueError("; ".join(errors))

        won = rules.is_winning_accusation(
            accused_id, {s.id for s in case.solution.killers}
        )

        db.add(
            Accusation(
                game_id=game.id,
                killer_suspect_id=accused_id,
                motive_id=case.solution.motive_id,  # placeholder, see TODO above
                score=1 if won else 0,              # placeholder 1/0, see TODO
            )
        )
        game.status = GameStatus.finished
        game.ended_at = datetime.now(timezone.utc)
        db.commit()

    return {"phase": "finished", "accusation_won": won}


# --------------------------------------------------------------- routing
def route_by_phase(state: GameState) -> str:
    """START routing: dispatch on the checkpointed phase (by node name)."""
    return {
        "briefing": "setup",
        "interrogation": "interrogate",
        "end_round": "discard",
        "accusation": "accuse",
        "finished": "end",
    }.get(state.get("phase", "briefing"), "setup")


def route_after_discard(state: GameState) -> str:
    """Backwards-compatible routing helper kept for the old discard
    convention (suspect_id set = stay, None = proceed). The unified
    /end-round flow no longer routes through discard_node, so the graph
    wiring sends phase=end_round directly to end_round_node."""
    return "end" if state.get("suspect_id") is not None else "end_round"
