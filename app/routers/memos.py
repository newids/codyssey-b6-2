"""메모 라우터: 요청 받기 → 서비스 호출 → 템플릿 렌더링 또는 리다이렉트.

규칙
- GET  : 화면을 보여준다 (TemplateResponse)
- POST : 데이터를 바꾼 뒤 303 See Other 로 GET 화면에 보낸다 (PRG 패턴)
"""

from fastapi import APIRouter, Depends, Form, Request, status
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import ValidationError

from app.dependencies import get_memo_service
from app.schemas.memo import MemoForm
from app.services.memo_service import MemoService
from app.templating import templates

router = APIRouter(prefix="/memos", tags=["memos"])

# 리다이렉트 URL 에는 "코드"만 싣고, 실제 문구는 서버가 정한다 (임의 문구 주입 방지)
FLASH_MESSAGES = {
    "created": "메모가 등록되었습니다.",
    "updated": "메모가 수정되었습니다.",
    "deleted": "메모가 삭제되었습니다.",
}


def _redirect(url: str) -> RedirectResponse:
    # 303: "POST 처리 끝, 이 URL 을 GET 으로 다시 요청하라"
    return RedirectResponse(url=url, status_code=status.HTTP_303_SEE_OTHER)


def _form_errors(error: ValidationError) -> dict[str, str]:
    """Pydantic 검증 오류 → {필드명: 사용자용 메시지}."""
    messages = {"string_too_long": "제목은 100자 이하로 입력해 주세요."}
    errors: dict[str, str] = {}
    for item in error.errors():
        field = str(item["loc"][0])
        default = str(item["msg"]).removeprefix("Value error, ")
        errors[field] = messages.get(item["type"], default)
    return errors


def _render_form(
    request: Request, *, action: str, heading: str, values: dict, errors: dict, memo_id=None
) -> HTMLResponse:
    return templates.TemplateResponse(
        request,
        "memos/form.html",
        {"action": action, "heading": heading, "values": values,
         "errors": errors, "memo_id": memo_id},
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT if errors else status.HTTP_200_OK,
    )


@router.get("", response_class=HTMLResponse)
def list_memos(
    request: Request,
    q: str = "",
    msg: str = "",
    service: MemoService = Depends(get_memo_service),
) -> HTMLResponse:
    memos = service.list_memos(q)
    return templates.TemplateResponse(
        request,
        "memos/list.html",
        {"memos": memos, "q": q.strip(), "flash": FLASH_MESSAGES.get(msg)},
    )


@router.get("/new", response_class=HTMLResponse)
def new_memo_form(request: Request) -> HTMLResponse:
    values = {"title": "", "content": "", "is_pinned": False}
    return _render_form(request, action="/memos", heading="새 메모 작성", values=values, errors={})


@router.post("", response_class=HTMLResponse)
def create_memo(
    request: Request,
    title: str = Form(""),
    content: str = Form(""),
    is_pinned: bool = Form(False),
    service: MemoService = Depends(get_memo_service),
):
    values = {"title": title, "content": content, "is_pinned": is_pinned}
    try:
        form = MemoForm(**values)
    except ValidationError as error:
        # 검증 실패는 저장이 일어나지 않았으므로 폼을 다시 보여준다 (입력값 유지)
        return _render_form(request, action="/memos", heading="새 메모 작성",
                            values=values, errors=_form_errors(error))
    memo = service.create_memo(form)
    return _redirect(f"/memos/{memo.id}?msg=created")


@router.get("/{memo_id}", response_class=HTMLResponse)
def memo_detail(
    request: Request,
    memo_id: int,
    msg: str = "",
    service: MemoService = Depends(get_memo_service),
) -> HTMLResponse:
    memo = service.get_memo(memo_id)  # 없으면 MemoNotFoundError → main.py 의 핸들러가 404 화면
    return templates.TemplateResponse(
        request, "memos/detail.html", {"memo": memo, "flash": FLASH_MESSAGES.get(msg)}
    )


@router.get("/{memo_id}/edit", response_class=HTMLResponse)
def edit_memo_form(
    request: Request,
    memo_id: int,
    service: MemoService = Depends(get_memo_service),
) -> HTMLResponse:
    memo = service.get_memo(memo_id)
    values = {"title": memo.title, "content": memo.content, "is_pinned": memo.is_pinned}
    return _render_form(request, action=f"/memos/{memo_id}/edit", heading="메모 수정",
                        values=values, errors={}, memo_id=memo_id)


@router.post("/{memo_id}/edit", response_class=HTMLResponse)
def update_memo(
    request: Request,
    memo_id: int,
    title: str = Form(""),
    content: str = Form(""),
    is_pinned: bool = Form(False),
    service: MemoService = Depends(get_memo_service),
):
    values = {"title": title, "content": content, "is_pinned": is_pinned}
    try:
        form = MemoForm(**values)
    except ValidationError as error:
        service.get_memo(memo_id)  # 없는 메모면 검증 오류보다 404 가 우선
        return _render_form(request, action=f"/memos/{memo_id}/edit", heading="메모 수정",
                            values=values, errors=_form_errors(error), memo_id=memo_id)
    service.update_memo(memo_id, form)
    return _redirect(f"/memos/{memo_id}?msg=updated")


@router.post("/{memo_id}/delete")
def delete_memo(
    memo_id: int,
    service: MemoService = Depends(get_memo_service),
) -> RedirectResponse:
    service.delete_memo(memo_id)
    return _redirect("/memos?msg=deleted")
