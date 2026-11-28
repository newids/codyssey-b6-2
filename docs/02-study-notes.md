# 02. 학습 노트 (핵심만)

## 1. 요청 한 번의 전체 흐름

```text
브라우저 ──HTTP──▶ Uvicorn(ASGI 서버) ──▶ FastAPI 앱
   ▲                                       │ URL·Method 로 라우터 함수 선택
   │                                       ▼
   │            Router  : 요청 파싱(Form/Query/Path), Depends 로 Service 받기
   │              ▼
   │            Service : 규칙 판단(없으면 예외), ORM → DTO 변환
   │              ▼
   │            Repository : Session 으로 SQL 실행
   │              ▼
   │            SQLite (database.db)
   │              ▲ 결과(Memo 객체)
   │            Router  : TemplateResponse(HTML) 또는 RedirectResponse(303)
   └──────── HTML / 303 ───────────────────┘
```

## 2. 레이어 역할

| 레이어 | 알아야 하는 것 | 몰라야 하는 것 | 예 |
|---|---|---|---|
| Router | HTTP(요청, 응답, 상태코드, 템플릿) | SQL | `Form()`, `TemplateResponse`, `RedirectResponse` |
| Service | 비즈니스 규칙 | HTTP, SQL | "없는 메모면 `MemoNotFoundError`" |
| Repository | DB 접근 방법 | HTTP, 규칙 | `select`, `add`, `commit` |
| Model | 테이블 구조 | 나머지 전부 | `Memo` 클래스 |

이렇게 나누면 **바뀌는 이유가 하나씩**만 남습니다. 화면이 바뀌면 Router/템플릿, 규칙이 바뀌면 Service, DB가 바뀌면 Repository/설정만 고칩니다.

## 3. GET vs POST

| | GET | POST |
|---|---|---|
| 의미 | 조회 (읽기) | 상태 변경 (쓰기) |
| 데이터 위치 | URL 쿼리스트링 (`?q=`) | 요청 본문 (form body) |
| 안전/멱등 | 안전·멱등 — 여러 번 해도 결과 같음 | 아님 — 반복하면 중복 생성 |
| 캐시·북마크·미리 가져오기 | 됨 | 안 됨 |

→ 데이터를 바꾸는 요청을 GET 으로 만들면 크롤러·링크 미리보기·뒤로가기만으로 데이터가 지워질 수 있습니다. 그래서 **삭제도 POST 폼**으로 했습니다.

## 4. PRG (Post → Redirect → Get)

```text
POST /memos        → 저장 → 303 See Other, Location: /memos/7
GET  /memos/7      → 상세 화면 200        ← 브라우저 "마지막 요청"은 이 GET
F5 (새로고침)       → GET /memos/7 재요청 → 중복 저장 없음
```

- POST 응답으로 HTML을 바로 주면, F5 때 브라우저가 "양식 다시 제출?"을 묻고 같은 POST가 다시 갑니다.
- **303** 은 "다른 URL을 **GET** 으로 요청하라"는 뜻이 명확합니다. 302 는 역사적으로 메서드 유지 여부가 모호했고, 307/308 은 POST 를 **그대로 유지**하므로 PRG 에 쓰면 안 됩니다.
- FastAPI `RedirectResponse` 기본값은 307 → 반드시 `status_code=303` 지정.

## 5. 폼 데이터가 서버에 들어오는 과정

1. `<input name="title">` → 브라우저가 `title=...&content=...` (`application/x-www-form-urlencoded`) 로 본문 인코딩
2. `python-multipart` 가 본문을 파싱
3. `title: str = Form("")` → 같은 이름의 값을 꺼내 타입 변환 (`is_pinned: bool = Form(False)` 는 `"true"` → `True`)
4. `MemoForm(**values)` → Pydantic 검증(공백 제거, 필수, 100자). 실패 시 `ValidationError` → 폼 재표시

체크박스는 **체크 안 하면 아예 전송되지 않으므로** 기본값 `False` 가 필요합니다.

## 6. SQLAlchemy ORM 과 SQL 대응

| 코드 (`memo_repository.py`) | 실제 SQL |
|---|---|
| `db.add(memo)` | (아직 없음 — 세션에 "추가 예정" 등록) |
| `db.commit()` | `INSERT INTO memos (...) VALUES (?, ...)` → `COMMIT` |
| `db.refresh(memo)` | `SELECT ... FROM memos WHERE id = ?` |
| `db.get(Memo, 3)` | `SELECT ... WHERE id = 3` (세션에 있으면 SQL 생략) |
| `db.scalars(select(Memo).where(Memo.title.like("%a%")).order_by(...))` | `SELECT ... WHERE title LIKE '%a%' ORDER BY ...` |
| `memo.title = "x"; db.commit()` | `UPDATE memos SET title=?, updated_at=? WHERE id=?` |
| `db.execute(delete(Memo).where(Memo.id == 3))` | `DELETE FROM memos WHERE id = 3` |
| `db.rollback()` | `ROLLBACK` |

- **Unit of Work**: 세션이 변경을 모아두었다가 `commit()` 때 한꺼번에 SQL 로 보냄 (flush → commit).
- **Identity Map**: 한 세션 안에서 같은 PK 는 같은 파이썬 객체.
- 값은 `?` 바인딩 파라미터로 전달 → SQL Injection 방지.

## 7. Depends 로 세션 관리

```python
def get_db():
    db = SessionLocal()
    try:
        yield db          # 라우터 함수 실행 동안 사용
    finally:
        db.close()        # 응답 후(예외가 나도) 반드시 반납
```

요청 1건 = 세션 1개. 라우터는 `service = Depends(get_memo_service)` 만 쓰면 되고, 테스트에서는 이 의존성을 바꿔 끼울 수 있습니다.

## 8. SSR (Jinja2)

- 서버가 데이터를 HTML 에 채워 완성된 페이지를 보냄. 브라우저는 그냥 보여줌.
- `{{ 값 }}` 은 **자동 HTML 이스케이프** → `<script>` 를 제목으로 저장해도 실행되지 않음 (테스트로 확인).
- `{% extends "base.html" %}` / `{% block %}` 으로 레이아웃 재사용.

## 9. DTO 를 쓰는 이유 (`MemoRead`)

ORM 객체를 템플릿에 그대로 넘기면 세션이 닫힌 뒤 지연 로딩 오류, 의도치 않은 필드 노출, DB 구조와 화면이 강하게 묶이는 문제가 생깁니다. 서비스가 `MemoRead`(불변 Pydantic 모델)로 바꿔서 넘기면 화면은 DB 를 모릅니다.

## 10. 용어 한 줄 정리

- **ASGI**: 파이썬 비동기 웹 서버 ↔ 앱 사이 규약. Uvicorn 이 서버, FastAPI 가 앱.
- **ORM**: 테이블 ↔ 클래스, 행 ↔ 객체로 매핑.
- **Session**: DB 와의 대화 단위(트랜잭션 + 객체 추적).
- **멱등성**: 같은 요청을 여러 번 보내도 결과가 같은 성질.
- **303 See Other**: POST 결과는 다른 URL 에서 GET 으로 보라는 응답.
