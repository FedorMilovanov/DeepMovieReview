#!/bin/bash
# Untouched audit script on the exact main tree with scroll-behavior:auto
# injected by main-style-preload.mjs: 4 untraced partial runs, 2 traced partial
# runs, 1 full run.
here=/home/user/DeepMovieReview/docs/115-AUDIT-EVIDENCE
bash "$here/main-style-loop.sh" style 4 0
bash "$here/main-style-loop.sh" traced-style 2 1
bash "$here/main-style-full.sh" style 1
echo "style-runs done ($(date -u +%H:%M:%SZ))" >> /tmp/main-style-loop.log
echo "style-runs done ($(date -u +%H:%M:%SZ))"
