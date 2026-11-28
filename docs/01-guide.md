# 01. 과제 수행 가이드

과제를 처음부터 다시 만든다고 가정한 순서입니다. 각 단계 끝의 **확인**이 통과하면 다음으로 넘어갑니다.

## 0단계. 도메인 정하기

- 메모(Memo) 선택. 필드 5개: `title`, `content`, `is_pinned`, `created_at`, `updated_at` (+ PK `id`)
- 화면 5개 흐름: 홈 / 목록 / 상세 / 등록 폼 / 수정 폼 (+ 404 안내)

## 1단계. 환경 준비

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install fastapi uvicorn sqlalchemy jinja2 python-multipart
pip freeze | grep -iE "fastapi|uvicorn|sqlalchemy|jinja2|multipart" > requirements.txt
```

**확인**: `python --version` 이 3.10 이상, `requirements.txt` 에 5개 패키지.

## 2단계. DB 연결 (`app/database.py`)

1. `create_engine("sqlite:///.../database.db", connect_args={"check_same_thread": False})`
2. `SessionLocal = sessionmaker(bind=engine)`
3. `class Base(DeclarativeBase)`
4. `get_db()` : `yield` 로 세션을 주고 `finally` 에서 닫는 제너레이터 → `Depends(get_db)` 로 사용

## 3단계. 모델 (`app/models/memo.py`)

- `class Memo(Base)`, `__tablename__ = "memos"`, `Mapped[...] = mapped_column(...)`
- 앱 시작 시 `Base.metadata.create_all(engine)` → 테이블 생성

**확인**: 서버 실행 후 `database.db` 생성, `python scripts/inspect_db.py` 로 스키마 출력.

## 4단계. 아래에서 위로 레이어 쌓기

| 순서 | 파일 | 하는 일 | 모르는 것 |
|---|---|---|---|
| ① | `repositories/memo_repository.py` | `select / add / commit / delete` | HTTP, 화면 |
| ② | `schemas/memo.py` | `MemoForm`(입력 검증), `MemoRead`(출력 DTO) | DB |
| ③ | `services/memo_service.py` | 없으면 `MemoNotFoundError`, ORM → DTO 변환 | HTTP, SQL |
| ④ | `dependencies.py` | `get_db → MemoRepository → MemoService` 조립 | — |
| ⑤ | `routers/memos.py` | `Form()` 수신, 서비스 호출, `TemplateResponse` / `RedirectResponse(303)` | SQL |

## 5단계. 템플릿 (`app/templates/`)

- `base.html` 을 `{% extends %}` 해서 공통 헤더 재사용
- 폼: `<form method="post" action="/memos">` + `name` 속성이 `Form()` 파라미터 이름과 같아야 함
- 삭제는 링크(GET)가 아니라 **POST 폼 버튼** (GET 으로 데이터를 지우면 안 됨)

## 6단계. PRG · 404 · 검증

- POST 핸들러는 모두 `return RedirectResponse(url, status_code=303)`
- 없는 id → 서비스가 `MemoNotFoundError` → `main.py` 예외 핸들러가 `not_found.html`(404)
- 제목 공백 → `MemoForm` 검증 실패 → 저장하지 않고 폼을 422 로 다시 렌더링(입력값 유지)

## 7단계. 검증

```bash
python -m unittest discover -s tests -t . -v   # 18 tests OK
./scripts/prg_check.sh                          # 303 / 404 확인
```

브라우저에서: 등록 → 상세에서 **F5** → 목록 개수가 늘지 않는지 확인.

## 제출 체크리스트

- [x] `routers/ services/ repositories/ models/ templates/` 분리
- [x] `requirements.txt` (5개 패키지만)
- [x] 홈: 설명 문장 + 링크 2개 이상
- [x] CRUD 5종 + 상세에 전체 필드 + 수정/삭제/목록 링크
- [x] 폼: 입력 필드, 저장 버튼, 취소 링크 / POST / `Form()`
- [x] POST 후 `RedirectResponse(status_code=303)`
- [x] `Depends(get_db)` 세션 주입, `database.db` 생성
- [x] 없는 데이터 → 안내 화면
- [x] README 실행 방법, 스크린샷
- [x] 보너스: 검색, 검증, 수정/삭제 UX
