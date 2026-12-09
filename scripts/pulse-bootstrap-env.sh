#!/usr/bin/env bash
# PULSE: rebuild the headless measurement environment after a sandbox wipe.
# Chromium 158 + AL2023 libs + fonts from @sparticuz/chromium (npm), node_modules, and a detached worktree of main.
set -euo pipefail
REPO=${REPO:-/home/user/DeepMovieReview}
REF=${REF:-origin/main}
WT=${WT:-/tmp/dmr-main}
if [ ! -x /tmp/chromium ]; then
  (cd /tmp && mkdir -p chr && cd chr && npm pack @sparticuz/chromium@158.0.1 >/dev/null 2>&1 && tar xzf sparticuz-chromium-*.tgz && cd package/bin \
   && node -e 'const z=require("zlib"),f=require("fs");for(const [i,o] of [["chromium.br","/tmp/chromium"],["fonts.tar.br","fonts.tar"],["al2023.tar.br","al2023.tar"],["swiftshader.tar.br","sw.tar"]]) f.writeFileSync(o,z.brotliDecompressSync(f.readFileSync(i)))' \
   && chmod +x /tmp/chromium && mkdir -p /tmp/fonts /tmp/al2023 && tar xf fonts.tar -C /tmp/fonts && tar xf al2023.tar -C /tmp/al2023 && tar xf sw.tar -C /tmp) &
fi
cd "$REPO"; [ -d node_modules ] || npm ci --no-audit --no-fund --engine-strict=false --ignore-scripts >/tmp/ci.log 2>&1
wait
git fetch -q origin; git worktree prune
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$REF"
[ -d "$WT/node_modules" ] || cp -r node_modules "$WT/"
echo "env ready: chromium=$(LD_LIBRARY_PATH=/tmp/al2023/lib /tmp/chromium --version 2>/dev/null | tail -1) worktree=$WT @ $(git -C "$WT" rev-parse --short HEAD)"
echo "export LD_LIBRARY_PATH=/tmp/al2023/lib FONTCONFIG_PATH=/tmp/fonts CHROME_BIN=/tmp/chromium CHROMIUM_PATH=/tmp/chromium"
