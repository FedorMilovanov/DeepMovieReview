"""РЕД.109 — mutation proof for the paragraph guard."""
import subprocess, sys

ROOT = "/home/user/DeepMovieReview"
CSS = f"{ROOT}/src/styles/shell/paper-breaks.css"
READING = f"{ROOT}/src/styles/article/reading.css"
PAPER = f"{ROOT}/src/styles/shell/paper.css"
LAYOUT = f"{ROOT}/src/app/layout.tsx"

RULE = """  html body .appShell p {
    break-inside: avoid;
    page-break-inside: avoid;
  }"""

MUTANTS = [
    ("delete paragraph rule", CSS, RULE, ""),
    ("avoid->auto", CSS, RULE, RULE.replace("break-inside: avoid", "break-inside: auto")),
    ("drop legacy property", CSS, RULE, RULE.replace("    page-break-inside: avoid;\n", "")),
    ("wrong axis break-before", CSS, RULE, RULE.replace("break-inside: avoid", "break-before: avoid")),
    ("wrong axis break-after", CSS, RULE, RULE.replace("break-inside: avoid", "break-after: avoid")),
    ("unscoped selector", CSS, "  html body .appShell p {", "  p {"),
    ("narrowed to articleParagraph", CSS, "  html body .appShell p {", "  html body .appShell .articleParagraph {"),
    ("narrowed to :where(p)", CSS, "  html body .appShell p {", "  html body .appShell :where(p) {"),
    ("important", CSS, RULE, RULE.replace("break-inside: avoid;", "break-inside: avoid !important;")),
    ("display block added", CSS, RULE, RULE.replace("break-inside: avoid;", "display: block;\n    break-inside: avoid;")),
    ("height cap added", CSS, RULE, RULE.replace("break-inside: avoid;", "height: 40mm;\n    break-inside: avoid;")),
    ("font-size hack", CSS, RULE, RULE.replace("break-inside: avoid;", "font-size: 0;\n    break-inside: avoid;")),
    ("overflow hidden", CSS, RULE, RULE.replace("break-inside: avoid;", "overflow: hidden;\n    break-inside: avoid;")),
    ("hide the paragraph", CSS, RULE, RULE.replace("break-inside: avoid;", "visibility: hidden;\n    break-inside: avoid;")),
    # the rejected carriers
    ("raise promise to 4", CSS, RULE, RULE + "\n  html body .appShell :where(p) {\n    orphans: 4;\n    widows: 4;\n  }"),
    ("lower promise to 2", CSS, RULE, RULE + "\n  html body .appShell :where(p) {\n    orphans: 2;\n    widows: 2;\n  }"),
    ("widows only", CSS, RULE, RULE + "\n  html body .appShell :where(p) {\n    widows: 3;\n  }"),
    # scope creep that reprints table headers
    ("extend to table cells", CSS, RULE, RULE + "\n  html body .appShell td {\n    break-inside: avoid;\n  }"),
    ("extend to th", CSS, RULE, RULE + "\n  html body .appShell th {\n    break-inside: avoid;\n  }"),
    ("extend to whole promise set", CSS, RULE, RULE + "\n  html body .appShell :where(p, li, dd, td, th, figcaption) {\n    break-inside: avoid;\n  }"),
    ("extend to li", CSS, RULE, RULE + "\n  html body .appShell li {\n    break-inside: avoid;\n  }"),
    ("extend to dd", CSS, RULE, RULE + "\n  html body .appShell dd {\n    break-inside: avoid;\n  }"),
    # out of the print block
    ("rule outside print", CSS, "@media print {", "html body .appShell p {\n    break-inside: avoid;\n  }\n\n@media print {"),
    ("rule moved to screen", CSS, RULE, "@media screen {\n  html body .appShell p {\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }\n}"),
    # the upstream promise must survive
    ("essay promise weakened", READING, ".articleShell :where(p, li, dd, td, th, figcaption) { orphans: 3; widows: 3; }",
     ".articleShell :where(p, li, dd, td, th, figcaption) { orphans: 2; widows: 2; }"),
    ("essay promise removed", READING, ".articleShell :where(p, li, dd, td, th, figcaption) { orphans: 3; widows: 3; }", ""),
    ("shell promise weakened", PAPER, ":where(p, li, dd, td, th) {\n    orphans: 3;\n    widows: 3;\n  }",
     ":where(p, li, dd, td, th) {\n    orphans: 2;\n    widows: 2;\n  }"),
    # import discipline
    ("drop import", LAYOUT, 'import "../styles/shell/paper-breaks.css";\n', ""),
    ("duplicate import", LAYOUT, 'import "../styles/shell/paper-breaks.css";',
     'import "../styles/shell/paper-breaks.css";\nimport "../styles/shell/paper-breaks.css";'),
]


def run():
    p = subprocess.run(["node", "--experimental-strip-types", "scripts/run-regression-tests.mjs"],
                       cwd=ROOT, capture_output=True, text=True, timeout=900)
    return p.returncode, p.stdout + p.stderr


def main():
    files = (CSS, READING, PAPER, LAYOUT)
    backups = {f: open(f, encoding="utf8").read() for f in files}
    rc, out = run()
    if rc != 0:
        print("BASELINE FAILS"); print(out[-1500:]); return 1
    print("baseline: pass\n")
    caught = survived = noop = 0
    problems = []
    try:
        for name, path, old, new in MUTANTS:
            src = backups[path]
            n = src.count(old)
            if n != 1:
                problems.append((name, f"anchor x{n}"))
                print(f"  SKIP  {name}: anchor occurs {n} times")
                continue
            mutated = src.replace(old, new, 1)
            if mutated == src:
                noop += 1; print(f"  NOOP  {name}"); continue
            open(path, "w", encoding="utf8").write(mutated)
            rc, out = run()
            open(path, "w", encoding="utf8").write(src)
            if rc != 0:
                caught += 1
                msg = next((l.split("AssertionError")[-1].strip()[:92]
                            for l in out.splitlines() if "AssertionError" in l), "")
                print(f"  caught {name:32} {msg}")
            else:
                survived += 1; problems.append((name, "SURVIVED"))
                print(f"  SURVIVED {name}")
    finally:
        for f, s in backups.items():
            open(f, "w", encoding="utf8").write(s)
    rc, _ = run()
    print(f"\nmutants {len(MUTANTS)}  caught {caught}  survived {survived}  no-ops {noop}")
    print(f"restored baseline: {'pass' if rc == 0 else 'FAIL'}")
    for n, w in problems:
        print(f"  !! {n}: {w}")
    return 0 if survived == 0 and noop == 0 and rc == 0 and not problems else 1


if __name__ == "__main__":
    sys.exit(main())
