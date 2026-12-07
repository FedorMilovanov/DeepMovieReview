#!/usr/bin/env python3
"""Exact post-cutoff review. Read-only; decisions are human-reviewed, not inferred from path overlap."""
import json
import subprocess

SOURCE = "577108c2418ad8088df4cb356b8bd130f9d48e6c"
CANDIDATE = "34daf42a174e0e5bccaf9e90be41262a026207b6"
CUTOFF = "20b1cf85e4b8ab2f001e3188d40ec70d007e1e51"


def git(*args):
    return subprocess.check_output(["git", *args]).decode()


def blob(ref, path):
    return git("rev-parse", f"{ref}:{path}").strip()


def text(ref, path):
    return git("show", f"{ref}:{path}")


def main():
    paths = git("diff", "--name-only", CUTOFF, SOURCE).splitlines()
    assert len(paths) == 18, "Re-review changed cutoff scope rather than silently adopting a new source"
    # Each differing file has an explicit hunk-level decision; no default rejection/approval.
    decisions = {
        "package.json": [("already integrated", "lock-libc and brand-name suite additions already in candidate test command"),
                         ("validated transfer", "Add only workflow-security-contract.test.mjs to candidate npm test; six existing candidate guards PASS. Preserve esbuild, scripts and allowScripts; candidate-security-runner.patch")],
        "scripts/assistive-audit.mjs": [("already integrated", "Candidate/source full-file diff is only mobile observation speech tolerance; late recovery/phase changes already present"),
                                      ("unresolved", "Broader observation phrase accepts фраза-подпись; do not transplant without exact product row and actual native speech evidence")],
        "scripts/ios-safari-audit.mjs": [("unresolved", "Screenshot call 90s to 120s; source native run cancelled; no freshness/valid-PNG repair or demonstrated aggregate native budget")],
        "scripts/lib/assistive-commands.mjs": [("already integrated", "Late isBareKeystrokeEcho helper already present; remaining full-file difference is chooser regex"),
                                             ("unresolved", "Source accepts vertical splitter as chooser speech; no fresh OS witness justifying transfer")],
        "scripts/lib/contrast-pixels.mjs": [("rejected", "alpha>=254/black compositing contradict strict candidate invariant; actual helper-screen negative witness already retained")],
        "scripts/lib/ios-fresh-simulator.mjs": [("unresolved", "Already-Shutdown tolerance is useful in mocks, but needs narrow state/ownership proof; probe adds up to two sequential 15s operations"),
                                              ("rejected", "Do not transfer app-wide Simulator quit/killall or swallow their failures; preserve candidate device-scoped cleanup")],
        "scripts/lib/ios-xctest-gesture.mjs": [("unresolved", "Late split build-for-testing 360s plus test-without-building 660s; no native success or aggregate budget/owned-descendant proof. MAX/#166 decides")],
        "scripts/lib/native-safari.mjs": [("unresolved", "Only late delta is 45s to 75s target deadline. Earlier diagnostic-only delta already separately exported, without this increase")],
        "scripts/reading-quality-audit.mjs": [("already integrated", "Late delivered-static import, response tracking and predicate are present in candidate"),
                                             ("rejected", "No whole-file replacement: source additionally drains navigation pending sets/changes timeout logic outside late delta; preserve current reader gate and VECTOR ownership")],
        "tests/ios-gesture.test.mjs": [("unresolved", "Late already-Shutdown mock witness preserved in source and reproduced earlier; do not integrate without selected corresponding helper contract")],
        "tests/style-contract.test.mjs": [("already integrated", "Late delivered-static and product sceneEvidenceLinks witnesses already in candidate"),
                                          ("rejected", "Late alpha254 accepted-image expectation and older omissions must not replace strict candidate tests"),
                                          ("validated transfer", "Earlier A2 expectation only: caption-contract patch reverses the visible boilerplate requirement, retaining accessibleImageAlt/data assertions; 104 style + 6 security PASS, negative controls detect restored caption/lost alt")],
    }
    allowed = {"already integrated", "validated transfer", "rejected", "unresolved"}
    rows, different = [], set()
    for path in paths:
        source, candidate = blob(SOURCE, path), blob(CANDIDATE, path)
        if source == candidate:
            hunks = [("already integrated", "Complete Git blob equality with exact candidate; no transfer required")]
        else:
            different.add(path)
            hunks = decisions[path]  # Unknown path fails closed.
        assert all(status in allowed and proof for status, proof in hunks)
        rows.append({"path": path, "cutoffBlob": blob(CUTOFF, path) if path not in {
            ".gitleaks.toml", "scripts/lib/settled-requests.mjs", "tests/brand-name.test.mjs", "tests/lock-libc.test.mjs"
        } else None, "sourceBlob": source, "candidateBlob": candidate,
            "exactCandidateEquality": source == candidate,
            "hunks": [{"decision": status, "basis": proof} for status, proof in hunks]})
    assert different == set(decisions), "Unused/stale decisions require review"
    # Stronger than a count: verify specific partial-equivalence claims byte-for-byte.
    for path, old, new in [
        ("scripts/assistive-audit.mjs", "/(?:начальное интервью|фраза-подпись)/i", "/начальное интервью/i"),
        ("scripts/lib/assistive-commands.mjs", "(?:vertical splitter|Перейти к содержимому\\.\\s*Page Menu)", "Перейти к содержимому\\.\\s*Page Menu"),
    ]:
        assert old in text(SOURCE, path)
        assert text(SOURCE, path).replace(old, new) == text(CANDIDATE, path)
    print(json.dumps({"source": SOURCE, "candidate": CANDIDATE, "cutoff": CUTOFF,
        "changedPaths": len(rows), "exactCandidateMatches": sum(r["exactCandidateEquality"] for r in rows),
        "rows": rows, "limits": "18-path post-cutoff technical disposition, not full 231-entry semantic salvage or permission for late pushes. Unresolved native/AT checks remain MAX-owned; no release acceptance."}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
