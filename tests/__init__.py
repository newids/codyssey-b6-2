"""테스트 전용 DB 를 쓰도록 app import 전에 DATABASE_URL 을 지정한다."""

import os
import tempfile
from pathlib import Path

_TEST_DB = Path(tempfile.mkdtemp(prefix="memo-test-")) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB}"
