#!/usr/bin/env bash
# Launch a current Chromium for verification that Chrome 92 cannot do.
#
# Why this exists: the pre-installed /tmp/chr/chrome48 (Chrome 92) has no
# @layer, no :has(), no inert, never hydrates this build, and ignores CDP
# saveData emulation. Four separate "defects" this session turned out to be that
# engine (header width from missing border-box, menu links "off-screen", and two
# layout artefacts), and one real product behaviour — Save-Data suppressing
# media — could not be tested at all on it.
#
# The binary is @sparticuz/chromium 158 (a brotli-compressed ELF, not a tar);
# its AL2023 library set is required because the system NSS is 3.22 and the
# binary needs newer symbols.
set -euo pipefail
ROOT="${CHROMIUM158_ROOT:-/tmp/chromium}"
if [ ! -x "$ROOT/chrome" ]; then
  mkdir -p "$ROOT"
  npm --prefix "$ROOT" init -y >/dev/null 2>&1 || true
  tmp=$(mktemp -d)
  npm pack @sparticuz/chromium@158.0.0 --pack-destination "$tmp" >/dev/null 2>&1
  mkdir -p "$tmp/p" && tar -xzf "$tmp"/*.tgz -C "$tmp/p" --strip-components=1
  node -e '
    const {createReadStream,createWriteStream}=require("fs");
    const {createBrotliDecompress}=require("zlib");
    const [src,out]=process.argv.slice(1);
    createReadStream(src).pipe(createBrotliDecompress()).pipe(createWriteStream(out))
      .on("finish",()=>process.exit(0));
  ' "$tmp/p/bin/chromium.br" "$ROOT/chrome"
  node -e '
    const {createReadStream,createWriteStream}=require("fs");
    const {createBrotliDecompress}=require("zlib");
    const [src,out]=process.argv.slice(1);
    createReadStream(src).pipe(createBrotliDecompress()).pipe(createWriteStream(out))
      .on("finish",()=>process.exit(0));
  ' "$tmp/p/bin/al2023.tar.br" "$ROOT/al.tar"
  mkdir -p "$ROOT/al" && tar -xf "$ROOT/al.tar" -C "$ROOT/al"
  chmod +x "$ROOT/chrome"
fi
export LD_LIBRARY_PATH="$ROOT/al/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec "$ROOT/chrome" "$@"
