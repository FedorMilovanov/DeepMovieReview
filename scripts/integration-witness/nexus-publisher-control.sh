#!/usr/bin/env bash
# Node 24 required. Fetch exact donor commit 6048741 and main c54249a if absent.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
base=c54249a5d365587992cf62007021a0d0a901b52e
donor=60487416706df36057ac75feaef4312f8a8eec13
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/tree"
git -C "$repo" archive "$base" | tar -x -C "$work/tree"
git -C "$repo" show --format= "$donor" -- scripts/publish-a11y-evidence.mjs > "$work/publisher.patch"
cd "$work/tree"
node "$repo/scripts/integration-witness/nexus-publisher-control.mjs" baseline
patch -p1 --dry-run < "$work/publisher.patch"
patch -p1 < "$work/publisher.patch"
node "$repo/scripts/integration-witness/nexus-publisher-control.mjs" patched
