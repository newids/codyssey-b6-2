"""HTTP 흐름 테스트: SSR 화면, PRG(303), 404 안내, 검증 오류."""

import re
import unittest

from app.database import Base, engine, init_db
from app.main import app
from tests.asgi_client import Client


class MemoRoutesTest(unittest.TestCase):
    def setUp(self) -> None:
        Base.metadata.drop_all(bind=engine)
        init_db()
        self.client = Client(app)

    def _create(self, title="첫 메모", content="내용") -> int:
        res = self.client.post("/memos", {"title": title, "content": content})
        return int(re.search(r"/memos/(\d+)", res.headers["location"]).group(1))

    def test_home_explains_app_and_links_to_list_and_new(self):
        res = self.client.get("/")
        self.assertEqual(res.status, 200)
        self.assertIn("text/html", res.headers["content-type"])
        self.assertIn('href="/memos"', res.text)
        self.assertIn('href="/memos/new"', res.text)

    def test_create_redirects_with_303_to_detail(self):
        res = self.client.post("/memos", {"title": "첫 메모", "content": "내용", "is_pinned": "true"})
        self.assertEqual(res.status, 303)
        self.assertRegex(res.headers["location"], r"^/memos/\d+\?msg=created$")
        detail = self.client.get(res.headers["location"])
        self.assertEqual(detail.status, 200)
        for text in ("첫 메모", "내용", "중요", "작성일시", "수정일시", "메모가 등록되었습니다."):
            self.assertIn(text, detail.text)

    def test_list_and_search(self):
        self._create("FastAPI 정리")
        self._create("장보기 목록")
        listing = self.client.get("/memos")
        self.assertIn("FastAPI 정리", listing.text)
        self.assertIn("장보기 목록", listing.text)
        found = self.client.get("/memos?q=FastAPI")
        self.assertIn("FastAPI 정리", found.text)
        self.assertNotIn("장보기 목록", found.text)

    def test_new_and_edit_forms_render(self):
        memo_id = self._create()
        new_form = self.client.get("/memos/new")
        self.assertIn('method="post" action="/memos"', new_form.text)
        edit_form = self.client.get(f"/memos/{memo_id}/edit")
        self.assertIn(f'action="/memos/{memo_id}/edit"', edit_form.text)
        self.assertIn('value="첫 메모"', edit_form.text)

    def test_update_redirects_and_persists(self):
        memo_id = self._create()
        res = self.client.post(f"/memos/{memo_id}/edit", {"title": "수정됨", "content": "새 내용"})
        self.assertEqual(res.status, 303)
        self.assertEqual(res.headers["location"], f"/memos/{memo_id}?msg=updated")
        self.assertIn("수정됨", self.client.get(f"/memos/{memo_id}").text)

    def test_delete_redirects_and_detail_becomes_404(self):
        memo_id = self._create()
        res = self.client.post(f"/memos/{memo_id}/delete")
        self.assertEqual(res.status, 303)
        self.assertEqual(res.headers["location"], "/memos?msg=deleted")
        gone = self.client.get(f"/memos/{memo_id}")
        self.assertEqual(gone.status, 404)
        self.assertIn("해당 데이터를 찾을 수 없습니다", gone.text)

    def test_missing_memo_shows_not_found_page_for_all_actions(self):
        self.assertEqual(self.client.get("/memos/999").status, 404)
        self.assertEqual(self.client.get("/memos/999/edit").status, 404)
        self.assertEqual(self.client.post("/memos/999/edit", {"title": "x"}).status, 404)
        self.assertEqual(self.client.post("/memos/999/edit", {"title": ""}).status, 404)
        self.assertEqual(self.client.post("/memos/999/delete").status, 404)
        self.assertEqual(self.client.get("/no-such-page").status, 404)

    def test_out_of_range_id_shows_not_found_instead_of_500(self):
        huge = "99999999999999999999"  # SQLite INTEGER(64bit) 범위 초과
        self.assertEqual(self.client.get(f"/memos/{huge}").status, 404)
        self.assertEqual(self.client.get(f"/memos/{huge}/edit").status, 404)
        self.assertEqual(self.client.post(f"/memos/{huge}/edit", {"title": "x"}).status, 404)
        self.assertEqual(self.client.post(f"/memos/{huge}/delete").status, 404)
        self.assertEqual(self.client.get("/memos/-1").status, 404)

    def test_blank_title_is_not_saved_and_shows_message(self):
        res = self.client.post("/memos", {"title": "   ", "content": "남겨둘 내용"})
        self.assertEqual(res.status, 422)
        self.assertIn("제목은 필수 입력값입니다.", res.text)
        self.assertIn("남겨둘 내용", res.text)  # 입력값 유지
        self.assertIn("아직 메모가 없습니다", self.client.get("/memos").text)

    def test_blank_title_on_edit_keeps_original(self):
        memo_id = self._create("원래 제목")
        res = self.client.post(f"/memos/{memo_id}/edit", {"title": ""})
        self.assertEqual(res.status, 422)
        self.assertIn("원래 제목", self.client.get(f"/memos/{memo_id}").text)

    def test_user_input_is_html_escaped(self):
        memo_id = self._create("<script>alert(1)</script>")
        detail = self.client.get(f"/memos/{memo_id}")
        self.assertNotIn("<script>alert(1)</script>", detail.text)
        self.assertIn("&lt;script&gt;", detail.text)


if __name__ == "__main__":
    unittest.main()
