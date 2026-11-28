"""시연용 샘플 메모 3건을 넣는다. (서비스 계층을 그대로 사용)

사용법: python -m scripts.seed
"""

from app.database import SessionLocal, init_db
from app.repositories.memo_repository import MemoRepository
from app.schemas.memo import MemoForm
from app.services.memo_service import MemoService

SAMPLES = [
    MemoForm(title="오늘 배운 것 정리", content="라우터 → 서비스 → 저장소 → 템플릿\nPRG 패턴: POST 후 303 리다이렉트"),
    MemoForm(title="내일 할 일", content="- 검색 기능 테스트\n- README 다듬기"),
    MemoForm(title="FastAPI 핵심 키워드", content="Depends, Form(), TemplateResponse, RedirectResponse", is_pinned=True),
]


def main() -> None:
    init_db()
    with SessionLocal() as db:
        service = MemoService(MemoRepository(db))
        for form in SAMPLES:
            memo = service.create_memo(form)
            print(f"created: #{memo.id} {memo.title}")


if __name__ == "__main__":
    main()
