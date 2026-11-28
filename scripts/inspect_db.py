"""database.db 에 저장된 메모를 표준 라이브러리(sqlite3)로 직접 확인한다.

사용법: python scripts/inspect_db.py [DB 경로]   (기본값: 프로젝트 루트의 database.db)
ORM 을 거치지 않고 순수 SQL 로 읽으므로 "정말 DB 에 저장됐는지" 증명용이다.
"""

import sqlite3
import sys
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parent.parent / "database.db"


def main() -> int:
    db_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB
    if not db_path.exists():
        print(f"DB 파일이 없습니다: {db_path}\n먼저 서버를 한 번 실행하세요 (uvicorn app.main:app).")
        return 1

    with sqlite3.connect(db_path) as conn:
        schema = conn.execute("SELECT sql FROM sqlite_master WHERE name = 'memos'").fetchone()
        rows = conn.execute(
            "SELECT id, title, substr(content, 1, 30), is_pinned, created_at, updated_at "
            "FROM memos ORDER BY id"
        ).fetchall()

    print(f"DB 파일: {db_path} ({db_path.stat().st_size} bytes)\n")
    print("[테이블 스키마]")
    print(schema[0] if schema else "(memos 테이블 없음)")
    print(f"\n[memos 데이터] 총 {len(rows)}건")
    print(f"{'id':>3} | {'title':<20} | {'content(30자)':<30} | pin | created_at")
    for row in rows:
        memo_id, title, content, pinned, created_at, _ = row
        print(f"{memo_id:>3} | {title[:20]:<20} | {content.replace(chr(10), ' '):<30} | {pinned:^3} | {created_at}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
