"""시연용 서버: 실제 앱(app/)을 임시 DB로 실행하면서 레이어를 지날 때마다 알려 준다.

- 앱 코드는 고치지 않는다. 서비스와 저장소를 상속한 Traced* 클래스를 FastAPI의
  dependency_overrides로 끼우고, SQL은 SQLAlchemy 이벤트로 받는다.
- 강조할 코드 줄도 실행 중인 호출 스택에서 읽으므로 실제로 실행된 줄이다.
- 테이블 내용은 별도 sqlite3 연결로 읽는다. 그래서 COMMIT 전의 변경은 보이지 않는다.
"""

import asyncio
import contextlib
import io
import logging
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
from collections.abc import Callable, Iterator
from datetime import datetime, timedelta
from pathlib import Path
from unittest import mock

from sqlalchemy import create_engine, event

from app import database, main
from app.dependencies import get_memo_service
from app.models.memo import Memo
from app.repositories import memo_repository
from app.repositories.memo_repository import MemoRepository
from app.routers import memos as memos_router
from app.schemas.memo import MemoForm
from app.services import memo_service
from app.services.memo_service import MemoNotFoundError, MemoService
from scripts import seed
from tests.asgi_client import Client, Response

ROOT = Path(__file__).resolve().parents[2]
INSPECT_SCRIPT = ROOT / "scripts" / "inspect_db.py"
CLOCK_START = datetime(2026, 12, 23, 10, 0, 0)

Emit = Callable[..., None]


def running_line(module) -> int:
    """지금 호출 스택에서 module 파일의 코드가 멈춰 있는 줄 번호."""
    frame = sys._getframe()
    while frame is not None:
        if frame.f_code.co_filename == module.__file__:
            return frame.f_lineno
        frame = frame.f_back
    raise LookupError(f"호출 스택에 {module.__name__} 이 없습니다")


class TracedRepository(MemoRepository):
    def __init__(self, db, emit: Emit) -> None:
        super().__init__(db)
        self._emit = emit

    def _enter(self, name: str) -> None:
        self._emit("repo", name=name, line=running_line(memo_service))

    def find_all(self, keyword=None):
        self._enter("find_all")
        found = super().find_all(keyword)
        self._emit("found", ids=[memo.id for memo in found])
        return found

    def find_by_id(self, memo_id):
        self._enter("find_by_id")
        return super().find_by_id(memo_id)

    def create(self, title, content, is_pinned):
        self._enter("create")
        return super().create(title, content, is_pinned)

    def update(self, memo, title, content, is_pinned):
        self._enter("update")
        return super().update(memo, title, content, is_pinned)

    def delete(self, memo_id):
        self._enter("delete")
        return super().delete(memo_id)


class TracedService(MemoService):
    def __init__(self, repository: TracedRepository, emit: Emit) -> None:
        super().__init__(repository)
        self._emit = emit

    def _call(self, name: str, *args):
        self._emit("service", name=name, line=running_line(memos_router))
        try:
            return getattr(super(), name)(*args)
        except MemoNotFoundError as error:
            trace = error.__traceback__
            while trace.tb_next is not None:
                trace = trace.tb_next
            self._emit("missing", name=name, memo_id=error.memo_id, line=trace.tb_lineno)
            raise

    def list_memos(self, keyword=None):
        return self._call("list_memos", keyword)

    def get_memo(self, memo_id):
        return self._call("get_memo", memo_id)

    def create_memo(self, form):
        return self._call("create_memo", form)

    def update_memo(self, memo_id, form):
        return self._call("update_memo", memo_id, form)

    def delete_memo(self, memo_id):
        return self._call("delete_memo", memo_id)


class DemoServer:
    """임시 DB 위에서 도는 앱. emit(kind, **data)으로 일어난 일을 순서대로 알린다."""

    def __init__(self, emit: Emit, folder: Path) -> None:
        self._emit = emit
        self._muted = False
        self.db_path = folder / "database.db"
        self.now = CLOCK_START
        self._connect()

    # ---- DB 연결 ----
    def _connect(self) -> None:
        self.engine = create_engine(f"sqlite:///{self.db_path}", connect_args={"check_same_thread": False})
        event.listen(self.engine, "after_cursor_execute", self._on_sql)

    def notify(self, kind: str, **data) -> None:
        if not self._muted:
            self._emit(kind, **data)

    def _on_sql(self, _conn, _cursor, statement, parameters, _context, _many) -> None:
        if self._muted or statement.startswith("PRAGMA"):
            return
        self.notify("sql", text=" ".join(statement.split()), params=list(parameters),
                    line=running_line(memo_repository))

    def _service(self) -> Iterator[MemoService]:
        db = database.SessionLocal(bind=self.engine)
        event.listen(db, "after_commit",
                     lambda _: self.notify("commit", line=running_line(memo_repository)))
        try:
            yield TracedService(TracedRepository(db, self.notify), self.notify)
        finally:
            db.close()

    def rows(self) -> list[list]:
        """커밋된 memos 테이블. [id, title, is_pinned, updated_at]"""
        with contextlib.closing(sqlite3.connect(self.db_path)) as conn:
            if not conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'memos'").fetchone():
                return []
            found = conn.execute("SELECT id, title, is_pinned, substr(updated_at, 12, 8) FROM memos ORDER BY id")
            return [list(row) for row in found]

    # ---- 앱에 끼우기 ----
    def _traced_form(self, **values) -> MemoForm:
        line = running_line(memos_router)
        try:
            form = MemoForm(**values)
        except ValueError as error:
            self.notify("form", values=values, ok=False, line=line)
            raise error
        self.notify("form", values=values, ok=True, line=line)
        return form

    def _stamp_insert(self, _mapper, _conn, memo: Memo) -> None:
        memo.created_at = memo.updated_at = self.now

    def _stamp_update(self, _mapper, _conn, memo: Memo) -> None:
        memo.updated_at = self.now

    @contextlib.contextmanager
    def installed(self) -> Iterator["DemoServer"]:
        """블록 안에서만 추적을 켠다. 시각은 가짜 시계로 고정해 결과가 항상 같다."""
        overrides = {**main.app.dependency_overrides, get_memo_service: self._service}
        event.listen(Memo, "before_insert", self._stamp_insert)
        event.listen(Memo, "before_update", self._stamp_update)
        try:
            with mock.patch.object(main.app, "dependency_overrides", overrides), \
                 mock.patch.object(memos_router, "MemoForm", self._traced_form):
                yield self
        finally:
            event.remove(Memo, "before_insert", self._stamp_insert)
            event.remove(Memo, "before_update", self._stamp_update)
            self.engine.dispose()

    # ---- 시연 동작 ----
    def tick(self, seconds: int = 20) -> None:
        self.now += timedelta(seconds=seconds)

    def start(self) -> str:
        """앱의 lifespan을 실제로 실행해 테이블을 만들고, 그때 남은 로그를 돌려준다."""
        captured = io.StringIO()
        handler = logging.StreamHandler(captured)
        logger = logging.getLogger("uvicorn.error")
        level = logger.level

        async def run() -> None:
            async with main.app.router.lifespan_context(main.app):
                pass

        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        self._muted = True
        try:
            with mock.patch.object(database, "engine", self.engine), \
                 mock.patch.object(main, "DATABASE_URL", "sqlite:///database.db"):
                asyncio.run(run())
        finally:
            self._muted = False
            logger.setLevel(level)
            logger.removeHandler(handler)
        return captured.getvalue().strip()

    def restart(self) -> str:
        """연결을 모두 버리고 같은 DB 파일로 다시 시작한다."""
        self.engine.dispose()
        self._connect()
        return self.start()

    def seed(self) -> str:
        """scripts/seed.py를 실행하고 출력을 돌려준다."""
        captured = io.StringIO()
        self._muted = True
        try:
            with mock.patch.object(database, "engine", self.engine), \
                 mock.patch.object(seed, "SessionLocal", lambda: database.SessionLocal(bind=self.engine)), \
                 contextlib.redirect_stdout(captured):
                seed.main()
        finally:
            self._muted = False
        return captured.getvalue().strip()

    def inspect(self) -> str:
        """scripts/inspect_db.py를 별도 프로세스로 실행한다. 임시 경로만 파일 이름으로 바꾼다."""
        done = subprocess.run([sys.executable, str(INSPECT_SCRIPT), str(self.db_path)],
                              capture_output=True, text=True, encoding="utf-8", check=True,
                              env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        return done.stdout.replace(str(self.db_path), "database.db").strip()

    def request(self, method: str, url: str, form: dict | None = None) -> Response:
        async def traced_app(scope, receive, send):
            # Starlette는 이 확장이 있으면 어떤 템플릿을 그렸는지 함께 보내 준다
            scope = {**scope, "extensions": {"http.response.debug": {}}}
            drawn = {}

            async def traced_send(message):
                if message["type"] == "http.response.debug":
                    drawn["template"] = message["info"]["template"].name
                    return
                if message["type"] == "http.response.start":
                    headers = {k.decode(): v.decode() for k, v in message["headers"]}
                    self.notify("response", status=message["status"], location=headers.get("location"),
                                template=drawn.get("template"), endpoint=scope["endpoint"])
                await send(message)

            await main.app(scope, receive, traced_send)

        self.notify("request", method=method, url=url, form=form)
        client = Client(traced_app)
        return client.get(url) if method == "GET" else client.post(url, form)


@contextlib.contextmanager
def demo_server(emit: Emit) -> Iterator[DemoServer]:
    with tempfile.TemporaryDirectory(prefix="memo-demo-") as folder:
        with DemoServer(emit, Path(folder)).installed() as server:
            yield server


def confirm_text(html: str) -> str:
    """삭제 폼의 확인창 문구."""
    return re.search(r"confirm\('([^']+)'\)", html).group(1)
