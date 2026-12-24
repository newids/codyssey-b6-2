"""시연 재생기(demo/player)가 실제 앱과 같은 내용을 보여 주는지 확인한다."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "demo" / "player"), str(ROOT)]

import tests  # noqa: E402, F401  앱보다 먼저 불러 테스트 전용 DB를 쓰게 한다

import build_motion  # noqa: E402
import scenario  # noqa: E402

from app import database  # noqa: E402
from app.main import app  # noqa: E402
from app.routers import memos  # noqa: E402
from app.schemas.memo import MemoForm  # noqa: E402

AREAS = {"page", "net", "db", "code", "sql"}


class MotionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.engine = database.engine
        cls.record = scenario.build()

    def steps(self, program: int, chapter: str | None = None) -> list[dict]:
        return [step for c in self.record["programs"][program]["chapters"] if chapter in (None, c["id"])
                for cmd in c["cmds"] for step in cmd["steps"]]

    def all_steps(self) -> list[dict]:
        return [step for program in range(len(self.record["programs"])) for step in self.steps(program)]

    def test_every_step_has_explanation_and_visible_focus(self):
        for step in self.all_steps():
            self.assertTrue(step["cap"] and step["why"], step)
            self.assertIn(len(step["at"]), (1, 2), step["cap"])
            for area, tag in step["at"]:
                self.assertIn(area, AREAS)
                self.assertTrue(tag)

    def test_every_action_has_steps(self):
        for program in self.record["programs"]:
            for chapter in program["chapters"]:
                for cmd in chapter["cmds"]:
                    self.assertTrue(cmd["steps"], cmd["line"])

    def test_highlighted_code_matches_source_files(self):
        for code in self.record["codes"]:
            lines = (ROOT / code["file"]).read_text(encoding="utf-8").splitlines()
            part = lines[code["start"] - 1:code["start"] - 1 + len(code["lines"])]
            self.assertEqual([line.strip() for line in part], [line.strip() for line in code["lines"]])
        for step in self.all_steps():
            if step["s"]["code"]:
                code = self.record["codes"][step["s"]["code"]["i"]]
                self.assertTrue(code["start"] <= step["s"]["code"]["a"] <= step["s"]["code"]["b"]
                                < code["start"] + len(code["lines"]))

    def test_every_post_is_answered_with_303_or_validation_error(self):
        answered = {(n["u"], n["s"]) for step in self.all_steps() for n in step["s"]["net"]
                    if n["m"] == "POST" and "s" in n}
        self.assertEqual({status for _, status in answered}, {303, 422})

    def test_refresh_sends_only_get_and_keeps_rows(self):
        steps = self.steps(0, "prg")
        self.assertEqual({step["s"]["net"][-1]["m"] for step in steps}, {"GET"})
        self.assertEqual({len(step["s"]["rows"]) for step in steps}, {4})

    def test_new_row_appears_only_after_commit(self):
        steps = [step for step in self.steps(1, "post") if step["op"] in ("write", "commit")]
        self.assertEqual([(step["name"], len(step["s"]["rows"])) for step in steps], [("INSERT", 3), ("COMMIT", 4)])

    def test_flow_passes_layers_in_order(self):
        names = [step["name"] for step in self.steps(1, "get")]
        self.assertEqual(names, ["동작", "요청", "라우터", "서비스", "저장소", "SELECT", "템플릿", "화면"])

    def test_data_survives_restart(self):
        steps = self.steps(0, "db")
        self.assertEqual({len(step["s"]["rows"]) for step in steps}, {3})

    def test_build_leaves_app_untouched(self):
        self.assertEqual(app.dependency_overrides, {})
        self.assertIs(memos.MemoForm, MemoForm)
        self.assertIs(database.engine, self.engine)
        self.assertNotEqual(database.engine.url.database, str(ROOT / "database.db"))

    def test_generated_html_is_up_to_date(self):
        saved = build_motion.OUTPUT.read_text(encoding="utf-8")
        self.assertTrue(saved == build_motion.render(), "python demo/player/build_motion.py 를 다시 실행하세요")
        for link in ("https://newids.github.io/codyssey-b6-2/video/index.html", "https://github.com/newids/codyssey-b6-2"):
            self.assertIn(f'href="{link}"', saved)


if __name__ == "__main__":
    unittest.main()
