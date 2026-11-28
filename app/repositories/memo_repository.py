"""저장소(Repository): DB 접근만 담당한다. 비즈니스 규칙은 모른다."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.memo import Memo


class MemoRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def find_all(self, keyword: str | None = None) -> list[Memo]:
        # SELECT * FROM memos [WHERE title LIKE '%kw%' OR content LIKE '%kw%']
        #   ORDER BY is_pinned DESC, id DESC
        stmt = select(Memo)
        if keyword:
            pattern = f"%{keyword}%"
            stmt = stmt.where(Memo.title.like(pattern) | Memo.content.like(pattern))
        stmt = stmt.order_by(Memo.is_pinned.desc(), Memo.id.desc())
        return list(self.db.scalars(stmt))

    def find_by_id(self, memo_id: int) -> Memo | None:
        # SELECT * FROM memos WHERE id = ?   (PK 조회, 세션 캐시 우선)
        return self.db.get(Memo, memo_id)

    def create(self, title: str, content: str, is_pinned: bool) -> Memo:
        memo = Memo(title=title, content=content, is_pinned=is_pinned)
        self.db.add(memo)       # 세션에 "추가 예정"으로 등록 (아직 SQL 없음)
        self.db.commit()        # INSERT INTO memos ... ; COMMIT
        self.db.refresh(memo)   # SELECT ... WHERE id = ? (DB가 정한 id 등 최신값 다시 읽기)
        return memo

    def update(self, memo: Memo, title: str, content: str, is_pinned: bool) -> Memo:
        memo.title = title      # 속성 변경 → 세션이 "dirty" 로 추적
        memo.content = content
        memo.is_pinned = is_pinned
        self.db.commit()        # UPDATE memos SET ... WHERE id = ? ; COMMIT
        self.db.refresh(memo)
        return memo

    def delete(self, memo_id: int) -> bool:
        # DELETE FROM memos WHERE id = ?
        result = self.db.execute(delete(Memo).where(Memo.id == memo_id))
        self.db.commit()
        return result.rowcount > 0
