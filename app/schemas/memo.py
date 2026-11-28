"""Pydantic 스키마: 계층 사이에서 주고받는 데이터 모양(DTO).

- MemoForm : 폼 입력 → 서비스로 전달 (검증 포함)
- MemoRead : DB 모델 → 템플릿으로 전달 (ORM 객체를 그대로 화면에 넘기지 않기 위해)
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.memo import TITLE_MAX_LENGTH


class MemoForm(BaseModel):
    model_config = ConfigDict(frozen=True)  # 불변 객체

    title: str = Field(max_length=TITLE_MAX_LENGTH)
    content: str = ""
    is_pinned: bool = False

    @field_validator("title", "content", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("title")
    @classmethod
    def title_required(cls, value: str) -> str:
        if not value:
            raise ValueError("제목은 필수 입력값입니다.")
        return value


class MemoRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, frozen=True)

    id: int
    title: str
    content: str
    is_pinned: bool
    created_at: datetime
    updated_at: datetime
