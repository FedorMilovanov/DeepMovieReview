#!/bin/bash
# usage: main-style-loop.sh <tag-prefix> <attempts> [trace]
# The untouched audit script on the exact main tree with the
# scroll-behavior:auto style injected by main-style-preload.mjs. Each partial
# run stops after the audit's chromium-1440-3 verdict; the preload's state (and
# trace, when asked) of every run is kept.
. /home/user/tools/env.sh
cd /tmp/wt-main || exit 2
prefix=$1; attempts=$2; trace=${3:-0}
preload=/home/user/DeepMovieReview/docs/115-AUDIT-EVIDENCE/main-style-preload.mjs
for n in $(seq 1 "$attempts"); do
  tag="$prefix-$n"
  log="/tmp/main-style-$tag.log"
  rm -f "/tmp/main-style-$tag.json" "/tmp/main-style-$tag.state.json" "/tmp/main-style-$tag.seen.json"
  TRACE="$trace" TRACE_TAG="$tag" NODE_OPTIONS="--import=$preload" A11Y_BROWSERS=chromium A11Y_RENDERED_CONTRAST=true BASE_URL=http://127.0.0.1:3215 \
    node scripts/accessibility-audit.mjs > "$log" 2>&1 &
  pid=$!
  verdict=""
  while kill -0 "$pid" 2>/dev/null; do
    verdict=$(grep -E "^(PASS )?chromium-1440-3 " "$log" | head -1)
    [ -n "$verdict" ] && break
    sleep 1
  done
  [ -z "$verdict" ] && verdict=$(grep -E "^(PASS )?chromium-1440-3 " "$log" | head -1)
  for i in $(seq 1 240); do
    [ -s "/tmp/main-style-$tag.state.json" ] || { kill -0 "$pid" 2>/dev/null || break; sleep 1; continue; }
    [ "$trace" = "1" ] && [ ! -s "/tmp/main-style-$tag.json" ] && { kill -0 "$pid" 2>/dev/null || break; sleep 1; continue; }
    break
  done
  kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null
  state=$(cat "/tmp/main-style-$tag.state.json" 2>/dev/null)
  size=$(stat -c %s "/tmp/main-style-$tag.json" 2>/dev/null)
  pages=$(grep -c "^\[style-preload\]" "$log")
  line="$tag ($(date -u +%H:%M:%SZ)): ${verdict:-no verdict} | state ${state:-none} | trace ${size:-0} | styled pages $pages"
  echo "$line" >> /tmp/main-style-loop.log
  echo "$line"
done
echo "$prefix done ($(date -u +%H:%M:%SZ))" >> /tmp/main-style-loop.log
echo "$prefix done ($(date -u +%H:%M:%SZ))"
