"""Memo ORM 모델 = memos 테이블 한 행(row)에 대응하는 파이썬 클래스."""

from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

TITLE_MAX_LENGTH = 100


class Memo(Base):
    __tablename__ = "memos"

    # PK. SQLite 에서는 INTEGER PRIMARY KEY → 자동 증가(rowid)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # 목록에 보이는 짧은 문자열 → 길이 제한 + 검색 대상이라 index
    title: Mapped[str] = mapped_column(String(TITLE_MAX_LENGTH), nullable=False, index=True)
    # 길이 제한이 없는 본문 → TEXT
    content: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # 중요 표시(보너스: 상세/목록에서 강조). SQLite 에서는 0/1 정수로 저장된다.
    is_pinned: Mapped[bool] = mapped_column(default=False, nullable=False)
    # 생성/수정 시각: 앱 서버의 현지 시각으로 채운다.
    # (SQLite 의 CURRENT_TIMESTAMP 는 UTC 라서 화면에 9시간 전으로 보이는 문제가 있다)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, nullable=False)
    # onupdate: UPDATE 문이 실행될 때 SQLAlchemy 가 자동으로 값을 넣는다
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.now, onupdate=datetime.now, nullable=False
    )

    def __repr__(self) -> str:
        return f"<Memo id={self.id} title={self.title!r}>"
