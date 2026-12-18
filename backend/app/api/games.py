from fastapi import APIRouter , Depends ,HTTPException ,responses
from db.session import get_db
from sqlalchemy.orm import Session 
from sqlalchemy import select
from pydantic import BaseModel ,Field
from db.game_models import Difficulty  , Game ,GameEvidence , GameSuspect
from db.cases_models import Case ,EvidenceKind , Evidence
import json

game_router = APIRouter(prefix="/api/games")

class CreateGameRequest(BaseModel):
  case_id : int = Field()
  difficulty : Difficulty = Field(default= Difficulty.easy)

QUESTIONS_PER_ROUND = {Difficulty.easy: 8, Difficulty.hard: 6}

@game_router.post("/")
async def createGame(body : CreateGameRequest, db : Session = Depends(get_db)):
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
        # Snapshot explicitly; don't rely on the model defaults.
        questions_per_round=QUESTIONS_PER_ROUND[body.difficulty],
    )
  game.game_suspects = [
        GameSuspect(suspect_id=suspect.id) for suspect in case.suspects
    ]
  game.game_evidence = [
        GameEvidence(evidence_id=e.id, unlocked_in_round=1)
        for e in starting_evidence
    ]

  db.add(game)
  db.commit()  # game + suspects + hand in ONE transaction, or none

    # Briefing DTO: public fields only, built by hand (Rule 9, no leaks).
    # Personality/cover_story stay server-side: they're prompt material.
  return {
        "game_id": str(game.id),
        "case": {
            "slug": case.slug,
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

@game_router.get("/{id}")
async def fetchGameState(id: str , db : Session = Depends(get_db)):
  if id is None :
    raise HTTPException(status_code=400 , detail= "Provide the game id ")

  game : Game  = db.execute(select(Game).where(Game.id == id)).scalar_one_or_none()
  if game is None : 
    return responses.JSONResponse(content= {
      "message" : "Game is not found" 
    },
    status_code=404)
  return {
        "case": {
            "slug": game.case.slug,
            "victim": game.case.victim,
            "place": game.case.place,
            "time_window": game.case.time_window,
            "cause": game.case.cause,
        },
        "difficulty": game.difficulty.value,
        "status": game.status.value,
        "current_round": game.current_round,
        "questions_per_round": game.questions_per_round,
        "game_suspects" : [
          {
            "suspect_id" : s.suspect_id ,
            "status" : s.status  ,
            "discarded_in_roudn" : s.discarded_in_round ,
          } 
          for s  in game.game_suspects 
        ],
        "evidence": [
            {
                "evidence_id": e.evidence_id,
                "unlocked_in_round": e.unlocked_in_round ,
                "unlocked_by_fact_id" : e.unlocked_by_fact_id
            }
            for e in game.game_evidence
        ],
    }

