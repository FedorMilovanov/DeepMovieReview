"""W38 — mutation proof for the РЕД.110 guard.

Each mutant is a plausible way to weaken or fake the fix. The guard must FAIL on
every one. A mutant that passes is a hole in the guard; a mutant that is a no-op
(the file did not change) proves nothing and is reported separately.
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

REPO = Path("/home/user/DeepMovieReview")
CSS = REPO / "src/styles/modules/provenance.css"
RESP = REPO / "src/styles/modules/responsive.css"
GUARD = "a checksum prints every character it owes, on paper and on screen"
ORIG_CSS = CSS.read_text()
ORIG_RESP = RESP.read_text()

GRANT = """.filmMethodMeta > div,
.filmSourceList li > div {
  overflow-wrap: anywhere;
}"""

MUTANTS = [
    ("grant-deleted", lambda s: s.replace(GRANT, "")),
    ("grant-commented-out", lambda s: s.replace(GRANT, "/* " + GRANT + " */")),
    ("wrap-normal", lambda s: s.replace(GRANT, GRANT.replace("anywhere", "normal"))),
    ("wrap-break-word", lambda s: s.replace(GRANT, GRANT.replace("anywhere", "break-word"))),
    ("wrap-removed-decl", lambda s: s.replace(GRANT, ".filmMethodMeta > div,\n.filmSourceList li > div {\n  color: inherit;\n}")),
    ("only-source-list", lambda s: s.replace(GRANT, ".filmSourceList li > div {\n  overflow-wrap: anywhere;\n}")),
    ("only-method-meta", lambda s: s.replace(GRANT, ".filmMethodMeta > div {\n  overflow-wrap: anywhere;\n}")),
    ("back-inside-720", lambda s: s.replace(GRANT, "@media (max-width:720px) {\n" + GRANT + "\n}")),
    ("inside-print-only", lambda s: s.replace(GRANT, "@media print {\n" + GRANT + "\n}")),
    ("inside-screen-only", lambda s: s.replace(GRANT, "@media screen {\n" + GRANT + "\n}")),
    ("inside-min-width", lambda s: s.replace(GRANT, "@media (min-width:721px) {\n" + GRANT + "\n}")),
    ("inside-900", lambda s: s.replace(GRANT, "@media (max-width:900px) {\n" + GRANT + "\n}")),
    ("nested-breakpoint", lambda s: s.replace(GRANT, "@media print { @media (max-width:720px) {\n" + GRANT + "\n} }")),
    ("selector-typo-source", lambda s: s.replace(GRANT, GRANT.replace(".filmSourceList li > div", ".filmSourceList li > span"))),
    ("selector-typo-meta", lambda s: s.replace(GRANT, GRANT.replace(".filmMethodMeta > div", ".filmMethodMeta > span"))),
    ("selector-too-wide", lambda s: s.replace(GRANT, GRANT.replace(".filmSourceList li > div", ".filmSourceList div"))),
    ("hidden-instead", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  visibility: hidden;"))),
    ("display-none", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  display: none;"))),
    ("content-visibility", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  content-visibility: hidden;"))),
    ("font-shrink", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  font-size: 4pt;"))),
    ("ellipsis", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  text-overflow: ellipsis;"))),
    ("nowrap", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  white-space: nowrap;"))),
    ("important", lambda s: s.replace(GRANT, GRANT.replace("anywhere;", "anywhere !important;"))),
    ("break-all", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "word-break: break-all;"))),
    ("break-all-plus-wrap", lambda s: s.replace(GRANT, GRANT.replace("overflow-wrap: anywhere;", "overflow-wrap: anywhere;\n  word-break: break-all;"))),
    ("grant-in-comment-lookalike", lambda s: s.replace(GRANT, "/* " + GRANT + " */\n.filmSourceList li > div { color: red; }")),
]

ENTRY = REPO / "src/styles/film-modules.css"
ORIG_ENTRY = ENTRY.read_text()

ENTRY_MUTANTS = [
    ("entry-import-removed", lambda s: s.replace('@import "./modules/provenance.css";\n', '')),
    ("entry-import-before-responsive", lambda s: s.replace(
        '@import "./modules/analysis.css";\n@import "./modules/responsive.css";\n@import "./modules/provenance.css";',
        '@import "./modules/analysis.css";\n@import "./modules/provenance.css";\n@import "./modules/responsive.css";')),
]

RESP_MUTANTS = [
    ("resp-widened-794", lambda s: s.replace("@media (max-width: 720px)", "@media (max-width: 794px)")),
    ("resp-widened-800", lambda s: s.replace("@media (max-width: 720px)", "@media (max-width: 800px)")),
    ("resp-widened-768", lambda s: s.replace("@media (max-width: 720px)", "@media (max-width: 768px)")),
]


def run_guard():
    p = subprocess.run(
        ["node", "--experimental-strip-types", "scripts/run-regression-tests.mjs"],
        cwd=REPO, capture_output=True, text=True, timeout=900,
    )
    out = p.stdout + p.stderr
    # the runner prints a ✔/✖ line per test
    line = next((l for l in out.splitlines() if GUARD in l), "")
    passed = line.strip().startswith("✔")
    return passed, line.strip()[:160], p.returncode


def main():
    results = []
    try:
        for name, fn in MUTANTS:
            new = fn(ORIG_CSS)
            if new == ORIG_CSS:
                results.append({"mutant": name, "noop": True, "caught": None})
                print(f"{name:28} NO-OP (file unchanged)")
                continue
            CSS.write_text(new)
            passed, line, rc = run_guard()
            results.append({"mutant": name, "noop": False, "caught": not passed, "line": line})
            print(f"{name:28} {'CAUGHT' if not passed else 'SURVIVED'}  {line[:110]}")
        for name, fn in RESP_MUTANTS:
            new = fn(ORIG_RESP)
            if new == ORIG_RESP:
                results.append({"mutant": name, "noop": True, "caught": None})
                print(f"{name:28} NO-OP")
                continue
            RESP.write_text(new)
            passed, line, rc = run_guard()
            results.append({"mutant": name, "noop": False, "caught": not passed, "line": line})
            print(f"{name:28} {'CAUGHT' if not passed else 'SURVIVED'}  {line[:110]}")
        for name, fn in ENTRY_MUTANTS:
            new = fn(ORIG_ENTRY)
            if new == ORIG_ENTRY:
                results.append({"mutant": name, "noop": True, "caught": None})
                print(f"{name:28} NO-OP")
                continue
            ENTRY.write_text(new)
            passed, line, rc = run_guard()
            results.append({"mutant": name, "noop": False, "caught": not passed, "line": line})
            print(f"{name:28} {'CAUGHT' if not passed else 'SURVIVED'}  {line[:110]}")
    finally:
        CSS.write_text(ORIG_CSS)
        RESP.write_text(ORIG_RESP)
        ENTRY.write_text(ORIG_ENTRY)
    real = [r for r in results if not r["noop"]]
    caught = sum(1 for r in real if r["caught"])
    print(f"\n{caught}/{len(real)} mutants caught, {len(real)-caught} survived, "
          f"{sum(1 for r in results if r['noop'])} no-ops")
    Path("/tmp/w38/mutations.json").write_text(json.dumps(results, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
