#!/usr/bin/env bash
# Isolated, synthetic probe of the #160 Gitleaks allowlist semantics.
# This is research-only: it is not part of CI and never scans or edits this repo's history.
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
MAIN_SHA=6edf0d4a2052202238e9779010a1452893c24b39
CANDIDATE_SHA=34daf42a174e0e5bccaf9e90be41262a026207b6
EXPECTED_GITLEAKS_VERSION=8.30.1
GITLEAKS_BIN=${GITLEAKS_BIN:-gitleaks}

for command in git python3; do
  command -v "$command" >/dev/null || { echo "Missing required command: $command" >&2; exit 2; }
done
command -v "$GITLEAKS_BIN" >/dev/null 2>&1 || {
  [[ -x "$GITLEAKS_BIN" ]] || { echo "Set GITLEAKS_BIN to a Gitleaks executable" >&2; exit 2; }
}

version=$($GITLEAKS_BIN version)
if [[ "$version" != *"$EXPECTED_GITLEAKS_VERSION"* ]]; then
  echo "Expected Gitleaks $EXPECTED_GITLEAKS_VERSION; got: $version" >&2
  exit 2
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/dmr-gitleaks-allowlist.XXXXXX")
cleanup() {
  if [[ ${KEEP_GITLEAKS_PROBE_ARTIFACTS:-false} == true ]]; then
    printf 'Probe artifacts kept at %s\n' "$work"
  else
    rm -rf "$work"
  fi
}
trap cleanup EXIT
repo="$work/repo"
configs="$work/configs"
mkdir -p "$repo" "$configs" "$work/home"

# Read the real policy files from the exact comparison commits. The strict
# config's commit pin is replaced only in this disposable fixture, so its
# commit+path+rule conjunction can be exercised without pretending the fixture
# commit is part of repository history.
git -C "$ROOT" show "$MAIN_SHA:.gitleaks.toml" > "$work/main-original.toml"
git -C "$ROOT" show "$CANDIDATE_SHA:.gitleaks.toml" > "$configs/candidate-path-only.toml"

# Every value below is SHA-256 of a public fixture label, not a credential.
sha256_label() {
  python3 - "$1" <<'PY'
import hashlib, sys
print(hashlib.sha256(sys.argv[1].encode()).hexdigest())
PY
}

TARGET=.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit.json
ALT=.capture/gm-02/synthetic/provenance-checksum/occurrence-audit.json
H1=$(sha256_label 'fixture baseline digest, not a credential')
H2=$(sha256_label 'fixture second commit digest, not a credential')
H3=$(sha256_label 'fixture sibling path digest, not a credential')
H4=$(sha256_label 'fixture unrelated path digest, not a credential')

git -C "$repo" init -q -b main
git -C "$repo" config user.name 'Isolated Gitleaks Fixture'
git -C "$repo" config user.email 'fixture@example.invalid'
mkdir -p "$repo/$(dirname "$TARGET")"
printf '{"token":"%s","anchor":"synthetic digest; not a credential"}\n' "$H1" > "$repo/$TARGET"
git -C "$repo" add "$TARGET"
git -C "$repo" commit -q -m 'fixture A: known generic-api-key false positive'
BASE_COMMIT=$(git -C "$repo" rev-parse HEAD)

python3 - "$work/main-original.toml" "$configs/main-strict-fixture.toml" "$BASE_COMMIT" <<'PY'
from pathlib import Path
import sys
source, destination, fixture_commit = sys.argv[1:]
text = Path(source).read_text()
old = "6b48feafe45628957424826bc30892f76b3abfb3"
if text.count(old) != 1:
    raise SystemExit("Expected exactly one main-config commit pin")
Path(destination).write_text(text.replace(old, fixture_commit))
PY
printf '[extend]\nuseDefault = true\n' > "$configs/no-allowlist.toml"

scan() {
  local label=$1 config=$2 report="$work/$1.json" log="$work/$1.log" status count=0
  if HOME="$work/home" GIT_CONFIG_NOSYSTEM=1 "$GITLEAKS_BIN" detect \
    --source "$repo" --config "$config" --redact --exit-code=2 \
    --report-format=json --report-path="$report" \
    --log-opts='--all --full-history --sparse' --no-color >"$log" 2>&1; then
    status=0
  else
    status=$?
  fi
  if [[ -s "$report" ]]; then
    count=$(python3 - "$report" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as f:
    print(len(json.load(f)))
PY
)
  fi
  printf '%-39s exit=%s findings=%s\n' "$label" "$status" "$count"
  if (( count > 0 )); then
    python3 - "$report" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as f:
    findings = json.load(f)
for finding in findings:
    print("  rule={RuleID} path={File} commit={Commit:.12} line={StartLine}".format(**finding))
PY
  fi
  SCAN_STATUS=$status
  SCAN_COUNT=$count
}

expect() {
  local label=$1 expected_status=$2 min_count=$3 max_count=$4
  if (( SCAN_STATUS != expected_status || SCAN_COUNT < min_count || SCAN_COUNT > max_count )); then
    printf 'FAIL %s: expected exit=%s findings=%s..%s; got exit=%s findings=%s\n' \
      "$label" "$expected_status" "$min_count" "$max_count" "$SCAN_STATUS" "$SCAN_COUNT" >&2
    exit 1
  fi
}

printf 'Gitleaks=%s\nfixture-baseline-commit=%s\n' "$version" "$BASE_COMMIT"
printf '%s\n' '--- Stage A: exact false-positive exception and detector positive control ---'
scan 'stageA-main-exact-commit-path-rule' "$configs/main-strict-fixture.toml"
expect 'strict main-shaped exception' 0 0 0
scan 'stageA-candidate-path-only' "$configs/candidate-path-only.toml"
expect 'candidate path allowlist baseline' 0 0 0
scan 'stageA-no-allowlist-positive-control' "$configs/no-allowlist.toml"
expect 'scanner must detect the synthetic generic-api-key' 2 1 1

# A fresh commit changes the synthetic digest at the same path; another adds a
# sibling path matched by the candidate regex; a third adds an unrelated-path
# positive control to prove that the candidate does not disable scanning globally.
printf '{"token":"%s","anchor":"new commit on same path; synthetic only"}\n' "$H2" > "$repo/$TARGET"
git -C "$repo" add "$TARGET"
git -C "$repo" commit -q -m 'fixture B: same rule/path, different commit'
mkdir -p "$repo/$(dirname "$ALT")"
printf '{"token":"%s","anchor":"sibling path; synthetic only"}\n' "$H3" > "$repo/$ALT"
git -C "$repo" add "$ALT"
git -C "$repo" commit -q -m 'fixture C: same rule, sibling path'
mkdir -p "$repo/src"
printf '{"token":"%s","anchor":"unrelated path; synthetic only"}\n' "$H4" > "$repo/src/unrelated-fixture.json"
git -C "$repo" add src/unrelated-fixture.json
git -C "$repo" commit -q -m 'fixture D: same rule, unrelated path'

printf '%s\n' '--- Stage D: later-commit and sibling-path false-negative challenge ---'
scan 'stageD-main-exact-commit-path-rule' "$configs/main-strict-fixture.toml"
expect 'strict config must detect later/sibling/unrelated controls' 2 2 3
STRICT_COUNT=$SCAN_COUNT
scan 'stageD-candidate-path-only' "$configs/candidate-path-only.toml"
expect 'candidate must still detect unrelated path' 2 1 1
CANDIDATE_COUNT=$SCAN_COUNT
scan 'stageD-no-allowlist' "$configs/no-allowlist.toml"
expect 'unfiltered scanner detects each synthetic occurrence' 2 4 4

if (( CANDIDATE_COUNT >= STRICT_COUNT )); then
  echo 'FAIL: the broad allowlist did not hide the expected in-scope findings' >&2
  exit 1
fi

# Independent specificity control: a harmless placeholder with the same JSON
# field name should not trip the default scanner rules.
healthy="$work/healthy-repo"
mkdir -p "$healthy/src"
git -C "$healthy" init -q -b main
git -C "$healthy" config user.name 'Isolated Gitleaks Fixture'
git -C "$healthy" config user.email 'fixture@example.invalid'
printf '{"token":"placeholder-not-secret","anchor":"public fixture"}\n' > "$healthy/src/healthy.json"
git -C "$healthy" add .
git -C "$healthy" commit -q -m 'healthy control: non-secret token placeholder'
if HOME="$work/home" GIT_CONFIG_NOSYSTEM=1 "$GITLEAKS_BIN" detect \
  --source "$healthy" --config "$configs/no-allowlist.toml" --redact --exit-code=2 \
  --report-format=json --report-path="$work/healthy.json" \
  --log-opts='--all --full-history --sparse' --no-color >"$work/healthy.log" 2>&1; then
  healthy_status=0
else
  healthy_status=$?
fi
healthy_count=0
if [[ -s "$work/healthy.json" ]]; then
  healthy_count=$(python3 - "$work/healthy.json" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as f:
    print(len(json.load(f)))
PY
)
fi
printf 'healthy-placeholder-control                exit=%s findings=%s\n' "$healthy_status" "$healthy_count"
if (( healthy_status != 0 || healthy_count != 0 )); then
  echo 'FAIL: harmless placeholder specificity control' >&2
  exit 1
fi

printf 'RESULT=PASS: Gitleaks sensitivity, placeholder specificity, exact-scope suppression, and broader-suppression behavior matched predictions.\n'
