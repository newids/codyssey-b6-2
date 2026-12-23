"""화면에 보여 줄 실제 소스 코드 조각을 파일에서 읽는다."""

import inspect
import textwrap
from pathlib import Path

from app import main
from app.models.memo import Memo
from app.repositories.memo_repository import MemoRepository
from app.schemas.memo import MemoForm
from app.services.memo_service import MemoService
from app.templating import TEMPLATES_DIR

ROOT = Path(__file__).resolve().parents[2]

# 템플릿마다 데이터가 들어가는 대표 줄
TEMPLATE_MARKS = {
    "home.html": "<h1>",
    "not_found.html": "{{ message }}",
    "memos/list.html": "{% for memo in memos %}",
    "memos/detail.html": "{{ memo.title }}</h1>",
    "memos/form.html": 'name="title"',
}


def snippet(target) -> dict:
    """함수나 클래스의 소스. start는 파일에서의 첫 줄 번호다."""
    lines, start = inspect.getsourcelines(target)
    path = Path(inspect.getsourcefile(target)).relative_to(ROOT)
    return {"file": path.as_posix(), "start": start, "lines": textwrap.dedent("".join(lines)).splitlines()}


def line_of(code: dict, text: str) -> int:
    """text가 처음 나오는 줄 번호. 없으면 오류로 알려 코드와 시연이 어긋나는 것을 막는다."""
    for number, line in enumerate(code["lines"], code["start"]):
        if text in line:
            return number
    raise LookupError(f"{code['file']} 에 {text!r} 이 없습니다")


def service_code(name: str) -> dict:
    return snippet(getattr(MemoService, name))


def repository_code(name: str) -> dict:
    return snippet(getattr(MemoRepository, name))


def form_code() -> dict:
    return snippet(MemoForm)


def model_code() -> dict:
    return snippet(Memo)


def handler_code() -> dict:
    return snippet(main.memo_not_found_handler)


def template_code(name: str) -> dict:
    path = TEMPLATES_DIR / name
    return {"file": path.relative_to(ROOT).as_posix(), "start": 1,
            "lines": path.read_text(encoding="utf-8").splitlines()}


def text_code(name: str) -> dict:
    return {"file": name, "start": 1, "lines": (ROOT / name).read_text(encoding="utf-8").splitlines()}
