"""서비스 + 저장소 단위 테스트 (실제 SQLite 테스트 DB 사용)."""

import unittest

from pydantic import ValidationError

from app.database import Base, SessionLocal, engine, init_db
from app.repositories.memo_repository import MemoRepository
from app.schemas.memo import MemoForm
from app.services.memo_service import MemoNotFoundError, MemoService


class MemoServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        Base.metadata.drop_all(bind=engine)
        init_db()
        self.db = SessionLocal()
        self.service = MemoService(MemoRepository(self.db))

    def tearDown(self) -> None:
        self.db.close()

    def test_create_then_get_returns_saved_memo(self):
        created = self.service.create_memo(MemoForm(title="  제목 ", content="본문"))
        found = self.service.get_memo(created.id)
        self.assertEqual(found.title, "제목")  # 앞뒤 공백 제거
        self.assertEqual(found.content, "본문")
        self.assertIsNotNone(found.created_at)

    def test_list_orders_pinned_first_then_newest(self):
        a = self.service.create_memo(MemoForm(title="A"))
        b = self.service.create_memo(MemoForm(title="B"))
        c = self.service.create_memo(MemoForm(title="C", is_pinned=True))
        ids = [m.id for m in self.service.list_memos()]
        self.assertEqual(ids, [c.id, b.id, a.id])

    def test_list_filters_by_keyword_in_title_or_content(self):
        self.service.create_memo(MemoForm(title="FastAPI 공부"))
        self.service.create_memo(MemoForm(title="장보기", content="fastapi 책 구매"))
        self.service.create_memo(MemoForm(title="운동"))
        titles = {m.title for m in self.service.list_memos("FastAPI")}
        self.assertEqual(titles, {"FastAPI 공부", "장보기"})  # SQLite LIKE 는 ASCII 대소문자 무시
        self.assertEqual(len(self.service.list_memos("   ")), 3)  # 공백 검색어 = 전체

    def test_update_changes_fields(self):
        memo = self.service.create_memo(MemoForm(title="old"))
        updated = self.service.update_memo(memo.id, MemoForm(title="new", content="x", is_pinned=True))
        self.assertEqual((updated.title, updated.content, updated.is_pinned), ("new", "x", True))

    def test_delete_removes_memo(self):
        memo = self.service.create_memo(MemoForm(title="삭제 대상"))
        self.service.delete_memo(memo.id)
        with self.assertRaises(MemoNotFoundError):
            self.service.get_memo(memo.id)

    def test_missing_memo_raises_not_found_for_get_update_delete(self):
        with self.assertRaises(MemoNotFoundError):
            self.service.get_memo(999)
        with self.assertRaises(MemoNotFoundError):
            self.service.update_memo(999, MemoForm(title="x"))
        with self.assertRaises(MemoNotFoundError):
            self.service.delete_memo(999)

    def test_form_rejects_blank_and_too_long_title(self):
        with self.assertRaises(ValidationError):
            MemoForm(title="   ")
        with self.assertRaises(ValidationError):
            MemoForm(title="가" * 101)


if __name__ == "__main__":
    unittest.main()
