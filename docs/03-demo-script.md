# 03. 시연 대본 (약 7분)

> 서버 없이 같은 과정을 보여 주려면 `demo/player/index.html` 을 브라우저로 엽니다. 아래 1~13번을 한 단계씩 재생합니다. 단, 4번(검증)과 9번(검색)은 `보너스` 탭에 있습니다.

## 사전 준비 (시연 전)

```bash
cd codyssey-b6-2
source .venv/bin/activate
rm -f database.db                      # 깨끗한 상태에서 시작 (선택)
uvicorn app.main:app --reload --port 8000   # 터미널 A
python -m scripts.seed                 # 터미널 B: 샘플 3건
```

브라우저 탭: `http://localhost:8000` / 에디터: `app/routers/memos.py`, `app/repositories/memo_repository.py` 열어두기.

## 진행

| # | 할 일 | 보여줄 것 / 말할 것 |
|---|---|---|
| 1 | 터미널 A 로그 | `Database ready: sqlite:///.../database.db`, `Uvicorn running on http://127.0.0.1:8000` → "정상 기동, DB 파일 생성" |
| 2 | `/` 홈 | 앱 설명 2줄, 링크 2개(목록/새 메모) |
| 3 | 목록 | 중요 메모가 맨 위, 최신순. "SELECT ... ORDER BY is_pinned DESC, id DESC" |
| 4 | 새 메모 → 제목 비우고 저장 | "제목은 필수 입력값입니다." + 내용이 그대로 남음 → **저장 안 됨** (보너스: 검증) |
| 5 | 제목 입력 후 저장 | 주소창이 `/memos/4?msg=created` 로 바뀜. 개발자도구 Network: `POST /memos 303` → `GET /memos/4 200` |
| 6 | **F5 연타** | "양식 다시 제출" 경고 없음. 목록 가보면 1건만 늘었음 → **PRG** |
| 7 | 상세 화면 | 전체 필드(번호/중요/작성일시/수정일시/내용) + 수정/삭제/목록 버튼 |
| 8 | 수정 → 제목 변경 저장 | `POST /memos/4/edit 303` → 상세, 수정일시 변경 |
| 9 | 검색 `FastAPI` | `GET /memos?q=FastAPI` → 쿼리 파라미터 + `LIKE` (보너스: 검색) |
| 10 | 삭제 → 확인창 → 확인 | `303 → /memos?msg=deleted`, "메모가 삭제되었습니다." |
| 11 | 주소창 `/memos/4` | 404 "해당 데이터를 찾을 수 없습니다" + 목록으로 버튼 |
| 12 | 터미널 B `python scripts/inspect_db.py` | ORM 없이 sqlite3 로 직접 조회 → 화면과 같은 데이터 = **DB 에 저장됨** (또는 DB Browser for SQLite) |
| 13 | 서버 Ctrl+C → 재실행 → 목록 | 데이터 유지 → 메모리 저장이 아님 |
| 14 | (선택) `./scripts/prg_check.sh` | curl 로 303 + Location, GET 재요청 시 개수 불변, 404 |
| 15 | (선택) `python -m unittest discover -s tests -t . -v` | 28 tests OK |

## 코드 설명 (질문 대비, 1~2분)

1. `routers/memos.py` `create_memo` — `Form()` 으로 받고 → `MemoForm` 검증 → `service.create_memo` → `RedirectResponse(303)`
2. `dependencies.py` — `get_db → MemoRepository → MemoService`
3. `services/memo_service.py` — 없으면 `MemoNotFoundError`, ORM → `MemoRead`
4. `repositories/memo_repository.py` — `add / commit / refresh` 와 주석에 적힌 SQL
5. `main.py` — `MemoNotFoundError` → `not_found.html` 404

## 문제 생겼을 때

| 증상 | 조치 |
|---|---|
| `Address already in use` | `lsof -i :8000` → 종료하거나 `--port 8001` |
| `ModuleNotFoundError: app` | 프로젝트 루트에서 실행했는지, venv 활성화했는지 확인 |
| 폼 전송 시 `python-multipart` 오류 | `pip install -r requirements.txt` 재실행 |
| 데이터 초기화 | 서버 끄고 `rm database.db` 후 재실행 |
