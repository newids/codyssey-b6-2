"""외부 라이브러리(httpx) 없이 ASGI 앱을 직접 호출하는 최소 테스트 클라이언트.

과제 제약상 의존성을 5개로 제한하므로 TestClient(httpx 필요) 대신 사용한다.
리다이렉트를 따라가지 않으므로 303 + Location 을 그대로 검증할 수 있다.
"""

import asyncio
from dataclasses import dataclass
from urllib.parse import urlencode, urlsplit


@dataclass(frozen=True)
class Response:
    status: int
    headers: dict[str, str]
    text: str


def _request(app, method: str, url: str, form: dict | None = None) -> Response:
    parts = urlsplit(url)
    body = urlencode(form or {}).encode()
    headers = [(b"host", b"testserver")]
    if method == "POST":
        headers += [
            (b"content-type", b"application/x-www-form-urlencoded"),
            (b"content-length", str(len(body)).encode()),
        ]
    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": parts.path, "raw_path": parts.path.encode(),
        "query_string": parts.query.encode(), "headers": headers,
        "client": ("127.0.0.1", 1234), "server": ("testserver", 80), "root_path": "",
    }
    messages = [{"type": "http.request", "body": body, "more_body": False}]
    result: dict = {"headers": {}, "body": b""}

    async def receive():
        return messages.pop(0) if messages else {"type": "http.disconnect"}

    async def send(message):
        if message["type"] == "http.response.start":
            result["status"] = message["status"]
            result["headers"] = {k.decode(): v.decode() for k, v in message["headers"]}
        elif message["type"] == "http.response.body":
            result["body"] += message.get("body", b"")

    asyncio.run(app(scope, receive, send))
    return Response(result["status"], result["headers"], result["body"].decode())


class Client:
    def __init__(self, app) -> None:
        self.app = app

    def get(self, url: str) -> Response:
        return _request(self.app, "GET", url)

    def post(self, url: str, form: dict | None = None) -> Response:
        return _request(self.app, "POST", url, form)
