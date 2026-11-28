# 04. 평가 항목 답변

> 각 답은 **한 줄 요약 → 근거(코드 위치)** 순서입니다. 면접처럼 말할 때는 굵은 글씨만 말해도 됩니다.

---

## 항목 1 — 동작 확인

| 질문 | 답 | 확인 방법 |
|---|---|---|
| 홈 화면 출력 + CRUD 동작 | **`GET /` 홈(설명 + 링크 2개), 목록·상세·등록·수정·삭제 모두 동작** | 시연 2~10번, `tests/test_memo_routes.py` |
| 리다이렉트로 중복 방지 | **POST 3종 모두 `RedirectResponse(status_code=303)` → 브라우저의 마지막 요청이 GET 이라 F5 해도 다시 저장되지 않음** | `app/routers/memos.py` `_redirect()`, `scripts/prg_check.sh` 3단계(개수 4 → 4) |
| SQLite DB 파일 / 직접 확인 | **서버 시작 시 `init_db()` 가 프로젝트 루트에 `database.db` 생성. `python scripts/inspect_db.py`(순수 sqlite3) 또는 DB Browser 로 확인** | `app/main.py` lifespan, `scripts/inspect_db.py` |
| 없는 데이터 조회 | **서비스가 `MemoNotFoundError` → `main.py` 핸들러가 404 "해당 데이터를 찾을 수 없습니다" + 목록 버튼. 상세·수정 폼·수정·삭제 모두 동일. 범위를 벗어난 id(음수, 64bit 초과)도 500 이 아닌 404** | `app/main.py`, `templates/not_found.html` |
| README 실행 절차 | **venv 생성 → `pip install -r requirements.txt` → `uvicorn app.main:app --port 8000`** | `README.md` 1장 |

---

## 항목 2 — 구조 설명

### Q. 각 디렉터리의 역할은?

| 디렉터리 | 역할 | 한 줄 |
|---|---|---|
| `routers/` | HTTP 입출력 | **"어떤 요청을 받아 어떤 화면/리다이렉트로 응답할지"** |
| `services/` | 비즈니스 로직 | **"무엇이 허용되고 무엇이 오류인지"** (없는 메모 → 예외, DTO 변환) |
| `repositories/` | 데이터 접근 | **"DB 에서 어떻게 꺼내고 넣는지"** (select/add/commit/delete) |
| `models/` | 테이블 정의 | **`Memo` 클래스 = `memos` 테이블** |
| (추가) `schemas/` | 계층 간 데이터 모양 | `MemoForm`(입력 검증), `MemoRead`(출력 DTO) |

### Q. 라우터와 서비스를 나눈 기준은? 라우터에 남은 로직은 왜 거기 있나?

- **기준: "HTTP 를 알아야 하는가?"** 알아야 하면 라우터, HTTP 없이도 성립하면 서비스.
- 라우터에 남긴 것과 이유:
  - `Form()` 파싱, `TemplateResponse`, `RedirectResponse(303)`, 상태코드(422/404) → **HTTP 고유**.
  - `MemoForm(**values)` 검증 후 폼 재렌더링 → 검증 **규칙**은 `schemas/memo.py` 에 있고, 라우터는 "실패하면 어떤 **화면**을 보여줄지"만 결정. 실패 시 응답 방식(폼 다시 보여주기)이 HTTP/화면 관심사라서.
  - `FLASH_MESSAGES` (등록/수정/삭제 안내 문구) → 화면 표시용이라서.
- 그래서 서비스는 CLI(`scripts/seed.py`)나 테스트에서도 HTTP 없이 그대로 재사용됩니다.

### Q. 모델 필드를 왜 이렇게 구성했나?

| 필드 | 타입 | 이유 |
|---|---|---|
| `id` | `Integer` PK, 자동 증가 | 상세/수정/삭제 URL 의 식별자 (`/memos/{id}`) |
| `title` | `String(100)`, NOT NULL, index | 목록에 보이는 짧은 필수값. 길이 제한으로 화면 깨짐 방지, 검색 대상이라 인덱스 |
| `content` | `Text`, NOT NULL, 기본값 `""` | 길이 제한 없는 본문. 비워도 되지만 NULL 대신 빈 문자열로 통일 |
| `is_pinned` | `Boolean`, 기본 False | 중요 메모를 목록 맨 위로 (정렬 기준) |
| `created_at` / `updated_at` | `DateTime`, `default` / `onupdate=datetime.now` | 작성·수정 시각 자동 기록. SQLite `CURRENT_TIMESTAMP` 는 UTC 라서 앱 현지 시각 사용 |

### Q. Session 메서드 ↔ SQL

| Session | SQL | 위치 |
|---|---|---|
| `add(obj)` | 아직 SQL 없음 (세션에 "새 객체" 등록) | `memo_repository.py:29` |
| `commit()` | 쌓인 변경을 flush(`INSERT`/`UPDATE`/`DELETE`) 후 `COMMIT` | `:30`, `:38`, `:45` |
| `refresh(obj)` | `SELECT ... WHERE id = ?` 로 최신값 재조회 | `:31` |
| `get(Memo, id)` / `query(Memo).get(id)` | `SELECT ... WHERE id = ?` (세션 캐시에 있으면 생략) | `:25` |
| `scalars(select(Memo).where(...).order_by(...))` = 예전 `query(Memo).filter(...).all()` | `SELECT ... WHERE ... ORDER BY ...` | `:13-21` |
| 속성 변경 후 `commit()` | `UPDATE memos SET ... WHERE id = ?` | `:34-38` |
| `execute(delete(Memo).where(...))` | `DELETE FROM memos WHERE id = ?` | `:42-46` |
| `rollback()` | `ROLLBACK` | (오류 시) |

> SQLAlchemy 2.x 권장 문법(`select()` + `scalars()`)을 썼습니다. `query()` 는 1.x 스타일로 같은 SQL 이 나갑니다.

---

## 항목 3 — 흐름 설명

### Q. 라우터 → 서비스 → 저장소 → 템플릿 흐름 (상세 조회 예)

1. 브라우저 `GET /memos/3` → Uvicorn → FastAPI 가 `memo_detail(memo_id=3)` 선택 (경로 파라미터를 `int` 로 변환)
2. `Depends(get_memo_service)` → `get_db()` 가 세션 생성 → `MemoRepository(db)` → `MemoService(repo)` 조립
3. **Service** `get_memo(3)` → **Repository** `find_by_id(3)` → `SELECT * FROM memos WHERE id = 3`
4. 없으면 `MemoNotFoundError` → 404 안내 화면 / 있으면 ORM `Memo` → `MemoRead` DTO
5. **Router** `TemplateResponse(request, "memos/detail.html", {"memo": dto})` → Jinja2 가 HTML 생성 → 응답
6. 응답 후 `get_db()` 의 `finally` 에서 세션 close

등록은 3~5단계가 `INSERT` → `RedirectResponse(303)` 로 바뀌고, 브라우저가 상세 GET 을 다시 보내 위 흐름을 탑니다.

### Q. GET 과 POST 의 차이, 왜 분리?

- **GET = 조회. 안전·멱등. 데이터는 URL(`?q=`)** → 북마크·캐시·새로고침해도 문제 없음.
- **POST = 상태 변경. 비멱등. 데이터는 본문** → 반복하면 중복 생성.
- 분리 이유: 브라우저/크롤러/프록시는 **GET 을 마음대로 다시 보내도 된다고 가정**합니다. 변경을 GET 으로 하면 링크 미리보기나 새로고침만으로 데이터가 생기거나 지워집니다. 그래서 이 앱은 **삭제도 POST 폼 버튼**입니다.

### Q. PRG 를 쓰는 이유와 303 을 쓰는 이유

- **PRG 이유**: POST 응답으로 바로 HTML 을 주면 브라우저의 "마지막 요청"이 POST 로 남아 **F5 = 같은 등록 재실행**. 303 으로 GET 화면에 보내면 마지막 요청이 GET 이 되어 새로고침이 안전해지고, URL 도 `/memos/7` 처럼 공유 가능한 주소가 됩니다.
- **303 이유**: 303 See Other 는 **"메서드를 GET 으로 바꿔서 이 URL 로 가라"** 가 명시된 코드. FastAPI `RedirectResponse` 기본값 **307 은 POST 를 그대로 유지**해서 다시 POST 가 가버리므로 PRG 가 깨집니다. 302 는 브라우저마다 해석이 갈렸던 역사가 있어 의미가 확실한 303 을 씁니다.

### Q. ORM CRUD 원리를 내 코드로

- `models/memo.py` 의 `class Memo(Base)` 가 `Base.metadata` 에 `memos` 테이블로 등록 → `init_db()` 의 `create_all` 이 `CREATE TABLE`.
- 요청마다 `get_db()` 가 **Session**(작업 단위)을 열고, 저장소가 그 세션으로:
  - C: `Memo(...)` 객체 생성 → `add` → `commit` 때 `INSERT`
  - R: `select(Memo)` / `get` → 결과 행이 `Memo` 객체로 매핑
  - U: 객체 속성 변경 → 세션이 변경을 추적(dirty) → `commit` 때 `UPDATE`
  - D: `delete(Memo).where(...)` → `DELETE`
- 서비스는 결과를 `MemoRead` 로 바꿔 템플릿에 전달 → 화면은 DB 구조를 모름.

---

## 항목 4 — 확장·응용

### Q. 폼 값이 서버에서 처리되는 과정

1. `<input name="title">` 등 → 브라우저가 `title=...&content=...` 형태(`application/x-www-form-urlencoded`)로 POST 본문 전송
2. FastAPI 가 `python-multipart` 로 본문 파싱 → `title: str = Form("")` 처럼 **이름이 같은 파라미터**에 넣고 타입 변환 (`is_pinned: bool = Form(False)`: 체크 시 `"true"` → `True`, 미체크 시 값이 안 와서 기본값 `False`)
3. 라우터가 `MemoForm(**values)` 로 Pydantic 검증: 앞뒤 공백 제거 → 제목 필수 → 100자 이하
4. 통과하면 서비스로, 실패하면 저장하지 않고 422 + 입력값 유지 + 오류 문구로 폼 재표시

### Q. 레이어 없이 라우터에 다 넣으면?

- **중복**: 등록·수정에 같은 검증/DB 코드가 복붙되고, 한 곳만 고쳐 버그 발생.
- **테스트 어려움**: 로직을 시험하려면 매번 HTTP 요청을 만들어야 함. (지금은 `test_memo_service.py` 가 HTTP 없이 서비스만 시험)
- **재사용 불가**: CLI(`scripts/seed.py`), REST API, 배치에서 같은 로직을 못 씀.
- **변경 파급**: DB 를 바꾸거나 화면을 바꿀 때 모든 라우터 함수를 고쳐야 함.
- **트랜잭션·세션 관리가 흩어져** 누락(커밋 안 함, 세션 안 닫음)이 생기기 쉬움.

### Q. SQLite → PostgreSQL 로 바꾸려면?

1. 드라이버 설치: `pip install "psycopg[binary]"` (requirements 에 추가)
2. **접속 URL만 변경**: `DATABASE_URL=postgresql+psycopg://user:pw@host:5432/memo` — `app/database.py` 가 환경변수를 읽도록 이미 되어 있음
3. `check_same_thread` 는 SQLite 전용 → 이미 `sqlite` 일 때만 넣도록 분기됨
4. 운영에서는 `create_all` 대신 마이그레이션 도구(Alembic) 사용, 기존 데이터 이전
5. DB 별 차이 확인: PostgreSQL `LIKE` 는 대소문자 구분 → 검색을 `ilike` 로 바꾸는 정도
- **바뀌지 않는 것**: 모델, 저장소의 ORM 코드, 서비스, 라우터, 템플릿 — ORM 이 SQL 방언 차이를 흡수하기 때문.

### Q. 메모에 카테고리(연관관계)를 추가하려면?

| 레이어 | 변경 |
|---|---|
| `models/` | `Category` 모델 추가(`id`, `name`). `Memo.category_id = mapped_column(ForeignKey("categories.id"), nullable=True)`, 양쪽에 `relationship(back_populates=...)` |
| DB | 새 테이블 + `memos.category_id` 컬럼 → 마이그레이션(Alembic) 또는 개발 중이면 DB 재생성 |
| `repositories/` | `CategoryRepository` 추가. 메모 목록에서 카테고리 이름이 필요하면 `selectinload(Memo.category)`로 N+1 방지, 카테고리 필터 `where(Memo.category_id == id)` |
| `schemas/` | `MemoForm.category_id: int | None`, `MemoRead.category_name` |
| `services/` | "존재하는 카테고리인지" 검증, 카테고리 삭제 시 메모 처리 규칙(NULL 로/같이 삭제/삭제 금지) 결정 |
| `routers/` + `templates/` | 폼에 `<select name="category_id">` 와 `Form()` 파라미터, 카테고리 CRUD 라우터, 목록 필터 |

### Q. SSR → REST API + 프론트엔드 분리로 바꾸면?

| 레이어 | 변화 |
|---|---|
| `routers/` | **변경**: `TemplateResponse`/`RedirectResponse` → JSON 반환. `Form()` → Pydantic 바디(JSON). 303 리다이렉트 대신 `201 Created`/`200`/`204 No Content`/`404 JSON` |
| `templates/`, `static/` | **제거** → 별도 프론트엔드(React 등)로 이동. PRG 는 프론트 라우팅이 담당 |
| `schemas/` | **유지·확장**: `MemoRead` 가 그대로 `response_model` 이 됨, `MemoForm` → `MemoCreate`/`MemoUpdate` |
| `services/` | **유지** (HTTP 를 몰랐기 때문에 그대로 재사용) |
| `repositories/`, `models/`, `database.py` | **유지** |
| `main.py` | CORS 설정 추가, 404 핸들러를 JSON 응답으로 |

→ 레이어를 나눈 덕분에 **바뀌는 건 가장 바깥(라우터·뷰)뿐**이라는 게 핵심.
