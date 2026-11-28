#!/usr/bin/env bash
# PRG 동작을 curl 로 보여주는 시연 스크립트. 서버가 먼저 떠 있어야 한다.
#   ./scripts/prg_check.sh [BASE_URL]
set -euo pipefail
BASE="${1:-http://localhost:8000}"

step() { printf '\n== %s\n' "$1"; }

step "1) POST /memos → 303 See Other + Location 헤더 (화면을 바로 그리지 않음)"
HEADERS=$(curl -s -o /dev/null -D - --data-urlencode 'title=curl로 만든 메모' \
  --data-urlencode 'content=PRG 시연' "$BASE/memos")
echo "$HEADERS" | grep -iE '^(HTTP|location)'
DETAIL_PATH=$(echo "$HEADERS" | awk -F': ' 'tolower($1)=="location"{print $2}' | tr -d '\r')
ID=$(echo "$DETAIL_PATH" | sed -E 's#^/memos/([0-9]+).*#\1#')

step "2) 브라우저는 Location 을 GET 으로 다시 요청 → 200 상세 화면"
curl -s -o /dev/null -w "GET $DETAIL_PATH → %{http_code}\n" "$BASE$DETAIL_PATH"

step "3) 새로고침(F5) = 마지막 요청(GET) 재전송 → 몇 번을 해도 데이터는 그대로"
BEFORE=$(curl -s "$BASE/memos" | grep -c 'class="memo-item"' || true)
for _ in 1 2 3; do curl -s -o /dev/null "$BASE$DETAIL_PATH"; done
AFTER=$(curl -s "$BASE/memos" | grep -c 'class="memo-item"' || true)
echo "GET 3회 재요청: 메모 수 $BEFORE → $AFTER"

step "4) POST /memos/$ID/delete → 303 /memos?msg=deleted"
curl -s -o /dev/null -w '%{http_code} → %{redirect_url}\n' -X POST "$BASE/memos/$ID/delete"

step "5) 삭제된 메모 조회 → 404 안내 화면"
curl -s -o /dev/null -w "GET /memos/$ID → %{http_code}\n" "$BASE/memos/$ID"
