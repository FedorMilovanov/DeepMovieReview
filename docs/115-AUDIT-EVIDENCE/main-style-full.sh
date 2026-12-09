#!/bin/bash
# usage: main-style-full.sh <tag> <attempts>
# Full runs (all 10 states) of the untouched audit script on the exact main tree
# with the scroll-behavior:auto style injected by main-style-preload.mjs.
. /home/user/tools/env.sh
cd /tmp/wt-main || exit 2
tag=$1; attempts=$2
preload=/home/user/DeepMovieReview/docs/115-AUDIT-EVIDENCE/main-style-preload.mjs
for n in $(seq 1 "$attempts"); do
  log="/tmp/main-style-full-$tag-$n.log"
  rm -f "/tmp/main-style-full-$tag-$n.state.json" "/tmp/main-style-full-$tag-$n.seen.json"
  TRACE=0 TRACE_TAG="full-$tag-$n" NODE_OPTIONS="--import=$preload" A11Y_BROWSERS=chromium A11Y_RENDERED_CONTRAST=true BASE_URL=http://127.0.0.1:3215 \
    node scripts/accessibility-audit.mjs > "$log" 2>&1
  code=$?
  line="$tag-$n ($(date -u +%H:%M:%SZ)): exit $code | $(grep -E '^(PASS|FAIL) chromium-1440-3 ' "$log" | head -1 | cut -c1-110) | $(grep -E '^axe: ' "$log" | cut -c1-110) | styled pages $(grep -c '^\[style-preload\]' "$log")"
  echo "$line" >> /tmp/main-style-loop.log
  echo "$line"
  grep -E "^chromium-1440-3 |^    at /tmp/wt-main/scripts/accessibility-audit" "$log" | head -4 | sed 's/^/    /' >> /tmp/main-style-loop.log
done
