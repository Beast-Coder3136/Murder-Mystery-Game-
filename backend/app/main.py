from fastapi import FastAPI , Depends , HTTPException
from fastapi.middleware.cors import CORSMiddleware
from db.session import Base ,engine , get_db 
from sqlalchemy.orm import Session
from sqlalchemy import select 
from db.cases_models import Case, EvidenceKind
from api.games import game_router
from api.chat import chat_router
from api.accuse import accuse_router
from dotenv import load_dotenv
load_dotenv()

app = FastAPI() 

app.add_middleware(
   CORSMiddleware , 
    allow_origins=["http://localhost:5173"] ,
    allow_credentials=True,
    allow_methods=["*"] ,
    allow_headers=["*"],
    )

app.include_router(game_router)
app.include_router(chat_router)
app.include_router(accuse_router)


@app.get("/api/cases")
async def getCasesList( db: Session = Depends(get_db) ):
    cases = db.scalars(select(Case)).all()
    return [
        {
            "id": case.id,
            "slug": case.slug,
            "cover_image": case.cover_image,
            "victim": case.victim,
            "place": case.place,
            "time_window": case.time_window,
            "cause": case.cause,
        }
        for case in cases
    ]


@app.get("/api/cases/{case_id}/preview")
async def getCasePreview(case_id: int, db: Session = Depends(get_db)):
    """Public setup-page preview for one case (no game created).

    Returns only what the setup page may show before a game exists:
    briefing fields, suspect names/avatars, and the starting hand
    (routine evidence with release_round == 1 — the same filter
    create_game uses, so earned/hidden evidence can never leak here).
    """
    case = db.get(Case, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")

    return {
        "id": case.id,
        "slug": case.slug,
        "cover_image": case.cover_image,
        "victim": case.victim,
        "place": case.place,
        "time_window": case.time_window,
        "cause": case.cause,
        "suspects": [
            {
                "key": suspect.key,
                "name": suspect.name,
                "avatar_image": suspect.avatar_image,
            }
            for suspect in case.suspects
        ],
        "initial_evidence": [
            {
                "key": evidence.key,
                "description": evidence.description,
            }
            for evidence in case.evidence_items
            if evidence.kind == EvidenceKind.routine and evidence.release_round == 1
        ],
    }


@app.get("/health")
async def HealthResponse():
  return {
    "Server is running on port : 8000"
  }

