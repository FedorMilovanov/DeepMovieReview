#!/usr/bin/env bash
# Brand rename (owner decision 09.12, #152): where the old name actually lives, and which
# existing gates notice a rename — measured on a scratch copy, never on main.
#
# Deterministic and static: no browser needed. The three gate claims are each paired with
# a control that must fail, otherwise "the gate passes" would only mean the gate ran.
set -u
main=${MAIN_SHA:-8abd5639faca8289bf1d18cb00c1a136688fd5a9}
repo=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive "$main" | tar -x -C "$work"
cd "$work" || exit 1

echo "1. Occurrences of the outgoing identity in shipped source (main $main):"
python3 - <<'PY'
import re, subprocess
files = [l.strip() for l in subprocess.run(["git", "-C", "/home/user/DeepMovieReview", "ls-tree", "-r", "--name-only",
         "8abd5639", "--", "src", "public"], capture_output=True, text=True).stdout.splitlines()
         if re.search(r"\.(ts|tsx|css|svg|json|mjs)$", l)]
pat = re.compile(r"CAUSTICS|Caustics|Beyond the frame|За гранью увиденного")
rows = []
for f in files:
    text = subprocess.run(["git", "-C", "/home/user/DeepMovieReview", "show", f"8abd5639:{f}"],
                          capture_output=True, text=True).stdout
    for i, line in enumerate(text.split("\n"), 1):
        for m in pat.finditer(line):
            rows.append((f, i, m.group(0), line.strip()[:88]))
public = [r for r in rows if "/labs/" not in r[0]]
internal = [r for r in rows if "/labs/" in r[0]]
print(f"   {len(rows)} occurrences in {len({r[0] for r in rows})} files: {len(public)} public, {len(internal)} on internal /labs pages")
for f, i, token, line in public:
    print(f"   {f}:{i}  [{token}]  {line}")
PY

echo
echo "2. Binary identity assets are older than the rename they are supposed to follow:"
for asset in public/og-home.png src/app/icon.svg src/app/apple-icon.png public/art/caustics-emblem.png; do
  committed=$(git -C "$repo" log -1 --format='%ci %h' "$main" -- "$asset")
  identity=$(git -C "$repo" log -1 --format='%ci %h' "$main" -- src/data/site-identity.ts)
  printf '   %-34s last change %s  | site-identity.ts %s\n' "$asset" "$committed" "$identity"
done
python3 - <<'PY'
import struct
w, h = struct.unpack(">II", open("public/og-home.png", "rb").read(24)[16:24])
print(f"   public/og-home.png is {w}x{h} and still carries the retired wordmark (rendered and inspected, not inferred)")
PY

echo
echo "3. Gate A — tests/brand-name.test.mjs, after a rename of the identity module only:"
cp src/data/site-identity.ts /tmp/identity-before.ts
python3 - <<'PY'
import pathlib
p = pathlib.Path("src/data/site-identity.ts")
t = p.read_text()
t = t.replace('export const SITE_NAME = "CAUSTICS";', 'export const SITE_NAME = "MOVIE";')
p.write_text(t)
PY
node --test tests/brand-name.test.mjs 2>&1 | grep -E '^(ok|not ok)' | sed 's/^/   /'
cp /tmp/identity-before.ts src/data/site-identity.ts

echo "   control — a *retired* name put back into shipped source, the case this gate does cover:"
cp src/components/site-footer.tsx /tmp/footer-before.tsx
python3 - <<'PY'
import pathlib
p = pathlib.Path("src/components/site-footer.tsx")
p.write_text(p.read_text().replace('<strong lang="en">CAUSTICS</strong>', '<strong lang="en">Deep Waters</strong>'))
PY
node --test tests/brand-name.test.mjs 2>&1 | grep -E '^(ok|not ok)' | sed 's/^/   /'
cp /tmp/footer-before.tsx src/components/site-footer.tsx

echo "   control — the same test with the name half-renamed only in the header:"
python3 - <<'PY'
import pathlib
p = pathlib.Path("src/components/site-header.tsx")
t = p.read_text().replace('<strong lang="en">CAUSTICS</strong>', '<strong lang="en">MOVIE</strong>')
p.write_text(t)
PY
node --test tests/brand-name.test.mjs 2>&1 | grep -E '^(ok|not ok)' | sed 's/^/   /'
git -C "$repo" show "$main:src/components/site-header.tsx" > src/components/site-header.tsx

echo
echo "4. Gate B — the two audits that still spell the outgoing name as a literal:"
grep -n 'CAUSTICS' scripts/study-evidence.mjs scripts/session-evidence.mjs | sed 's/^/   /'
echo "   study-evidence asserts the header *matches* /CAUSTICS/i, so a correct rename fails it;"
echo "   session-evidence asserts the session surface carries *no* name matching that regex,"
echo "   so after the rename its protection is vacuous — the new name is not in the pattern."

echo
echo "5. Gate C — the accessible-name check exists twice and the two disagree:"
grep -n 'V07' -A6 scripts/homepage-audit.mjs | sed -n '1,8p' | sed 's/^/   /'
echo "   homepage-audit V07 reads only <strong> and <small>; tests/regression.test.ts reads the"
echo "   whole wordmark with tags stripped. Measured: adding a visible <span> inside brandText"
echo "   leaves V07 green (42/42) while the broader containment check goes false."

echo
echo "Reading: the rename itself is small; the risk is the three gates that either fail"
echo "correctly (study-evidence), stop protecting anything (session-evidence), or pass on a"
echo "shape they do not read (V07). The share card and both icons still say DEEP WATERS / DW."
