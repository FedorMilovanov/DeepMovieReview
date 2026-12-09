#!/usr/bin/env bash
# Controlled source-level probe of #181 canonical/redirect matching, no HTTP.
#  A) exact route "/" must not accept a foreign canonical (fixed on b904485).
#  B) a non-root route naming "/" as canonical is still accepted (ancestor arm).
#  C) findUnmarkedRedirects only sees page files and ignores inherited robots.
set -u
head=${PR181_HEAD:-b9044852440fe0a46437594321ec550a1da6067a}
repo=$(git rev-parse --show-toplevel)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git archive "$head" | tar -x -C "$tmp"
cd "$tmp" || exit 1

sed -i 's/canonical: "\/"/canonical: "\/films"/' src/app/page.tsx
node scripts/assert-static-indexing-routes.mjs > root-mutant.log 2>&1
echo "A root route with foreign canonical: guard exit $? (expect 1)"
grep -m1 'canonical' root-mutant.log
git -C "$repo" show "$head:src/app/page.tsx" > src/app/page.tsx

sed -i 's/canonical: "\/methodology"/canonical: "\/"/' src/app/methodology/page.tsx
node scripts/assert-static-indexing-routes.mjs > root-target.log 2>&1
echo "B methodology naming / as canonical: guard exit $? (expect 0)"
git -C "$repo" show "$head:src/app/methodology/page.tsx" > src/app/methodology/page.tsx

cat > probe.mjs <<'JS'
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { findUnmarkedRedirects } from "./scripts/assert-static-indexing-routes.mjs";
const put = (root, files) => {
  for (const [p, c] of Object.entries(files)) {
    const a = join(root, p);
    mkdirSync(join(a, ".."), { recursive: true });
    writeFileSync(a, c);
  }
};
const run = (name, files) => {
  const root = mkdtempSync(join(tmpdir(), "probe-"));
  put(root, files);
  console.log(`${name}: ${JSON.stringify(findUnmarkedRedirects(root).map((f) => f.route))}`);
};
run("C1 route-handler 308", {
  "src/app/legacy/route.ts": 'export function GET() { return NextResponse.redirect("https://x/y", 308); }\n',
});
run("C2 page redirect via helper", {
  "src/app/legacy/page.tsx": 'export default function A() { redirectLegacy("/new"); }\n',
});
run("C3 page under robots-declaring layout", {
  "src/app/layout.tsx": 'export const metadata = { robots: { index: false, follow: false } };\n',
  "src/app/legacy/page.tsx": 'export default function A() { permanentRedirect("/new"); }\n',
});
JS
node probe.mjs
node --test tests/static-indexing-routes.test.mjs 2>&1 | grep -E '^# (pass|fail)'
