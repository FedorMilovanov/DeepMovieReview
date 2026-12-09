#!/usr/bin/env bash
# Synthetic black-box test of the two conjunctive allowlists in an exact #160
# .gitleaks.toml. Nothing here scans or modifies the project Git history.
# Usage: bash research/warden-gitleaks-exact-config-probe.sh /path/to/.gitleaks.toml /path/to/gitleaks
set -euo pipefail
config=${1:?pass the exact-head .gitleaks.toml}; scanner=${2:?pass Gitleaks 8.30.1}
[[ -f "$config" && -x "$scanner" ]] || { echo 'Missing config or scanner' >&2; exit 2; }
"$scanner" version | grep -F '8.30.1' >/dev/null || { echo 'Expected Gitleaks 8.30.1' >&2; exit 2; }
work=$(mktemp -d "${TMPDIR:-/tmp}/warden-gitleaks-exact.XXXXXX")
trap 'rm -rf "$work"' EXIT
repo="$work/repo"; mkdir -p "$repo" "$work/home"
git -C "$repo" init -q -b main
git -C "$repo" config user.name 'Synthetic Security Probe'
git -C "$repo" config user.email 'synthetic@example.invalid'
# Each token is derived from a public fixture label, not a credential.
hash() { printf '%s' "$1" | sha256sum | cut -d' ' -f1; }
first='.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit.json'
second='docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md'
mkdir -p "$repo/$(dirname "$first")" "$repo/$(dirname "$second")"
first_sibling='.capture/gm-02/canonical-finding/provenance-checksum/other-audit.json'
second_sibling='docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/OTHER.md'
# The synthetic GitHub-shaped value tests the rule conjunct at the exact
# allowed commit+path; it is generated from a public label, not a credential.
fake_github="ghp_$(hash github-rule-control | cut -c1-36)"
printf '{"token":"%s","github_token":"%s"}\n' "$(hash baseline-one)" "$fake_github" > "$repo/$first"
printf '{"token":"%s"}\n' "$(hash baseline-sibling-one)" > "$repo/$first_sibling"
git -C "$repo" add "$first" "$first_sibling"; git -C "$repo" commit -qm 'synthetic first baseline'
c1=$(git -C "$repo" rev-parse HEAD)
printf 'token: "%s"\n' "$(hash baseline-two)" > "$repo/$second"
printf 'token: "%s"\n' "$(hash baseline-sibling-two)" > "$repo/$second_sibling"
git -C "$repo" add "$second" "$second_sibling"; git -C "$repo" commit -qm 'synthetic second baseline'
c2=$(git -C "$repo" rev-parse HEAD)
# Only the two historical commit pins are replaced. Paths, rules and AND
# conditions remain the exact candidate bytes; the synthetic commits can then
# serve as reachable positive/negative controls without forging real history.
python3 - "$config" "$work/fixture.toml" "$c1" "$c2" <<'PY'
from pathlib import Path
import sys
src, out, one, two = sys.argv[1:]
text = Path(src).read_text()
for old, new in [('6b48feafe45628957424826bc30892f76b3abfb3', one),
                 ('04320a223ef25da48f48c3c276a0f2d3c4f948d5', two)]:
    if text.count(old) != 1:
        raise SystemExit('expected one occurrence of each exact historical pin')
    text = text.replace(old, new)
Path(out).write_text(text)
PY
printf '[extend]\nuseDefault = true\n' > "$work/no-allowlist.toml"
scan() {
  local label=$1 cfg=$2 expected=$3 status count
  if HOME="$work/home" GIT_CONFIG_NOSYSTEM=1 "$scanner" detect --source "$repo" \
      --config "$cfg" --redact --exit-code=2 --report-format=json \
      --report-path="$work/$label.json" --log-opts='--all --full-history --sparse' \
      --no-color >"$work/$label.log" 2>&1; then status=0; else status=$?; fi
  count=$(python3 - "$work/$label.json" <<'PY'
import json, os, sys
p=sys.argv[1]
print(len(json.load(open(p))) if os.path.exists(p) and os.path.getsize(p) else 0)
PY
  )
  printf '%s exit=%s findings=%s\n' "$label" "$status" "$count"
  if ((count != expected)) || { ((expected == 0)) && ((status != 0)); } || { ((expected > 0)) && ((status != 2)); }; then
    echo "Unexpected result: expected $expected findings with appropriate exit status" >&2
    cat "$work/$label.log" >&2
    exit 1
  fi
}
printf 'Gitleaks version: '; "$scanner" version
scan baseline-unfiltered "$work/no-allowlist.toml" 5
scan baseline-exact-scope "$work/fixture.toml" 3
# Check identities, not just totals: a broad suppression plus an extra finding
# could otherwise produce the expected count for the wrong reason.
python3 - "$work/baseline-exact-scope.json" "$c1" "$c2" "$first" "$first_sibling" "$second_sibling" <<'PY'
import json, sys
p, c1, c2, first, sib1, sib2 = sys.argv[1:]
actual = {(r['Commit'], r['File'], r['RuleID']) for r in json.load(open(p))}
expected = {(c1, first, 'github-pat'), (c1, sib1, 'generic-api-key'), (c2, sib2, 'generic-api-key')}
if actual != expected:
    raise SystemExit(f'FAIL: unexpected baseline fixture identities: {actual ^ expected}')
print('baseline identities PASS: same-commit other-rule + same-commit sibling paths')
PY
# Same original paths in later commits must not be suppressed.
printf '{"token":"%s"}\n' "$(hash later-one)" > "$repo/$first"
git -C "$repo" add "$first"; git -C "$repo" commit -qm 'synthetic later first'; c3=$(git -C "$repo" rev-parse HEAD)
printf 'token: "%s"\n' "$(hash later-two)" > "$repo/$second"
git -C "$repo" add "$second"; git -C "$repo" commit -qm 'synthetic later second'; c4=$(git -C "$repo" rev-parse HEAD)
# Sibling paths and an unrelated path are additional scanner controls.
printf '{"token":"%s"}\n' "$(hash sibling-one)" > "$repo/$first_sibling"
git -C "$repo" add "$first_sibling"; git -C "$repo" commit -qm 'synthetic first sibling'
printf 'token: "%s"\n' "$(hash sibling-two)" > "$repo/$second_sibling"
git -C "$repo" add "$second_sibling"; git -C "$repo" commit -qm 'synthetic second sibling'
mkdir -p "$repo/src"
printf '{"token":"%s"}\n' "$(hash unrelated-positive)" > "$repo/src/unrelated-fixture.json"
git -C "$repo" add src; git -C "$repo" commit -qm 'synthetic unrelated positive control'
printf '{"token":"placeholder-not-secret"}\n' > "$repo/src/harmless-fixture.json"
git -C "$repo" add src; git -C "$repo" commit -qm 'harmless placeholder control'
scan challenge-unfiltered "$work/no-allowlist.toml" 10
scan challenge-exact-scope "$work/fixture.toml" 8
python3 - "$work/challenge-exact-scope.json" "$c3" "$c4" "$first" "$second" <<'PY'
import json, sys
p, c3, c4, first, second = sys.argv[1:]
actual = {(r['Commit'], r['File'], r['RuleID']) for r in json.load(open(p))}
expected = {(c3, first, 'generic-api-key'), (c4, second, 'generic-api-key')}
if not expected <= actual:
    raise SystemExit(f'FAIL: missing later same-path fixture identities: {expected - actual}')
print('challenge identities PASS: both same-path changes in later commits detected')
PY
printf 'PASS: both pinned generic-api-key baselines suppressed; same-commit sibling and alternate-rule, later same-path, sibling and unrelated synthetic findings detected.\n'
