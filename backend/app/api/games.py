"""Game lifecycle routes: create, state, discard, end-round, replay.

Asking lives in chat.py; accusing lives in accuse.py.
These routes are thin: DB creation here, everything else delegates to
the LangGraph graph (graph/game_graph.py) with an explicit phase in
every invoke, so they don't depend on a checkpointer being configured.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core import rules
from db.cases_models import Case, Evidence, EvidenceKind
from db.game_models import (
    Difficulty,
    Game,
    GameEvidence,
    GameSuspect,
    GameStatus,
    Message,
    MessageRole,
)
from db.session import get_db
from graph.game_graph import graph as game_graph
from graph.state import initial_state

game_router = APIRouter(prefix="/api/games", tags=["games"])


class CreateGameRequest(BaseModel):
    case_id: int = Field()
    difficulty: Difficulty = Field(default=Difficulty.easy)


class EndRoundRequest(BaseModel):
    discard_suspect_ids: list[int] = Field(
        default_factory=list, max_length=2
    )


def _config(game_id: str) -> dict:
    return {"configurable": {"thread_id": game_id}}


def _invoke(update: dict, game_id: str) -> dict:
    """Run the graph once; map the nodes' ValueErrors to HTTP codes.

    Nodes raise ValueError with plain messages (engine layer must not
    know HTTP). This translator is the ONE place that mapping lives:
    cannot-ask -> 409 (RULES.md 5), not-found -> 404, else 422.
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


@game_router.post("/", status_code=201)
def create_game(body: CreateGameRequest, db: Session = Depends(get_db)):
    """Create a game + suspects + starting hand, then seed graph state."""
    case = db.scalar(select(Case).where(Case.id == body.case_id))
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")

    starting_evidence = [
        e for e in case.evidence_items
        if e.kind == EvidenceKind.routine and e.release_round == 1
    ]

    game = Game(
        case_id=case.id,
        difficulty=body.difficulty,
        questions_per_round=rules.questions_for_difficulty(body.difficulty),
    )
    game.game_suspects = [
        GameSuspect(suspect_id=suspect.id) for suspect in case.suspects
    ]
    game.game_evidence = [
        GameEvidence(evidence_id=e.id, unlocked_in_round=1)
        for e in starting_evidence
    ]

    db.add(game)
    db.commit()

    # Seed the graph thread: setup_node loads the row we just created
    # and moves phase briefing -> interrogation.
    game_graph.invoke(
        initial_state(
            game_id=str(game.id),
            case_id=case.id,
            difficulty=body.difficulty,
            questions_per_round=game.questions_per_round,
        ),
        config=_config(str(game.id)),
    )

    return {
        "game_id": str(game.id),
        "case": {
            "slug": case.slug,
            "cover_image": case.cover_image,
            "victim": case.victim,
            "place": case.place,
            "time_window": case.time_window,
            "cause": case.cause,
        },
        "difficulty": game.difficulty.value,
        "status": game.status.value,
        "current_round": game.current_round,
        "questions_per_round": game.questions_per_round,
        "suspects": [
            {
                "key": s.key,
                "name": s.name,
                "occupation": s.occupation,
                "relation": s.relation,
            }
            for s in case.suspects
        ],
        "evidence": [
            {
                "key": e.key,
                "description": e.description,
                "kind": e.kind.value,
                "is_key_clue": e.is_key_clue,
            }
            for e in starting_evidence
        ],
    }


@game_router.get("/{game_id}")
def fetch_game_state(game_id: uuid.UUID, db: Session = Depends(get_db)):
    """Public state for the Interrogation page. No hidden data (Rule 9)."""
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")

    used = db.scalar(
        select(func.count(Message.id)).where(
            Message.game_id == game.id,
            Message.round_no == game.current_round,
            Message.role == MessageRole.detective,
        )
    ) or 0

    return {
        "game_id": str(game.id),
        "case": {
            "slug": game.case.slug,
            "cover_image": game.case.cover_image,
            "victim": game.case.victim,
            "place": game.case.place,
            "time_window": game.case.time_window,
            "cause": game.case.cause,
        },
        "difficulty": game.difficulty.value,
        "status": game.status.value,
        "current_round": game.current_round,
        "questions_per_round": game.questions_per_round,
        # Derived from this round's detective messages — never stored.
        "questions_left": rules.questions_left(game.questions_per_round, used),
        "suspects": [
            {
                "id": gs.suspect.id,
                "key": gs.suspect.key,
                "name": gs.suspect.name,
                "occupation": gs.suspect.occupation,
                "relation": gs.suspect.relation,
                "avatar_image": gs.suspect.avatar_image,
                "status": gs.status.value,
                "discarded_in_round": gs.discarded_in_round,
            }
            for gs in game.game_suspects
        ],
        "evidence": [
            {
                "id": ge.evidence.id,
                "key": ge.evidence.key,
                "description": ge.evidence.description,
                "kind": ge.evidence.kind.value,
                "is_key_clue": ge.evidence.is_key_clue,
                "unlocked_in_round": ge.unlocked_in_round,
            }
            for ge in game.game_evidence
        ],
    }


@game_router.post("/{game_id}/end-round")
def end_round(game_id: uuid.UUID, body: EndRoundRequest | None = None, db: Session = Depends(get_db)):
    """End the round and apply the requested bulk discards atomically.

    Body: {"discard_suspect_ids": [...]} — at most 2 ids, rounds 1-2
    only; omit the body or send [] to discard nobody. The unified
    end_round_node validates the whole list before writing, then
    discards, releases next round's routine cards, adds the captain's
    nudge if nothing was earned, and advances the round (or moves to
    accusation after round 3). Discarded suspects remain accusable.
    """
    discard_ids = body.discard_suspect_ids if body is not None else []
    result = _invoke(
        {
            "game_id": str(game_id),
            "phase": "end_round",
            "discard_suspect_ids": discard_ids,
        },
        str(game_id),
    )

    # Enrich the response so the client can update locally in one render
    # instead of refetching the whole game state. Released cards are full
    # objects (same shape as fetch_game_state evidence), suspects carry
    # their post-discard status.
    released_ids = result.get("routine_evidence_released_ids", [])
    released_evidence = []
    if released_ids:
        by_id = {
            e.id: e
            for e in db.scalars(select(Evidence).where(Evidence.id.in_(released_ids)))
        }
        released_evidence = [
            {
                "id": by_id[eid].id,
                "key": by_id[eid].key,
                "description": by_id[eid].description,
                "kind": by_id[eid].kind.value,
                "is_key_clue": by_id[eid].is_key_clue,
                "unlocked_in_round": result.get("current_round"),
            }
            for eid in released_ids
            if eid in by_id
        ]

    game = db.get(Game, game_id)
    suspects = (
        [
            {
                "id": gs.suspect.id,
                "key": gs.suspect.key,
                "name": gs.suspect.name,
                "occupation": gs.suspect.occupation,
                "relation": gs.suspect.relation,
                "avatar_image": gs.suspect.avatar_image,
                "status": gs.status.value,
                "discarded_in_round": gs.discarded_in_round,
            }
            for gs in game.game_suspects
        ]
        if game
        else []
    )

    return {
        "game_id": game_id,
        "discarded_suspect_ids": result.get("discarded_suspect_ids", []),
        "phase": result.get("phase"),
        "current_round": result.get("current_round"),
        "routine_evidence_released_ids": released_ids,
        "routine_evidence": released_evidence,
        "suspects": suspects,
        "captains_nudge": result.get("captains_nudge"),
    }


@game_router.get("/{game_id}/result")
def get_result(game_id: uuid.UUID, db: Session = Depends(get_db)):
    """Post-accusation outcome: who you accused, who the killer was.

    Deliberately narrower than /replay (no motive/timeline/key evidence):
    the result screen names names; the replay page tells the full story.
    """
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")
    if game.status != GameStatus.finished:
        raise HTTPException(
            status_code=409, detail="Result unlocks after the accusation"
        )

    suspects_by_id = {s.id: s for s in game.case.suspects}
    killer = game.case.solution.killers[0]
    accused = suspects_by_id[game.accusation.killer_suspect_id]

    return {
        "game_id": str(game.id),
        "won": game.accusation.killer_suspect_id == killer.id,
        "accused": {
            "key": accused.key,
            "name": accused.name,
            "avatar_image": accused.avatar_image,
        },
        "actual_killer": {
            "key": killer.key,
            "name": killer.name,
            "avatar_image": killer.avatar_image,
        },
    }


@game_router.get("/{game_id}/replay")
def get_replay(game_id: uuid.UUID, db: Session = Depends(get_db)):
    """Truth Replay — the ONLY route allowed to return solution data,
    and only after the game has finished (RULES.md 17)."""
    game = db.get(Game, game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")
    if game.status != GameStatus.finished:
        raise HTTPException(
            status_code=409, detail="Replay unlocks after the accusation"
        )

    solution = game.case.solution
    killer_ids = {s.id for s in solution.killers}
    won = game.accusation.killer_suspect_id in killer_ids
    suspects_by_id = {s.id: s for s in game.case.suspects}

    return {
        "game_id": str(game.id),
        "won": won,
        "accused": {
            "key": suspects_by_id[game.accusation.killer_suspect_id].key,
            "name": suspects_by_id[game.accusation.killer_suspect_id].name,
        },
        "killers": [
            {"key": s.key, "name": s.name} for s in solution.killers
        ],
        "motive": solution.motive_option.text,
        "key_evidence": [
            {"key": e.key, "description": e.description}
            for e in solution.key_evidence
        ],
        "timeline": solution.timeline,
    }
