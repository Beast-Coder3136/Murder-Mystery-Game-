"""Accusation route: POST /api/games/{game_id}/accuse

RULES.md 15-17: exactly ONE accusation per game, after round 3, naming
one suspect. No motive and no evidence cards from the player. The right
killer wins, anyone else loses, and the Truth Replay unlocks.

Per-request graph model: one graph.invoke() run (accuse_node) with the
phase passed in explicitly. No interrupts, no checkpoint reliance.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from db.cases_models import Suspect
from db.game_models import Game, GameStatus
from db.session import get_db
from graph.game_graph import graph as game_graph

accuse_router = APIRouter(prefix="/api/games", tags=["accuse"])


class AccuseRequest(BaseModel):
    suspect_id: int = Field()  # suspects.id — the ONE name; nothing else required


def _config(game_id: str) -> dict:
    return {"configurable": {"thread_id": game_id}}


def _invoke(update: dict, game_id: str) -> dict:
    """Run the graph once; map node ValueErrors to HTTP codes.

    Same translator pattern as api/games.py and api/chat.py, with one
    accusation-specific case: a second accusation is a conflict (409),
    other validation failures are 422, missing rows are 404.
    """
    try:
        return game_graph.invoke(update, config=_config(game_id))
    except ValueError as e:
        message = str(e)
        if "already has" in message:
            status_code = 409
        elif "not found" in message.lower():
            status_code = 404
        else:
            status_code = 422
        raise HTTPException(status_code=status_code, detail=message) from e


@accuse_router.post("/{game_id}/accuse")
def accuse(game_id: uuid.UUID, body: AccuseRequest, db: Session = Depends(get_db)):
    """Make the game's one final accusation and end the game.

    The node re-validates everything against the DB (after round 3,
    not already accused, suspect belongs to this case — discarded
    suspects included) and saves the accusation. NOTE: accuse_node
    still writes placeholder motive_id/score because the Accusation
    model predates the killer-only rule; the migration to make
    motive_id nullable is a separate TODO(db) step.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")

    # games.status is the authoritative gate (set by end_round_node when
    # round 3 ends). It lives in Postgres, so it survives restarts and
    # cannot be forged by the client — unlike a checkpointed graph phase.
    if game.accusation is not None or game.status == GameStatus.finished:
        raise HTTPException(
            status_code=409,
            detail="This game already has its one accusation",
        )
    if game.status != GameStatus.accusation:
        raise HTTPException(
            status_code=422,
            detail="Accusation is only allowed after round 3 ends",
        )

    result = _invoke(
        {"game_id": str(game_id), "accused_suspect_id": body.suspect_id},
        str(game_id),
    )

    accused = db.get(Suspect, body.suspect_id)
    return {
        "game_id": game_id,
        "accused": {"key": accused.key, "name": accused.name},
        "won": result.get("accusation_won"),
        "phase": result.get("phase"),  # "finished"
        "replay_available": True,      # GET /{game_id}/replay now unlocks
    }
