# 나의 메모 앱 — FastAPI + SQLAlchemy 게시판형 CRUD (B6-2)

메모를 **등록 · 목록 · 상세 · 수정 · 삭제**하는 SSR 웹 서비스입니다.
`라우터 → 서비스 → 저장소 → 템플릿` 레이어 분리, **PRG(303 Redirect)**, **SQLite + SQLAlchemy ORM** 을 적용했습니다.

| 항목 | 내용 |
|---|---|
| 도메인 | 메모(Memo) — 제목, 내용, 중요 표시, 작성일시, 수정일시 |
| 스택 | Python 3.10+, FastAPI, Uvicorn, SQLAlchemy 2.x, Jinja2, python-multipart (이 5개만 사용) |
| 보너스 | 제목/내용 검색(`?q=`), 제목 필수·100자 검증, 상세 화면의 수정/삭제(확인창) UX |

## 1. 실행 방법

```bash
# 1) 가상환경 생성 및 활성화
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 2) 패키지 설치
pip install -r requirements.txt

# 3) 서버 실행 → http://localhost:8000
uvicorn app.main:app --reload --port 8000
```

정상 기동 로그:

```text
INFO:     Database ready: sqlite:////.../codyssey-b6-2/database.db
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
```

서버가 처음 뜰 때 프로젝트 루트에 `database.db` 가 생성됩니다.

### 선택: 샘플 데이터 · DB 확인 · 테스트

```bash
python -m scripts.seed              # 샘플 메모 3건 등록
python scripts/inspect_db.py        # database.db 를 sqlite3(순수 SQL)로 직접 조회
./scripts/prg_check.sh              # curl 로 303 리다이렉트 / 404 흐름 확인 (서버 실행 중일 때)
python -m unittest discover -s tests -t . -v   # 테스트 28개
```

DB Browser for SQLite 로 `database.db` 를 열어 `memos` 테이블을 봐도 됩니다.

### 시연 재생기

온라인: <https://newids.github.io/codyssey-b6-2/> (`main` 에 푸시하면 테스트 통과 후 GitHub Actions 가 자동 배포)

`demo/player/index.html` 을 브라우저로 열면 평가 시연 과정을 한 단계씩 재생합니다. 서버를 켜지 않아도 됩니다.
왼쪽에는 브라우저 화면이나 터미널, 오른쪽에는 그 순간의 요청 기록, `memos` 테이블, 실행 중인 코드, SQL 이 나옵니다.

| 탭 | 내용 | 1배속 재생 시간 |
|---|---|---|
| 평가 시연 | 평가 항목 1: 실행, 조회, 등록, 새로고침(PRG), 수정, 삭제, 없는 데이터, DB 확인 | 약 9분 |
| 동작 원리 | 평가 항목 3·4 일부: 레이어 흐름, 폼 처리, GET/POST 비교, ORM 과 SQL, 404 예외 흐름 | 약 11분 |
| 보너스 | 입력 검증, 검색 | 약 3분 |

| 조작 | 동작 |
|---|---|
| Space | 재생 / 일시 정지 |
| ← → | 이전 / 다음 단계 |
| Enter | 다음 동작 (`동작마다 멈춤` 을 켜면 동작 하나가 끝날 때마다 멈춤) |
| 아래쪽 장 이름 | 해당 평가 항목으로 바로 이동 |

화면, 응답 코드, SQL, 테이블 내용은 실제 앱을 임시 DB 에서 실행해 기록한 값입니다(`database.db` 는 건드리지 않음).
단, venv·pip 명령은 README 의 명령을 보여 주기만 하고 실행하지 않으며, uvicorn 의 기동 로그 두 줄은 정해진 문구입니다.
앱 코드, 시나리오, `template.html` 을 고쳤다면 다시 만듭니다.

```bash
python demo/player/build_motion.py
```

### 가이드 모션 그래픽

[과제 수행 가이드](docs/01-guide.md)의 0~7단계를 약 2분 15초짜리 애니메이션으로 보여 줍니다. 단계가 끝날 때마다 그 결과가 블록으로 쌓이고, 마지막에 완성된 앱 화면이 나옵니다.

- 영상: <https://newids.github.io/codyssey-b6-2/video/walkthrough.mp4> (1920×1080, 30fps, 한국어 나레이션·배경 음악·효과음)
- 영상 플레이어: <https://newids.github.io/codyssey-b6-2/video/index.html>
- 내 컴퓨터에서 플레이어 열기: `demo/video/index.html` 을 브라우저로 열기 (Space 재생/일시 정지, ← → 이전/다음 단계, M 소리 켜기/끄기)
  브라우저가 자동 재생 소리를 막으면 `소리 켜기` 를 누릅니다.

앱 화면, 응답 코드, 테이블 구조, 테스트 결과는 가이드의 명령을 임시 폴더에서 실행해 얻은 값입니다. 앱을 고쳐도 자동으로 바뀌지 않습니다.
5단계의 비행 장면은 목록 화면을 같은 내용과 배치로 다시 그린 것입니다.
배경 음악과 효과음은 `demo/video/sound/` 의 코드로 합성했고, 나레이션은 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3)(OpenRAIL) 모델이 만든 AI 음성입니다.
움직임은 [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft)(Apache-2.0)의 샷 설명 8종을 참고해 GSAP으로 새로 작성했습니다.

mp4 는 저장소에 넣지 않습니다. `main` 에 푸시하면 GitHub Actions 가 녹화해 배포하고, `demo/video/` 가 그대로면 이전 녹화본을 다시 씁니다.
로컬에서 만들려면 다음을 실행합니다(Node.js, ffmpeg, playwright-core 필요).

```bash
PLAYWRIGHT=/경로/playwright-core node demo/video/render.cjs
```

장면의 시각이나 나레이션(`demo/video/sound/narration.json`)을 바꿨다면 소리도 다시 만들어 함께 커밋합니다(uv, ffmpeg 필요, 처음 한 번 음성 모델 약 400MB 를 내려받음).
장면과 소리의 시각이 다르면 녹화가 오류로 멈춥니다.

```bash
PLAYWRIGHT=/경로/playwright-core node demo/video/render.cjs --cues
uv run --no-project --python 3.12 --with-requirements demo/video/sound/requirements.txt python demo/video/sound/build_sound.py
```

## 2. URL 구성

| Method | URL | 동작 | 응답 |
|---|---|---|---|
| GET | `/` | 홈(앱 설명 + 링크) | 200 HTML |
| GET | `/memos?q=검색어` | 목록 (+검색) | 200 HTML |
| GET | `/memos/new` | 등록 폼 | 200 HTML |
| POST | `/memos` | 등록 | **303** → `/memos/{id}` (검증 실패 시 422 + 폼) |
| GET | `/memos/{id}` | 상세 | 200 HTML / 없으면 404 안내 화면 |
| GET | `/memos/{id}/edit` | 수정 폼 | 200 HTML |
| POST | `/memos/{id}/edit` | 수정 | **303** → `/memos/{id}` |
| POST | `/memos/{id}/delete` | 삭제 | **303** → `/memos` |

## 3. 프로젝트 구조

```text
app/
├── main.py                 # 앱 생성, 라우터 등록, 404 예외 → 안내 화면
├── database.py             # engine, SessionLocal, Base, get_db(Depends용)
├── dependencies.py         # Session → Repository → Service 조립
├── templating.py           # Jinja2Templates
├── routers/                # 요청/응답, 화면 전환 (HTTP 담당)
│   ├── home.py
│   └── memos.py
├── services/memo_service.py        # 비즈니스 로직 (존재 확인, DTO 변환)
├── repositories/memo_repository.py # DB 접근 (select/add/commit/delete)
├── models/memo.py          # SQLAlchemy ORM 모델 (memos 테이블)
├── schemas/memo.py         # Pydantic: MemoForm(입력 검증), MemoRead(출력 DTO)
├── templates/              # base, home, not_found, memos/{list,detail,form}.html
└── static/style.css
scripts/   # seed.py, inspect_db.py, prg_check.sh
demo/player/ # 시연 재생기 (index.html, 기록기, 시나리오, 템플릿)
demo/video/  # 가이드 모션 그래픽 (웹 버전, 렌더러)
tests/     # 서비스 단위 테스트 + HTTP 흐름 테스트 + 재생기 테스트 (외부 라이브러리 없이)
docs/      # 가이드 · 학습 노트 · 시연 대본 · 평가 답변 · 스크린샷
```

## 4. 스크린샷

| 홈 | 목록 | 상세 |
|---|---|---|
| ![home](docs/screenshots/01-home.png) | ![list](docs/screenshots/02-list.png) | ![detail](docs/screenshots/03-detail.png) |

| 검증 오류 | 검색 | 없는 데이터 |
|---|---|---|
| ![validation](docs/screenshots/04-validation.png) | ![search](docs/screenshots/06-search.png) | ![404](docs/screenshots/07-not-found.png) |

## 5. 문서

- [과제 원문](B6-2.md) · [평가 항목](B6-2%20평가항목.md)
- [01 과제 수행 가이드](docs/01-guide.md)
- [02 학습 노트](docs/02-study-notes.md)
- [03 시연 대본](docs/03-demo-script.md)
- [04 평가 항목 답변](docs/04-evaluation-answers.md)
