"""Chat routes: ask a suspect, read their messages, read the notebook.

Per-request graph model: every ask is one short graph.invoke() run
(interrogate -> persist_reply) with the phase passed in explicitly.
No interrupts yet — if we ever want pause/resume inside a run, the
nodes don't change, only how the API drives the graph.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core import rules
from db.cases_models import Evidence
from db.game_models import Claim, Game, GameSuspect, Message, MessageRole
from db.session import get_db
from graph.game_graph import graph as game_graph

chat_router = APIRouter(prefix="/api/games", tags=["chat"])


class AskRequest(BaseModel):
    suspect_id: int = Field()              # suspects.id (DB surrogate id)
    question: str = Field(min_length=1)    # free text, costs exactly 1
    presented_evidence_id: int | None = None  # card played with it, if any


def _config(game_id: str) -> dict:
    return {"configurable": {"thread_id": game_id}}


def _invoke(update: dict, game_id: str) -> dict:
    """Run the graph once; map node ValueErrors to HTTP codes.

    Same translator as api/games.py (duplicated on purpose for now —
    lift into a shared helper only if a third route needs it):
    cannot-ask -> 409, not-found -> 404, else 422.
    """
    try:
        return game_graph.invoke(update, config=_config(game_id))
    except ValueError as e:
        message = str(e)
        if "Cannot ask" in message:
            status_code = 409
        elif "not found" in message.lower():
            status_code = 404
        else:
            status_code = 422
        raise HTTPException(status_code=status_code, detail=message) from e


@chat_router.post("/{game_id}/ask")
def ask_suspect_route(game_id: uuid.UUID, body: AskRequest, db: Session = Depends(get_db)):
    """Ask one suspect one question (with an optional card played).
    The graph nodes do the real work: interrogate_node validates
    (active suspect, questions left, card in hand), builds the prompt
    and calls Gemini; persist_reply_node saves the exchange, claims,
    revealed facts, and any granted card in one transaction.
    The route only shapes the public response.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")

    result = _invoke(
        {
            "game_id": str(game_id),  # explicit: works even if checkpoint was lost
            "phase": "interrogation",
            "suspect_id": body.suspect_id,
            "question": body.question,
            "presented_evidence_id": body.presented_evidence_id,
        },
        str(game_id),
    )

    # Questions left AFTER this one (derived from DB messages, never stored).
    used = db.scalar(
        select(func.count(Message.id)).where(
            Message.game_id == game.id,
            Message.round_no == game.current_round,
            Message.role == MessageRole.detective,
        )
    ) or 0

    newly_granted = []
    granted_ids = result.get("newly_granted_evidence_ids") or []
    if granted_ids:
        by_id = {
            e.id: e
            for e in db.scalars(select(Evidence).where(Evidence.id.in_(granted_ids)))
        }
        newly_granted = [
            {
                "id": by_id[eid].id,
                "key": by_id[eid].key,
                "description": by_id[eid].description,
                "kind": by_id[eid].kind.value,
                "is_key_clue": by_id[eid].is_key_clue,
                "unlocked_in_round": game.current_round,
            }
            for eid in granted_ids
            if eid in by_id
        ]

    return {
        "game_id": game_id,
        "suspect_id": body.suspect_id,
        "answer": result.get("last_answer"),
        "used_fact_keys": result.get("used_fact_keys", []),
        "claims": result.get("new_claims", []),
        "newly_granted_evidence": newly_granted,
        "questions_left": rules.questions_left(game.questions_per_round, used),
        "current_round": game.current_round,
        "phase": result.get("phase"),
    }


@chat_router.get("/{game_id}/messages/all")
def get_all_messages(game_id: uuid.UUID, db: Session = Depends(get_db)):
    """Every suspect's conversation in this game, grouped by suspect key.

    One query for the whole game (ordered by id) grouped in Python, so
    the frontend loads all histories in a single round-trip on page
    mount instead of one request per suspect switch.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")

    key_by_suspect_id = {s.id: s.key for s in game.case.suspects}
    grouped: dict[str, list] = {key: [] for key in key_by_suspect_id.values()}

    messages = db.scalars(
        select(Message)
        .where(Message.game_id == game.id, Message.suspect_id.is_not(None))
        .order_by(Message.id)
    ).all()
    for m in messages:
        key = key_by_suspect_id.get(m.suspect_id)
        if key is not None:
            grouped[key].append(
                {
                    "role": m.role.value,
                    "content": m.content,
                    "round_no": m.round_no,
                    "presented_evidence_id": m.presented_evidence_id,
                }
            )

    return grouped


@chat_router.get("/{game_id}/messages")
def get_messages(game_id: uuid.UUID, suspect_id: int, db: Session = Depends(get_db)):
    """One suspect's conversation in this game, oldest first.

    Used by the chat window to restore history. Suspect isolation:
    only rows for the requested suspect are ever returned.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")
    if db.get(GameSuspect, (game.id, suspect_id)) is None:
        raise HTTPException(status_code=404, detail="Suspect not in this game")

    messages = db.scalars(
        select(Message)
        .where(Message.game_id == game.id, Message.suspect_id == suspect_id)
        .order_by(Message.id)
    ).all()

    return [
        {
            "role": m.role.value,
            "content": m.content,
            "round_no": m.round_no,
            "presented_evidence_id": m.presented_evidence_id,
        }
        for m in messages
    ]


@chat_router.get("/{game_id}/notebook")
def get_notebook(game_id: uuid.UUID, db: Session = Depends(get_db)):
    """Detective's notebook: every suspect's saved claims, by suspect key.
    Claims are per-suspect ledgers (RULES.md 18-19): another suspect's
    claims are never mixed into a prompt, but the detective may compare
    all of them here — that comparison is the game.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")

    key_by_suspect_id = {s.id: s.key for s in game.case.suspects}
    notebook: dict[str, list[str]] = {key: [] for key in key_by_suspect_id.values()}

    claims = db.scalars(
        select(Claim)
        .where(Claim.game_id == game.id)
        .order_by(Claim.id)
    ).all()
    for claim in claims:
        key = key_by_suspect_id.get(claim.suspect_id)
        if key is not None:
            notebook[key].append(claim.text)

    return {"game_id": str(game.id), "notebook": notebook}
