"""시연 시나리오: docs/03-demo-script.md 의 순서를 따른다."""

import source
from browser import Browser
from recorder import Recorder
from server import DemoServer, demo_server

UVICORN = "uvicorn app.main:app --reload --port 8000"
UVICORN_READY = "Application startup complete.\nUvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)"
NEW_MEMO = {"title": "면접 준비", "content": "PRG 패턴과 303 설명하기", "is_pinned": "true"}
EDITED = {"title": "면접 준비 완료", "content": "PRG 패턴과 303 설명하기\nORM 동작 원리 복습"}


def _prepare(server: DemoServer) -> None:
    """설명 장을 건너뛰고 샘플 3건이 있는 상태로 시작한다."""
    server.start()
    server.seed()


def _run_server(web: Browser, log: str, cap: str, why: str, at: tuple = ()) -> None:
    code = source.text_code("app/main.py")
    web.rec.look(code, source.line_of(code, "    init_db()"))
    web.terminal(UVICORN, f"{log}\n{UVICORN_READY}", cap, why, "서버 로그", at)


def evaluate(rec: Recorder, server: DemoServer) -> None:
    web = Browser(rec, server)
    rec.chapter("run", "1-5 실행", "README 절차로 실행", "가상환경 생성, 패키지 설치, 서버 실행까지 README에 적힌 명령 그대로 진행합니다.")
    readme = source.text_code("README.md")
    for line, cap, why in (
        ("python3 -m venv .venv", "프로젝트 전용 가상환경을 만듭니다.", "다른 프로젝트의 패키지와 버전이 섞이지 않게 분리합니다."),
        ("source .venv/bin/activate", "가상환경을 활성화합니다.", "이후의 python과 pip 명령은 이 가상환경 안에서 실행됩니다."),
        ("pip install -r requirements.txt", "requirements.txt에 적힌 패키지 5개를 설치합니다.", "버전까지 고정해 두어 어느 컴퓨터에서 설치해도 같은 환경이 됩니다."),
    ):
        rec.look(readme, source.line_of(readme, line))
        web.terminal(line, "", cap, why, "명령 실행", (("code", "README의 명령"),))
    _run_server(web, server.start(), "서버가 정상 기동하고 DB 파일이 생깁니다.",
                "시작할 때 init_db()가 memos 테이블을 만듭니다. 로그의 database.db가 저장 파일입니다.",
                (("db", "빈 테이블 생성"),))
    code = source.text_code("scripts/seed.py")
    rec.look(code, source.line_of(code, "service.create_memo(form)"))
    web.terminal("python -m scripts.seed", server.seed(), "시연에 쓸 샘플 메모 3건을 넣습니다.",
                 "웹을 거치지 않고 서비스 계층을 그대로 불러 저장합니다. 레이어를 나눴기 때문에 재사용할 수 있습니다.",
                 at=(("db", "3건 저장"),))

    rec.chapter("read", "1-1 조회", "홈, 목록, 상세 화면", "서버 실행 후 홈 화면이 나오고, 목록 조회와 상세 조회가 정상 동작하는지 확인합니다.")
    web.open("/", "홈 화면이 정상으로 나옵니다.", "앱 설명과 함께 메모 목록, 새 메모 작성으로 가는 링크가 있습니다.", "홈 화면")
    web.click("메모 목록 보기", ".hero .btn-primary", "/memos", "저장된 메모 3건이 목록에 나옵니다.",
              "중요 표시한 메모가 맨 위에 오고 나머지는 최신순입니다.", "목록 화면", ".memo-list")
    web.click("FastAPI 핵심 키워드", ".memo-title", "/memos/3", "3번 메모의 모든 항목이 상세 화면에 나옵니다.",
              "번호, 중요 표시, 작성일시, 수정일시, 내용과 함께 수정, 삭제, 목록 버튼이 있습니다.", "상세 화면", ".card")

    rec.chapter("create", "1-1 등록", "새 메모 등록", "폼에 입력한 내용이 저장되고 상세 화면으로 이동하는지 확인합니다.")
    web.click("새 메모 작성", ".topbar .btn", "/memos/new", "비어 있는 등록 폼이 나옵니다.",
              "이 화면은 GET /memos/new, 저장은 POST /memos 로 주소와 메서드가 나뉘어 있습니다.", "등록 폼", ".form")
    web.submit("/memos", NEW_MEMO, ("제목과 내용을 입력하고 [저장]을 누릅니다.", "폼의 method가 post라서 입력값이 요청 본문에 담겨 전송됩니다."),
               "4번 메모가 등록되고 상세 화면으로 이동했습니다.",
               "요청 기록에 POST 303과 GET 200이 차례로 남았습니다. 지금 브라우저의 마지막 요청은 GET입니다.", "등록 완료", ".flash")

    rec.chapter("prg", "1-2 새로고침", "새로고침해도 중복 등록 없음", "등록 후 리다이렉트가 적용되어, 새로고침해도 중복 요청이 발생하지 않는지 확인합니다.")
    for count, why in enumerate((
        "양식을 다시 제출하겠냐는 경고도 뜨지 않습니다. 다시 보낸 요청이 등록(POST)이 아니라 조회(GET)이기 때문입니다.",
        "요청 기록에는 GET만 늘어납니다. POST /memos는 처음 한 번뿐입니다.",
        "이렇게 POST 뒤에 리다이렉트로 GET 화면을 보여 주는 방식을 PRG(Post-Redirect-Get)라고 합니다."), 1):
        web.refresh(count, "메모는 {before}건에서 {after}건으로 그대로입니다.", why)

    rec.chapter("update", "1-1 수정", "메모 수정", "수정한 내용이 저장되고, 수정 후에도 리다이렉트가 적용되는지 확인합니다.")
    web.click("수정", ".actions .btn-primary", "/memos/4/edit", "기존 값이 채워진 수정 폼이 나옵니다.",
              "등록 폼과 같은 템플릿을 쓰고, 저장된 값을 넣어 보여 줍니다.", "수정 폼", ".form")
    web.submit("/memos/4/edit", EDITED, ("제목과 내용을 고치고 중요 표시를 해제한 뒤 [저장]을 누릅니다.", "체크를 해제한 칸은 전송되지 않습니다. 서버는 기본값 False로 처리합니다."),
               "수정한 내용이 상세 화면에 나옵니다.", "작성일시는 그대로이고 수정일시만 바뀌었습니다. 수정도 303으로 이동하므로 새로고침해도 안전합니다.",
               "수정 완료", ".card")

    rec.chapter("delete", "1-1 삭제", "메모 삭제", "확인창을 거쳐 메모가 삭제되고 목록으로 이동하는지 확인합니다.")
    web.delete(4, "목록으로 이동했고 4번 메모가 없습니다.", "삭제도 POST 후 303으로 이동합니다. 새로고침해도 삭제 요청이 다시 가지 않습니다.")

    rec.chapter("missing", "1-4 없는 데이터", "없는 메모를 조회하면", "존재하지 않는 데이터를 조회할 때 적절한 안내 화면이 표시되는지 확인합니다.")
    web.open("/memos/4", "방금 삭제한 4번 메모는 안내 화면으로 처리됩니다.", "상태 코드는 404이고, 목록으로 돌아가는 버튼이 있습니다. 서버 오류(500)가 아닙니다.", "404 안내", ".card")
    web.open("/memos/999", "처음부터 없던 번호도 같은 안내 화면이 나옵니다.", "삭제된 메모와 없던 메모를 같은 방식으로 처리합니다.", "404 안내", ".card")

    rec.chapter("db", "1-3 DB 확인", "DB 파일에서 직접 확인", "SQLite DB 파일이 생성되어 있고, 스크립트로 저장된 데이터를 직접 확인합니다. 서버를 다시 켜도 남아 있는지도 봅니다.")
    script = source.text_code("scripts/inspect_db.py")
    rec.look(script, source.line_of(script, "FROM memos ORDER BY id"))
    web.terminal("python scripts/inspect_db.py", server.inspect(), "ORM 없이 sqlite3로 DB 파일을 직접 읽습니다.",
                 "앱과 상관없는 별도 스크립트가 같은 데이터를 읽었습니다. 화면에만 있는 값이 아니라 파일에 저장된 값입니다.",
                 at=(("db", "화면과 같은 3건"),))
    _run_server(web, server.restart(), "서버를 끄고(Ctrl+C) 다시 실행합니다.", "테이블이 이미 있으면 다시 만들지 않으므로 기존 데이터가 지워지지 않습니다.",
                (("db", "그대로 3건"),))
    web.open("/memos", "다시 켠 뒤에도 메모 3건이 그대로 나옵니다.", "메모리가 아니라 SQLite 파일에 저장했기 때문입니다.", "데이터 유지", ".memo-list")


def explain(rec: Recorder, server: DemoServer) -> None:
    web = Browser(rec, server)
    _prepare(server)
    rec.chapter("get", "3-1 조회 흐름", "요청이 화면이 되기까지", "브라우저 요청이 라우터, 서비스, 저장소, 템플릿을 차례로 지나는 과정을 봅니다.", True)
    web.open("/memos/3", "완성된 HTML이 브라우저에 표시됩니다.", "라우터, 서비스, 저장소, 템플릿이 한 가지 일씩 맡았습니다. 응답이 끝나면 get_db()가 세션을 닫습니다.", "상세 화면", ".card")

    rec.chapter("post", "4-1 폼 처리", "폼 입력값이 저장되기까지", "폼 입력값이 Form() 매개변수와 Pydantic 모델을 거쳐 INSERT가 되는 과정을 봅니다.", True)
    web.click("새 메모 작성", ".topbar .btn", "/memos/new", "input의 name이 서버 매개변수의 이름과 짝이 됩니다.",
              "title, content, is_pinned라는 name으로 전송되고, 서버는 같은 이름의 Form() 매개변수로 받습니다.", "등록 폼", ".form")
    web.submit("/memos", NEW_MEMO, ("제목과 내용을 입력하고 [저장]을 누릅니다.", "입력값이 어디를 거쳐 테이블의 한 행이 되는지 따라가 봅니다."),
               "303을 받은 브라우저가 상세 화면을 다시 요청해 표시했습니다.", "한 번 저장에 요청이 두 번 갔습니다. 저장하는 POST와 보여 주는 GET입니다.", "등록 완료", ".flash")

    rec.chapter("resend", "3-3 PRG", "GET과 POST를 다시 보내면", "같은 요청을 한 번 더 보냈을 때 GET과 POST가 어떻게 다른지 비교합니다.")
    web.refresh(1, "GET을 다시 보내면 메모는 {after}건 그대로입니다.", "GET은 몇 번을 보내도 결과가 같습니다. PRG는 새로고침이 항상 이 경우가 되도록 만듭니다.")
    web.resend("/memos", NEW_MEMO, ("이번에는 같은 POST를 일부러 한 번 더 보냅니다.", "PRG 없이 POST 응답으로 바로 화면을 줬다면, F5를 누를 때 일어났을 일입니다."),
               "같은 내용의 메모가 5번으로 하나 더 생겼습니다.", "POST는 보낼 때마다 데이터를 바꿉니다. 그래서 새로고침이 POST를 다시 보내지 않도록 303으로 GET 화면에 보냅니다.", "중복 등록")

    rec.chapter("orm", "3-4 ORM", "객체를 바꾸면 SQL이 되는 과정", "Session이 수정과 삭제를 어떤 SQL로 바꾸는지 봅니다. add와 INSERT는 4-1에서 봤습니다.", True)
    web.click("수정", ".actions .btn-primary", "/memos/5/edit", "저장된 값이 채워진 수정 폼이 나옵니다.", "조회한 메모를 폼의 초깃값으로 넣었습니다.", "수정 폼", ".form")
    web.submit("/memos/5/edit", EDITED, ("제목과 내용을 고치고 [저장]을 누릅니다.", "파이썬 객체의 속성을 바꾸는 코드가 UPDATE 문이 되는 과정을 봅니다."),
               "수정한 내용이 상세 화면에 나옵니다.", "저장소 코드에는 UPDATE 문이 없습니다. 세션이 바뀐 속성을 찾아 SQL을 만들었습니다.", "수정 완료", ".card")
    web.delete(5, "5번 메모가 삭제되고 목록으로 이동했습니다.", "조회, 등록, 수정, 삭제가 모두 같은 레이어 순서로 처리됐습니다.")

    rec.chapter("error", "예외 흐름", "없는 메모가 404 화면이 되기까지", "서비스가 낸 예외를 main.py의 처리기가 안내 화면으로 바꾸는 과정을 봅니다.", True)
    web.open("/memos/5", "404 안내 화면이 나옵니다.", "라우터에는 404를 처리하는 코드가 없습니다. 예외 처리기 하나가 모든 경로를 맡습니다.", "404 안내", ".card")


def bonus(rec: Recorder, server: DemoServer) -> None:
    web = Browser(rec, server)
    _prepare(server)
    rec.chapter("valid", "입력 검증", "제목을 비우고 저장하면", "잘못된 입력은 저장하지 않고, 입력한 내용을 유지한 채 오류를 알려 줍니다.")
    web.open("/memos/new", "비어 있는 등록 폼이 나옵니다.", "제목에는 필수 입력을 뜻하는 별표가 있습니다.", "등록 폼", ".form")
    web.submit("/memos", {"title": "   ", "content": "제목 없이 저장해 보기"}, ("제목에는 공백만, 내용에는 글자를 넣고 저장합니다.", "공백만 있는 제목도 빈 제목으로 걸러지는지 확인합니다."),
               "오류 문구가 나오고 입력한 내용은 남아 있습니다.", "저장되지 않았으므로 리다이렉트하지 않고 422 상태 코드와 함께 폼을 다시 보여 줍니다.", "검증 오류", ".field-error")
    web.submit("/memos", {"title": "제목을 채운 메모", "content": "제목 없이 저장해 보기"}, ("제목을 채워 다시 저장합니다.", "내용은 다시 입력할 필요가 없습니다."),
               "이번에는 정상으로 등록됩니다.", "검증을 통과해 303으로 상세 화면에 이동했습니다.", "등록 완료", ".flash")

    rec.chapter("search", "검색", "제목과 내용에서 검색", "검색어가 쿼리 파라미터로 전달되어 LIKE 조건이 되는 과정을 봅니다.")
    web.click("목록으로", ".actions .btn-ghost", "/memos", "전체 메모 4건이 나옵니다.", "검색어가 없으면 WHERE 조건 없이 전부 읽습니다.", "전체 목록", ".memo-list")
    web.search("FastAPI", "FastAPI가 들어간 메모 1건만 나옵니다.", "제목이나 내용에 검색어가 있으면 찾습니다. 주소창의 ?q=FastAPI를 그대로 공유할 수 있습니다.", "검색 결과")
    web.search("없는단어", "결과가 없으면 안내 문구가 나옵니다.", "오류가 아니라 0건인 정상 결과이므로 상태 코드는 200입니다.", "0건 안내")


PROGRAMS = (("eval", "평가 시연", evaluate), ("explain", "동작 원리", explain), ("bonus", "보너스", bonus))


def build() -> dict:
    """재생기에 넣을 전체 기록. 프로그램마다 새 DB에서 시작한다."""
    rec = Recorder()
    programs = []
    for pid, name, play in PROGRAMS:
        with demo_server(rec.on) as server:
            rec.begin(server)
            play(rec, server)
        programs.append({"id": pid, "name": name, "chapters": rec.chapters})
    return {"programs": programs, "pages": rec.pages, "codes": rec.codes}
