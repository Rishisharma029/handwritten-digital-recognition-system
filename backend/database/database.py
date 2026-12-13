"""Database connection, session management, and idempotent schema initialization."""
import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / "backend" / ".env")
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./ocr_history.db")

_engine_kwargs = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    _engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(DATABASE_URL, **_engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create tables and safely add new columns to existing SQLite/Postgres databases."""
    import backend.database.models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Idempotent column migrations for existing ocr_history tables
    inspector = inspect(engine)
    if "ocr_history" in inspector.get_table_names():
        existing_cols = {c["name"] for c in inspector.get_columns("ocr_history")}
        migrations = {
            "raw_text": "TEXT",
            "page_count": "INTEGER DEFAULT 1",
            "detections": "INTEGER DEFAULT 0",
        }
        with engine.begin() as conn:
            for col_name, col_type in migrations.items():
                if col_name not in existing_cols:
                    conn.execute(
                        text(f"ALTER TABLE ocr_history ADD COLUMN {col_name} {col_type}")
                    )
