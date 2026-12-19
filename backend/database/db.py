from contextlib import contextmanager
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, scoped_session, sessionmaker

from config import Config, ensure_directories

ensure_directories()

engine = create_engine(
    Config.SQLALCHEMY_DATABASE_URI,
    connect_args={"check_same_thread": False},
    future=True,
)

SessionLocal = scoped_session(
    sessionmaker(autocommit=False, autoflush=False, bind=engine)
)
Base = declarative_base()


def init_db():
    from . import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Safe backward-compatible migration for existing SQLite databases
    with engine.begin() as conn:
        cols = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(experiments)")).fetchall()
        }
        if "user_id" not in cols:
            conn.execute(text("ALTER TABLE experiments ADD COLUMN user_id VARCHAR(32)"))
        if "is_guest" not in cols:
            conn.execute(text("ALTER TABLE experiments ADD COLUMN is_guest BOOLEAN NOT NULL DEFAULT 0"))
        if "guest_id" not in cols:
            conn.execute(text("ALTER TABLE experiments ADD COLUMN guest_id VARCHAR(64)"))


@contextmanager
def get_db():
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
