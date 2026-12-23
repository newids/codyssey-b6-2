"""서버에서 일어난 일을 화면 단계(step)로 바꿔 장(chapter) → 동작(cmd) → 단계 순서로 쌓는다."""

import re
from urllib.parse import unquote_plus, urlencode

import source

NET_LIMIT = 5   # 요청 기록에 남기는 최근 요청 수
TERM_LIMIT = 4  # 터미널에 남기는 최근 명령 수

# 자세히 보지 않는 장에서 보여 줄 단계
BRIEF = {"act", "request", "read", "commit", "redirect", "invalid", "missing", "page", "term"}

SERVICE_WHY = {
    "list_memos": "서비스는 검색어의 앞뒤 공백을 정리하고, 받은 결과를 화면용 MemoRead로 바꿉니다. HTTP도 SQL도 모릅니다.",
    "get_memo": "메모가 없으면 MemoNotFoundError를 냅니다. 무엇이 오류인지 정하는 일은 서비스의 몫입니다.",
    "create_memo": "검증을 통과한 MemoForm을 받아 저장소에 저장을 맡깁니다. HTTP를 모르므로 seed.py에서도 그대로 씁니다.",
    "update_memo": "먼저 메모가 있는지 확인하고, 있을 때만 저장소에 수정을 맡깁니다.",
    "delete_memo": "지운 행이 없으면 없는 메모로 보고 MemoNotFoundError를 냅니다.",
}
REPOSITORY_STEPS = {
    "find_all": ("order_by", "저장소가 목록을 가져올 SELECT 문을 만듭니다.",
                 "중요 메모가 먼저, 그다음 최신순이 되도록 정렬 조건을 붙입니다. DB 접근은 이 파일에만 있습니다."),
    "find_by_id": ("db.get", "저장소가 기본키로 메모 한 건을 찾습니다.",
                   "Session.get은 SELECT … WHERE id = ? 에 해당합니다. 같은 세션에서 이미 읽은 메모면 SQL을 생략합니다."),
    "create": ("db.add", "add()로 새 Memo 객체를 세션에 등록합니다.",
               "아직 SQL은 실행되지 않습니다. 저장할 객체라고 표시만 해 둔 상태라서 테이블도 그대로입니다."),
    "update": ("memo.title", "찾은 Memo 객체의 속성을 새 값으로 바꿉니다.",
               "세션이 어떤 속성이 바뀌었는지 추적합니다. UPDATE 문을 직접 쓰지 않아도 되는 이유입니다."),
    "delete": ("delete(Memo)", "저장소가 id로 지우는 DELETE 문을 만듭니다.",
               "execute()로 실행하고, 지워진 행 수로 메모가 있었는지 판단합니다."),
}
REDIRECT_WHY = "303은 이 주소를 GET으로 다시 요청하라는 뜻입니다. RedirectResponse의 기본값 307은 POST를 유지하므로 쓰지 않습니다."


def shorten(sql: str) -> str:
    """SELECT의 긴 컬럼 목록을 줄이고, 테이블이 하나뿐이라 필요 없는 memos. 접두어를 뺀다."""
    return re.sub(r"^SELECT .+? FROM ", "SELECT … FROM ", sql).replace("memos.", "")


class Recorder:
    def __init__(self) -> None:
        self.pages: list[str] = []
        self.codes: list[dict] = []
        self.chapters: list[dict] = []
        self.server = None

    # ---- 장과 동작 ----
    def begin(self, server) -> None:
        """새 서버로 프로그램을 시작한다."""
        self.chapters = []
        self.server = server
        self.net, self.term, self.sql = [], [], []
        self.page, self.url, self.code, self.fill = None, "", None, None
        self.group, self.method, self.reads = 0, "GET", []

    def chapter(self, cid: str, label: str, title: str, desc: str, detail: bool = False) -> None:
        self.detail = detail
        self.chapters.append({"id": cid, "label": label, "title": title, "desc": desc, "cmds": []})

    def action(self, line: str) -> None:
        self.group += 1
        self.sql = []
        self.chapters[-1]["cmds"].append({"line": line, "steps": []})

    # ---- 저장 공간 공유 ----
    @staticmethod
    def _intern(pool: list, item) -> int:
        if item not in pool:
            pool.append(item)
        return pool.index(item)

    def look(self, code: dict, first: int, last: int | None = None) -> None:
        self.code = {"i": self._intern(self.codes, code), "a": first, "b": last or first}

    def show_page(self, html: str, url: str) -> None:
        body = re.search(r"<body>(.*)</body>", html, re.S).group(1)
        self.page, self.url, self.fill = self._intern(self.pages, body), url, None

    # ---- 단계 ----
    def step(self, op: str, cap: str, why: str, at: list, src: str, *, name: str, **extra) -> dict | None:
        """cap: 지금 일어나는 일, why: 쉬운 설명, at: 주목할 곳 [(영역, 이름표), ...]."""
        if not self.detail and op not in BRIEF:
            return None
        item = {"op": op, "name": name, "g": self.group, "cap": cap, "why": why, "src": src,
                "at": [list(spot) for spot in at], **extra,
                "s": {"net": [dict(n) for n in self.net[-NET_LIMIT:]], "sql": [list(q) for q in self.sql],
                      "rows": self.server.rows(), "code": self.code, "page": self.page, "fill": self.fill, "url": self.url,
                      "term": [list(t) for t in self.term[-TERM_LIMIT:]]}}
        self.chapters[-1]["cmds"][-1]["steps"].append(item)
        return item

    def on(self, kind: str, **data) -> None:
        getattr(self, f"_on_{kind}")(**data)

    def _on_request(self, method, url, form) -> None:
        if method == "GET" and self.method == "POST":
            self.group += 1  # 리다이렉트를 따라간 GET은 새 처리 과정으로 보여 준다
        self.method, self.sql, self.reads, self.code = method, [], [], None
        self.routed = False
        self.before = self.server.rows()
        body = unquote_plus(urlencode(form or {}))
        self.net.append({"n": len(self.net), "m": method, "u": url, "b": body})
        if method == "POST":
            cap = "브라우저가 폼 내용을 POST로 보냅니다." if body else "브라우저가 삭제 요청을 POST로 보냅니다."
            why = ("입력값은 주소가 아니라 본문에 이름=값 형태로 담깁니다. POST는 데이터를 바꾸는 요청입니다." if body
                   else "데이터를 지우는 일이므로 링크(GET)가 아니라 폼 버튼(POST)으로 보냅니다.")
        else:
            cap = f"브라우저가 GET 요청을 보냅니다: {url}"
            why = ("검색어는 주소 뒤의 q=값으로 전달됩니다. 그래서 검색 결과를 북마크하거나 공유할 수 있습니다." if "?q=" in url
                   else "GET은 조회만 하는 요청입니다. 몇 번을 다시 보내도 데이터가 바뀌지 않습니다.")
        self.step("request", cap, why, [("net", f"{method} 요청")], "Browser → Uvicorn", name="요청")

    def _route(self, line: int, needs_form: bool) -> None:
        """라우터 함수 단계. 요청마다 한 번만 보여 준다."""
        if self.routed:
            return
        self.routed = True
        code = self._router_at(line)
        self.look(code, line)
        name = re.search(r"def (\w+)", "\n".join(code["lines"])).group(1)
        why = ("Form()으로 선언한 매개변수에 이름이 같은 입력값이 들어옵니다. 체크하지 않은 칸은 값이 오지 않아 기본값이 됩니다."
               if needs_form else "Depends가 세션, 저장소, 서비스를 차례로 만들어 넣어 줍니다. 라우터는 서비스를 부르기만 합니다.")
        self.step("router", f"라우터 함수 {name}()가 요청을 받습니다.", why,
                  [("code", f"{line}번 줄 실행")], f"routers/memos.py {name}()", name="라우터")

    @staticmethod
    def _router_at(line: int) -> dict:
        from app.routers import memos
        for route in memos.router.routes:
            code = source.snippet(route.endpoint)
            if code["start"] <= line < code["start"] + len(code["lines"]):
                return code
        raise LookupError(f"routers/memos.py {line}번 줄을 포함한 라우터가 없습니다")

    def _on_form(self, values, ok, line) -> None:
        self._route(line, True)
        code = source.form_code()
        first = source.line_of(code, "def title_required")
        self.look(code, first, first + 3)
        if ok:
            self.step("schema", "MemoForm이 입력값을 검사합니다.",
                      "앞뒤 공백을 지우고, 제목이 있는지와 100자 이하인지 확인합니다. 통과한 값만 서비스로 넘어갑니다.",
                      [("code", "검증 통과")], "schemas/memo.py MemoForm", name="검증")
        else:
            self.step("invalid", "제목이 비어 있어 검증에 실패합니다.",
                      "ValidationError가 나서 서비스와 DB까지 가지 않습니다. 저장된 데이터는 그대로입니다.",
                      [("code", "검증 실패"), ("db", "변화 없음")], "schemas/memo.py MemoForm", name="검증 실패")

    def _on_service(self, name, line) -> None:
        self._route(line, False)
        self.pending = name

    def _enter_service(self, line: int) -> None:
        """서비스 단계는 저장소를 부르는 줄을 알게 된 때에 보여 준다."""
        name = self.pending
        self.look(source.service_code(name), line)
        self.step("service", f"서비스의 {name}()가 실행됩니다.", SERVICE_WHY[name],
                  [("code", f"{line}번 줄에서 저장소 호출")], f"services/memo_service.py {name}()", name="서비스")

    def _on_repo(self, name, line) -> None:
        self._enter_service(line)
        mark, cap, why = REPOSITORY_STEPS[name]
        code = source.repository_code(name)
        first = source.line_of(code, mark)
        self.look(code, first, first + 2 if name == "update" else first)
        self.repo = name
        self.step("repo", cap, why, [("code", "저장소 코드")], f"repositories/memo_repository.py {name}()", name="저장소")

    def _on_sql(self, text, params, line) -> None:
        verb = text.split()[0]
        self.sql.append([shorten(text), ", ".join(self._param(p) for p in params)])
        self.look(source.repository_code(self.repo), line)
        src = f"repositories/memo_repository.py:{line}"
        if verb == "SELECT" and self.repo in ("create", "update"):
            self.step("refresh", "refresh()로 저장된 행을 다시 읽습니다.",
                      "DB에 실제로 저장된 값과 파이썬 객체의 값을 맞추는 단계입니다. SELECT … WHERE id = ? 가 한 번 더 실행됩니다.",
                      [("sql", "SELECT"), ("db", "저장된 행")], src, name="다시 읽기", rows=self._ids(params))
        elif verb == "SELECT":
            by_id = self.repo == "find_by_id"
            cap = f"id가 {params[0]}인 행을 SELECT로 찾습니다." if by_id else "SELECT가 실행되어 메모 목록을 읽습니다."
            why = ("? 자리에 값이 따로 전달됩니다. 문자열을 이어 붙이지 않으므로 SQL 인젝션을 막습니다." if by_id or params
                   else "읽기만 했으므로 COMMIT도 없고 테이블도 그대로입니다. 색칠한 행이 읽은 행입니다.")
            step = self.step("read", cap, why, [("sql", "실행된 SQL"), ("db", "읽는 행")], src, name="SELECT",
                             rows=self._ids(params) if by_id else [])
            self.reads = [] if by_id or step is None else [step]
        else:
            caps = {"INSERT": "commit()이 먼저 INSERT를 실행합니다.", "UPDATE": "commit()이 바뀐 속성을 UPDATE로 보냅니다.",
                    "DELETE": "DELETE가 실행됩니다."}
            self.step("write", caps[verb], "아직 COMMIT 전이라 다른 연결에서는 보이지 않습니다. 오류가 나면 ROLLBACK으로 되돌릴 수 있습니다.",
                      [("sql", verb), ("db", "아직 그대로")], src, name=verb,
                      rows=[] if verb == "INSERT" else self._ids(params[-1:]), danger=verb == "DELETE")

    @staticmethod
    def _param(value) -> str:
        return repr(value).replace(".000000", "")

    def _ids(self, params: list) -> list[int]:
        return [row[0] for row in self.server.rows() if row[0] in params]

    def _on_found(self, ids) -> None:
        for step in self.reads:
            step["rows"] = ids
        self.reads = []

    def _on_commit(self, line) -> None:
        self.sql.append(["COMMIT", ""])
        self.look(source.repository_code(self.repo), line)
        texts = {
            "create": ("COMMIT으로 새 메모가 테이블에 저장됩니다.", "INSERT와 COMMIT이 끝나 database.db 파일에 남았습니다. 서버를 꺼도 사라지지 않습니다.", "새 행"),
            "update": ("COMMIT으로 수정한 내용이 확정됩니다.", "UPDATE로 바뀐 컬럼과 함께 updated_at도 자동으로 새 시각이 됩니다. onupdate로 설정했기 때문입니다.", "바뀐 행"),
            "delete": ("COMMIT으로 행이 테이블에서 사라집니다.", "DELETE가 확정되어 되돌릴 수 없습니다. 그래서 화면에서 확인창을 먼저 띄웁니다.", "행 삭제"),
        }
        cap, why, tag = texts[self.repo]
        changed = [row[0] for row in self.server.rows() if row not in self.before]
        self.step("commit", cap, why, [("db", tag), ("sql", "COMMIT")],
                  f"repositories/memo_repository.py:{line}", name="COMMIT", rows=changed)

    def _on_missing(self, name, memo_id, line) -> None:
        self.look(source.service_code(name), line)
        self.step("missing", f"{memo_id}번 메모가 없어 MemoNotFoundError를 냅니다.",
                  "서비스는 없다는 사실만 알립니다. 어떤 화면을 보여 줄지는 main.py의 예외 처리기가 정합니다.",
                  [("code", "예외 발생"), ("db", f"{memo_id}번 없음")], f"services/memo_service.py:{line}", name="없음")

    def _on_response(self, status, location, template, endpoint) -> None:
        self.net[-1] = {**self.net[-1], "s": status, "l": location or ""}
        if location:
            code = source.snippet(endpoint)
            self.look(code, source.line_of(code, "_redirect("))
            self.step("redirect", f"화면 대신 303 응답으로 {location.split('?')[0]} 주소를 알려 줍니다.", REDIRECT_WHY,
                      [("net", "303 See Other"), ("code", "리다이렉트")], "routers/memos.py _redirect()", name="303 응답")
            return
        if not self.routed and endpoint.__module__.startswith("app.routers"):
            code = source.snippet(endpoint)
            self.look(code, source.line_of(code, "return "))
            self.step("router", f"라우터 함수 {endpoint.__name__}()가 요청을 받습니다.",
                      "DB가 필요 없는 화면이라 서비스를 부르지 않고 바로 템플릿을 그립니다.",
                      [("code", "라우터 코드")], f"{endpoint.__module__}.{endpoint.__name__}()", name="라우터")
        if status == 404:
            code = source.handler_code()
            self.look(code, source.line_of(code, "return _not_found_page("))
            self.step("handler", "main.py의 예외 처리기가 404 안내 화면을 고릅니다.",
                      "예외 처리를 한곳에 모아 두어 상세, 수정, 삭제 어디서 나도 같은 화면이 나옵니다.",
                      [("code", "예외 처리기")], "main.py memo_not_found_handler()", name="예외 처리")
        code = source.template_code(template)
        self.look(code, source.line_of(code, source.TEMPLATE_MARKS[template]))
        self.step("template", f"{template} 템플릿에 값을 넣어 HTML을 만듭니다.",
                  "서버에서 완성한 HTML을 보내는 SSR 방식입니다. 템플릿은 DB를 모르고 받은 값만 출력합니다.",
                  [("code", "Jinja2 템플릿"), ("net", f"{status} 응답")], f"templates/{template}", name="템플릿")
