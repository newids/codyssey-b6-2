"""애플리케이션 진입점: 앱 생성, 라우터 등록, 예외 → 안내 화면 연결."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.database import DATABASE_URL, init_db
from app.routers import home, memos
from app.services.memo_service import MemoNotFoundError
from app.templating import templates

logger = logging.getLogger("uvicorn.error")
STATIC_DIR = Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()  # 서버 시작 시 테이블 생성 → database.db 파일이 생긴다
    logger.info("Database ready: %s", DATABASE_URL)
    yield


app = FastAPI(title="나의 메모 앱", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(home.router)
app.include_router(memos.router)


def _not_found_page(request: Request, message: str) -> HTMLResponse:
    return templates.TemplateResponse(
        request, "not_found.html", {"message": message}, status_code=status.HTTP_404_NOT_FOUND
    )


@app.exception_handler(MemoNotFoundError)
async def memo_not_found_handler(request: Request, exc: MemoNotFoundError) -> HTMLResponse:
    logger.info("Memo not found: id=%s path=%s", exc.memo_id, request.url.path)
    return _not_found_page(request, f"{exc.memo_id}번 메모를 찾을 수 없습니다.")


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    if exc.status_code == status.HTTP_404_NOT_FOUND:
        return _not_found_page(request, "요청하신 페이지를 찾을 수 없습니다.")
    return HTMLResponse(str(exc.detail), status_code=exc.status_code)
