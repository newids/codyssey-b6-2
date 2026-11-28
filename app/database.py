"""DB 연결 설정: 엔진, 세션 팩토리, Base, 세션 의존성(get_db)."""

import os
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE_URL = f"sqlite:///{PROJECT_ROOT / 'database.db'}"

# DB를 바꾸고 싶으면 환경변수만 바꾸면 된다. (예: postgresql+psycopg://user:pw@host/db)
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)

# SQLite는 기본적으로 "만든 스레드에서만" 연결을 쓰게 막는다.
# FastAPI는 요청을 여러 스레드에서 처리하므로 이 검사를 끈다. (SQLite 전용 옵션)
_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=_connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """모든 ORM 모델의 부모 클래스. Base.metadata 에 테이블 정보가 모인다."""


def get_db() -> Iterator[Session]:
    """요청 1건 = 세션 1개. 요청이 끝나면(예외가 나도) 반드시 닫는다."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """모델에 정의된 테이블이 없으면 생성한다 (CREATE TABLE IF NOT EXISTS)."""
    from app import models  # noqa: F401  모델을 import 해야 metadata 에 등록된다

    Base.metadata.create_all(bind=engine)
