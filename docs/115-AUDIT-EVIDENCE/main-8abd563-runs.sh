#!/bin/bash
# The audit script of main 8abd563 (blob 267e12a6: INTERACTION_TIMEOUT_MS 60 s)
# against the product of c54249a5 on 3215, which is byte-identical for every
# served file (src, public, configs). 6 partial runs of the original, 6 partial
# runs of the one-line copy (:314), 1 full run of the one-line copy.
. /home/user/tools/env.sh
cd /tmp/wt-main || exit 2
preload=/home/user/DeepMovieReview/docs/115-AUDIT-EVIDENCE/main-trace-preload.mjs
run_partial() {
  local prefix=$1 script=$2 attempts=$3
  for n in $(seq 1 "$attempts"); do
    local tag="$prefix-$n" log="/tmp/main8-$tag.log"
    rm -f "/tmp/main-final-$tag.json" "/tmp/main-final-$tag.state.json"
    TRACE=0 TRACE_TAG="$tag" NODE_OPTIONS="--import=$preload" A11Y_BROWSERS=chromium A11Y_RENDERED_CONTRAST=true BASE_URL=http://127.0.0.1:3215 \
      node "$script" > "$log" 2>&1 &
    local pid=$! verdict=""
    while kill -0 "$pid" 2>/dev/null; do
      verdict=$(grep -E "^(PASS )?chromium-1440-3 " "$log" | head -1)
      [ -n "$verdict" ] && break
      sleep 1
    done
    [ -z "$verdict" ] && verdict=$(grep -E "^(PASS )?chromium-1440-3 " "$log" | head -1)
    for i in $(seq 1 240); do
      [ -s "/tmp/main-final-$tag.state.json" ] || { kill -0 "$pid" 2>/dev/null || break; sleep 1; continue; }
      break
    done
    kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null
    local state size line
    state=$(cat "/tmp/main-final-$tag.state.json" 2>/dev/null)
    size=$(stat -c %s "/tmp/main-final-$tag.json" 2>/dev/null)
    line="$tag ($(date -u +%H:%M:%SZ)): ${verdict:-no verdict} | state ${state:-none} | trace ${size:-0}"
    echo "$line" >> /tmp/main8-loop.log
    echo "$line"
    grep -E "^    at /tmp/wt-main/scripts/accessibility-audit" "$log" | head -2 | sed 's/^/    /' >> /tmp/main8-loop.log
  done
  echo "$prefix done ($(date -u +%H:%M:%SZ))" >> /tmp/main8-loop.log
  echo "$prefix done ($(date -u +%H:%M:%SZ))"
}
run_partial main8-orig scripts/accessibility-audit.main-8abd563.mjs 6
run_partial main8-one scripts/accessibility-audit.one-line.8abd563.diagnostic.mjs 6
log=/tmp/main8-full-one-1.log
TRACE=0 TRACE_TAG=full-main8-one-1 NODE_OPTIONS="--import=$preload" A11Y_BROWSERS=chromium A11Y_RENDERED_CONTRAST=true BASE_URL=http://127.0.0.1:3215 \
  node scripts/accessibility-audit.one-line.8abd563.diagnostic.mjs > "$log" 2>&1
code=$?
line="full main8-one-1 ($(date -u +%H:%M:%SZ)): exit $code | $(grep -E '^(PASS|FAIL) chromium-1440-3 ' "$log" | head -1 | cut -c1-110) | $(grep -E '^axe: ' "$log" | cut -c1-110)"
echo "$line" >> /tmp/main8-loop.log
echo "$line"
echo "main8-runs done ($(date -u +%H:%M:%SZ))" >> /tmp/main8-loop.log
echo "main8-runs done ($(date -u +%H:%M:%SZ))"
