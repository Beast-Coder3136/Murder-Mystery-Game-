import os 
from collections.abc import Generator
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, Session, sessionmaker

load_dotenv()


DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    # Fail loudly at import/startup instead of silently defaulting to
    # localhost: that mistake would make the app talk to the wrong
    # database and produce confusing errors far from the cause.
    raise RuntimeError(
        "DATABASE_URL is not set. Add your Neon connection string to backend/.env"
    )


engine: Engine = create_engine(DB_URL, pool_pre_ping=True, pool_recycle=300)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

Base = declarative_base()

def get_db() :
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

