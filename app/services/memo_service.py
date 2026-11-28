"""서비스: 비즈니스 로직. HTTP(Request/Response)도, SQL 도 모른다."""

from app.repositories.memo_repository import MemoRepository
from app.schemas.memo import MemoForm, MemoRead

# DB 의 INTEGER PK 가 가질 수 있는 범위 (SQLite/PostgreSQL BIGINT = 64bit 부호 있는 정수)
MAX_MEMO_ID = 2**63 - 1


class MemoNotFoundError(Exception):
    """존재하지 않는 메모에 접근했을 때 발생한다."""

    def __init__(self, memo_id: int) -> None:
        super().__init__(f"Memo {memo_id} not found")
        self.memo_id = memo_id


class MemoService:
    def __init__(self, repository: MemoRepository) -> None:
        self.repository = repository

    @staticmethod
    def _ensure_valid_id(memo_id: int) -> None:
        """범위 밖 id 는 DB 에 보내면 OverflowError(500)가 나므로 '없는 메모'로 처리한다."""
        if not 1 <= memo_id <= MAX_MEMO_ID:
            raise MemoNotFoundError(memo_id)

    def list_memos(self, keyword: str | None = None) -> list[MemoRead]:
        normalized = (keyword or "").strip() or None
        return [MemoRead.model_validate(m) for m in self.repository.find_all(normalized)]

    def get_memo(self, memo_id: int) -> MemoRead:
        self._ensure_valid_id(memo_id)
        memo = self.repository.find_by_id(memo_id)
        if memo is None:
            raise MemoNotFoundError(memo_id)
        return MemoRead.model_validate(memo)

    def create_memo(self, form: MemoForm) -> MemoRead:
        memo = self.repository.create(form.title, form.content, form.is_pinned)
        return MemoRead.model_validate(memo)

    def update_memo(self, memo_id: int, form: MemoForm) -> MemoRead:
        self._ensure_valid_id(memo_id)
        memo = self.repository.find_by_id(memo_id)
        if memo is None:
            raise MemoNotFoundError(memo_id)
        updated = self.repository.update(memo, form.title, form.content, form.is_pinned)
        return MemoRead.model_validate(updated)

    def delete_memo(self, memo_id: int) -> None:
        self._ensure_valid_id(memo_id)
        if not self.repository.delete(memo_id):
            raise MemoNotFoundError(memo_id)
