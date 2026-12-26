from fastapi import FastAPI , Depends 
from db.session import Base ,engine , get_db 
from sqlalchemy.orm import Session
from sqlalchemy import select 
from db.cases_models import Case
from api.games import game_router
from api.chat import chat_router
from api.accuse import accuse_router
from dotenv import load_dotenv
load_dotenv()

app = FastAPI() 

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
            "victim": case.victim,
            "place": case.place,
            "time_window": case.time_window,
            "cause": case.cause,
        }
        for case in cases
    ]


@app.get("/health")
async def HealthResponse():
  return {
    "Server is running on port : 8000"
  }

