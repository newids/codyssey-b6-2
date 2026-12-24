"""시연자가 브라우저와 터미널에서 하는 동작. 동작마다 실제 요청을 보내고 화면 단계를 남긴다."""

from recorder import Recorder
from server import DemoServer, confirm_text

REDIRECT = 303
HOST = "localhost:8000"


class Browser:
    def __init__(self, rec: Recorder, server: DemoServer) -> None:
        self.rec, self.server = rec, server
        self.html = ""
        self.last: tuple[str, str, dict | None] = ("GET", "/", None)

    def _act(self, line: str, cap: str, why: str, tag: str, fill: dict | None = None, **extra) -> None:
        """시연자의 동작을 보여 주는 첫 단계."""
        self.server.tick()
        self.rec.action(line)
        self.rec.code, self.rec.fill = None, fill  # 입력한 값은 다음 화면이 뜰 때까지 폼에 남는다
        self.rec.step("act", cap, why, [("page", tag)], "", name="동작", **extra)

    def _load(self, method: str, url: str, form: dict | None, cap: str, why: str, tag: str, hit: str | None) -> None:
        """요청을 보내고, 303이면 브라우저처럼 Location을 GET으로 따라간다."""
        response = self.server.request(method, url, form)
        self.last = (method, url, form)
        if response.status == REDIRECT:
            url = response.headers["location"]
            self.last = ("GET", url, None)
            response = self.server.request(*self.last)
        self.html = response.text
        self.rec.show_page(response.text, HOST + url)
        self.rec.step("page", cap, why, [("page", tag), ("net", f"{response.status} 응답")],
                      f"{self.last[0]} {url} → {response.status}", name="화면", show=True, hit=hit)

    def open(self, url: str, cap: str, why: str, tag: str = "새 화면", hit: str | None = None) -> None:
        self._act(f"주소창에 {url} 입력", f"주소창에 주소를 입력합니다: {HOST}{url}",
                  "주소를 직접 입력하면 브라우저는 항상 GET 요청을 보냅니다.", "주소 입력", typed=HOST + url)
        self._load("GET", url, None, cap, why, tag, hit)

    def click(self, name: str, selector: str, url: str, cap: str, why: str, tag: str = "새 화면",
              hit: str | None = None) -> None:
        self._act(f"[{name}] 클릭", f"[{name}] 링크를 누릅니다.",
                  f"링크를 누르면 브라우저는 {url} 주소로 GET 요청을 보냅니다.", "클릭", hit=selector)
        self._load("GET", url, None, cap, why, tag, hit)

    def submit(self, url: str, form: dict, act: tuple[str, str], cap: str, why: str, tag: str = "새 화면",
               hit: str | None = None) -> None:
        self._act("폼 입력 후 [저장] 클릭", *act, "입력하고 저장", fill=form, hit="button[type=submit]")
        self._load("POST", url, form, cap, why, tag, hit)

    def resend(self, url: str, form: dict, act: tuple[str, str], cap: str, why: str, tag: str) -> None:
        """폼을 거치지 않고 같은 POST를 한 번 더 보낸다."""
        self._act("같은 POST 한 번 더 보내기", *act, "화면은 그대로")
        self._load("POST", url, form, cap, why, tag, ".flash")

    def search(self, keyword: str, cap: str, why: str, tag: str) -> None:
        self._act(f"'{keyword}' 검색", f"검색어를 입력하고 [검색]을 누릅니다: {keyword}",
                  "검색 폼은 method가 get이라 입력값이 본문이 아니라 주소에 붙습니다.", "검색어 입력",
                  fill={"q": keyword}, hit=".search button")
        self._load("GET", f"/memos?q={keyword}", None, cap, why, tag, ".memo-list, .empty")

    def delete(self, memo_id: int, cap: str, why: str) -> None:
        self._act("[삭제] 클릭 후 [확인]", "[삭제]를 누르면 확인창이 먼저 뜨고, [확인]을 눌러 진행합니다.",
                  "되돌릴 수 없는 동작이라 한 번 더 묻습니다. [취소]를 누르면 요청 자체를 보내지 않습니다.",
                  "확인창", hit=".btn-danger", dialog=confirm_text(self.html))
        self._load("POST", f"/memos/{memo_id}/delete", None, cap, why, "삭제 안내", ".flash")

    def refresh(self, count: int, cap: str, why: str) -> None:
        self._act(f"F5 새로고침 ({count}번째)", "F5를 눌러 새로고침합니다.",
                  f"새로고침은 마지막 요청을 다시 보내는 동작입니다. 지금 마지막 요청은 {self.last[0]}입니다.", "새로고침")
        before = self.server.rows()
        self._load(*self.last, cap.format(before=len(before), after=len(before)), why, "같은 화면", None)
        if self.server.rows() != before:
            raise AssertionError("새로고침으로 데이터가 바뀌었습니다")

    def terminal(self, line: str, output: str, cap: str, why: str, tag: str = "실행 결과", at: tuple = ()) -> None:
        self.server.tick()
        self.rec.action(line)
        self.rec.term.append([line, output])
        self.rec.step("term", cap, why, [("page", tag), *at], line, name="터미널", show=bool(output), terminal=True)
