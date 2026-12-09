#!/bin/bash
# A/B probe: one build, two runtimes, switch flipped only at runtime.
cd /home/user/DeepMovieReview || exit 1
export DMR_SITE_URL=https://deepwaters.example.test DMR_PREVIEW_CONTENT_ENABLED=false
DMR_SITE_INDEXING_ENABLED=true  ./node_modules/.bin/next start -p 3171 >/tmp/p1.log 2>&1 & A=$!
DMR_SITE_INDEXING_ENABLED=false ./node_modules/.bin/next start -p 3172 >/tmp/p2.log 2>&1 & B=$!
for i in $(seq 1 60); do
  curl -sf -o /dev/null http://127.0.0.1:3171/ && curl -sf -o /dev/null http://127.0.0.1:3172/ && break
  sleep 1
done
g(){ curl -s "http://127.0.0.1:$1$2" | grep -oE '<meta name="robots" content="[^"]*"' | head -1 | sed 's/.*content="//;s/"//'; }
for p in / /films /methodology /films/the-truman-show /films/the-truman-show/making /labs/moral-lens; do
  printf '%-34s OPEN=[%s] CLOSED=[%s]\n' "$p" "$(g 3171 $p)" "$(g 3172 $p)"
done
kill $A $B 2>/dev/null
wait $A $B 2>/dev/null
echo "servers stopped"
