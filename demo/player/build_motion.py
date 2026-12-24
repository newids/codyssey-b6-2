"""시연 재생기 생성기.

    python demo/player/build_motion.py      # demo/player/index.html 을 다시 만든다 (가상환경에서 실행)

시연 시나리오(scenario.py)를 실제 앱으로 실행하면서 화면, 요청, SQL, 테이블을 기록하고,
그 기록을 template.html에 넣어 파일 하나짜리 HTML을 만든다.
임시 DB를 쓰므로 프로젝트의 database.db는 읽거나 바꾸지 않는다.

실제로 실행하지 않는 것: venv와 pip 명령은 README의 명령을 보여 주기만 하고,
uvicorn이 직접 남기는 로그 두 줄(startup complete, running on)은 정해진 문구를 쓴다.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE), str(ROOT)]

from scenario import build  # noqa: E402

TEMPLATE = HERE / "template.html"
OUTPUT = HERE / "index.html"
STYLE = ROOT / "app" / "static" / "style.css"


def render() -> str:
    record = {**build(), "css": STYLE.read_text(encoding="utf-8")}
    data = json.dumps(record, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return TEMPLATE.read_text(encoding="utf-8").replace("/*DATA*/{}", data)


def main() -> None:
    OUTPUT.write_text(render(), encoding="utf-8")
    print(f"{OUTPUT} ({OUTPUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
