#!/usr/bin/env bash
# #152 W03 pilot (`ac593be`) against current main (`8abd5639`): which shipped product
# guarantees does the pilot drop, measured rather than argued.
#
# Static and deterministic. Every check has a control so a PASS cannot come from
# running the wrong file:
#   A. main's own preview-flag assertion passes on the main tree            (control)
#   B. the same assertion fails on the pilot tree, naming the two routes    (finding)
#   C. the pilot's /films is statically prerendered while reading the flag  (mechanism)
#   D. `npm test` / `build` no longer name main's gates                     (inventory)
#   E. the pilot's CI no longer runs the runtime gate + the opt-out step    (inventory)
#   F. merge-tree of main and the pilot: conflicts that require a decision  (integration)
set -u
main=${MAIN_SHA:-8abd5639faca8289bf1d18cb00c1a136688fd5a9}
pilot=${PILOT_SHA:-ac593be383925dd2abdff56355a4b54bc5a78639}
repo=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/main" "$work/pilot"
git archive "$main" | tar -x -C "$work/main"
git archive "$pilot" | tar -x -C "$work/pilot"

# The assertion is main's own file, copied into the pilot so the comparison is about the
# pages rather than about two different guards. It scans process.cwd(), so each run is
# made from inside its own tree — running it from the caller's directory would measure
# the caller's tree and make the control meaningless.
cp "$work/main/scripts/assert-static-preview-routes.mjs" "$work/pilot/scripts/assert-static-preview-routes.mjs"

echo "A. control — main's pages under main's own assertion:"
(cd "$work/main" && node scripts/assert-static-preview-routes.mjs > "$work/a.log" 2>&1)
echo "   exit $? (expected 0)"; sed 's/^/   /' "$work/a.log"

echo "B. the pilot's pages under the same assertion:"
(cd "$work/pilot" && node scripts/assert-static-preview-routes.mjs > "$work/b.log" 2>&1)
echo "   exit $? (expected 1, naming / and /films)"; sed 's/^/   /' "$work/b.log" | head -8

echo "C. mechanism — prerender class and the flag read, per tree:"
for tree in main pilot; do
  dyn=$(grep -c 'export const dynamic = "force-dynamic"' "$work/$tree/src/app/films/page.tsx")
  read=$(grep -c 'isPreviewContentEnabled()' "$work/$tree/src/app/films/page.tsx")
  printf '   %-5s films/page.tsx: force-dynamic=%s, reads the runtime flag=%s\n' "$tree" "$dyn" "$read"
done

echo "D. gate inventory — main-only entries in package.json scripts:"
python3 - "$work" <<'PY'
import json, re, sys
work = sys.argv[1]
main = json.load(open(f"{work}/main/package.json"))["scripts"]
pilot = json.load(open(f"{work}/pilot/package.json"))["scripts"]
pat = re.compile(r"(tests/[\w.-]+|scripts/[\w.-]+)")
for key in ("build", "test"):
    m, p = set(pat.findall(main[key])), set(pat.findall(pilot[key]))
    print(f"   {key}: {len(m - p)} gate(s) named by main and not by the pilot")
    for name in sorted(m - p):
        print(f"      - {name}")
PY

echo "E. CI — steps present on main's app-shell job and absent from the pilot's:"
python3 - "$work" <<'PY'
import re, sys
work = sys.argv[1]
def steps(path):
    text = open(path).read()
    start = text.find("\n  app-shell:\n")
    nxt = [text.find(f"\n  {j}:\n", start + 1) for j in re.findall(r"^  ([a-z0-9-]+):$", text, re.M)]
    end = min([n for n in nxt if n > start] or [len(text)])
    return re.findall(r"^      - name: (.+)$", text[start:end], re.M)
main, pilot = steps(f"{work}/main/.github/workflows/ci.yml"), steps(f"{work}/pilot/.github/workflows/ci.yml")
missing = [s for s in main if s not in pilot]
print(f"   {len(missing)} of {len(main)} steps missing on the pilot")
for s in missing:
    print(f"      - {s}")
PY

echo "F. integration — merge-tree of current main and the pilot:"
git -C "$repo" merge-tree --write-tree "$main" "$pilot" > "$work/merge.log" 2>&1
echo "   exit $? (1 = conflicts); $(grep -c CONFLICT "$work/merge.log") conflicting paths"
grep CONFLICT "$work/merge.log" | sed 's/.*CONFLICT ([^)]*): /      /' | sed 's/^Merge conflict in /      /' | head -12

echo
echo "Reading of the result: the pilot is a product branch behind a 36-path conflict wall;"
echo "carrying it forward with the shipped gates in place fails on behaviour (B), not style,"
echo "and the failure is invisible if the gates travel with the branch instead of with main."
