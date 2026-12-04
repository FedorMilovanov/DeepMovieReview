"""РЕД.108 — mutation proof for the record guard.

A guard that passes on the shipped file proves nothing until it is shown to fail
on every way the carrier could rot. Each mutant edits the real product file, runs
the real suite, and must be CAUGHT. A mutant that survives is a hole in the guard;
a mutant that changes nothing is a no-op and is reported separately, because a
no-op inflates the score without testing anything.
"""
import subprocess, sys, os, shutil

ROOT = "/home/user/DeepMovieReview"
CSS = f"{ROOT}/src/styles/shell/paper-breaks.css"
FOLIO = f"{ROOT}/src/styles/shell/paper-folio.css"
LAYOUT = f"{ROOT}/src/app/layout.tsx"
PAPER = f"{ROOT}/src/styles/shell/paper.css"

CELLS = """  html body .appShell :where(.filmSourceList) > li > * {
    break-inside: avoid;
    page-break-inside: avoid;
  }"""

MUTANTS = [
    # --- the five families, one at a time ---
    ("drop claims family", CSS, "  html body .appShell :where(.productionParagraphClaims) li,\n", ""),
    ("drop timeline family", CSS, "  html body .appShell :where(.productionTimeline) li,\n", ""),
    ("drop myth family", CSS, "  html body .appShell :where(.productionMyth),\n", ""),
    ("drop lens family", CSS, "  html body .appShell :where(.sceneLensDetails) li,\n", ""),
    ("drop source family", CSS, "  html body .appShell :where(.filmSourceList) > li {", "  html body .appShell :where(.sceneLensDetails) li {"),
    # --- the cell rule: the declaration that closes the last cut ---
    ("delete cell rule", CSS, CELLS, ""),
    ("cells avoid->auto", CSS, CELLS, CELLS.replace("break-inside: avoid", "break-inside: auto")),
    ("cells drop legacy", CSS, CELLS, CELLS.replace("    page-break-inside: avoid;\n", "")),
    ("cells narrowed to div", CSS, ":where(.filmSourceList) > li > *", ":where(.filmSourceList) > li > div"),
    ("cells narrowed to span", CSS, ":where(.filmSourceList) > li > *", ":where(.filmSourceList) > li > span"),
    ("cells->grandchildren", CSS, ":where(.filmSourceList) > li > *", ":where(.filmSourceList) > li > * > *"),
    # --- layout hacks that were measured and rejected ---
    ("blockify source row", CSS, ":where(.filmSourceList) > li {\n    break-inside: avoid;", ":where(.filmSourceList) > li {\n    display: block;\n    break-inside: avoid;"),
    ("blockify myth", CSS, ":where(.productionMyth),", ":where(.productionMyth),\n  html body .appShell :where(.unusedProbe) {\n    display: block;\n  }\n  html body .appShell :where(.placeholderNever)"),
    ("float the claims", CSS, ":where(.productionParagraphClaims) li,\n", ":where(.productionParagraphClaims) li,\n  html body .appShell :where(.floatProbe) {\n    float: left;\n  }\n  html body .appShell :where(.neverMatch)"),
    ("overflow hidden on cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "overflow: hidden;\n    break-inside: avoid;")),
    ("font-size hack on cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "font-size: 0;\n    break-inside: avoid;")),
    ("height cap on cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "height: 40mm;\n    break-inside: avoid;")),
    ("hide cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "visibility: hidden;\n    break-inside: avoid;")),
    ("content-visibility on cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "content-visibility: auto;\n    break-inside: avoid;")),
    ("important on cells", CSS, CELLS, CELLS.replace("break-inside: avoid;", "break-inside: avoid !important;")),
    # --- scope and specificity ---
    ("unscope claims", CSS, "  html body .appShell :where(.productionParagraphClaims) li,", "  .productionParagraphClaims li,"),
    ("unscope cells", CSS, "  html body .appShell :where(.filmSourceList) > li > *", "  .filmSourceList > li > *"),
    # --- the methodology list must stay unwrapped ---
    ("wrap lens list", CSS, "  html body .appShell :where(.productionParagraphClaims) li,", "  html body .appShell :where(.methodologyLensList),\n  html body .appShell :where(.productionParagraphClaims) li,"),
    # --- РЕД.103's label rule may not be undone ---
    ("reset label break-after", CSS, CELLS, CELLS + "\n  html body .appShell :where(.filmSourceList) .microLabel {\n    break-after: auto;\n  }"),
    # --- the upstream rule the methodology argument rests on ---
    ("paper loses card avoid", PAPER, ":where(article, li, .filmRow, .sixLensCard) {\n    break-inside: avoid;", ":where(article, li, .filmRow, .sixLensCard) {\n    break-inside: auto;"),
    ("paper card scope widened", PAPER, "html body:not(:has(.articleShell)) .appShell :where(article, li, .filmRow, .sixLensCard)", "html body .appShell :where(article, li, .filmRow, .sixLensCard)"),
    # --- import discipline ---
    ("drop import", LAYOUT, 'import "../styles/shell/paper-breaks.css";\n', ""),
    ("duplicate import", LAYOUT, 'import "../styles/shell/paper-breaks.css";', 'import "../styles/shell/paper-breaks.css";\nimport "../styles/shell/paper-breaks.css";'),
    # --- wrong break axis, and rules leaking out of the print block ---
    ("cells break-before instead", CSS, CELLS, CELLS.replace("break-inside: avoid", "break-before: avoid")),
    ("cells break-after instead", CSS, CELLS, CELLS.replace("break-inside: avoid", "break-after: avoid")),
    ("record rule outside print", CSS, "@media print {", "html body .appShell :where(.productionTimeline) li {\n    break-inside: avoid;\n  }\n\n@media print {"),
    ("cells to screen block", CSS, CELLS, "@media screen {\n  html body .appShell :where(.filmSourceList) > li > * {\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }\n}"),
    # --- the folio ink is guarded; its prose comment is not, and is verified by
    #     measurement instead (#404040 on #fff = 10.37:1) ---
    ("folio ink lightened", FOLIO, "color: #404040;", "color: #767676;"),
]


def run():
    p = subprocess.run(
        ["node", "--experimental-strip-types", "scripts/run-regression-tests.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=900,
    )
    return p.returncode, p.stdout + p.stderr


def main():
    backups = {}
    for f in (CSS, FOLIO, LAYOUT, PAPER):
        backups[f] = open(f, encoding="utf8").read()
    base_rc, base_out = run()
    if base_rc != 0:
        print("BASELINE FAILS — aborting")
        print(base_out[-2000:])
        return 1
    print("baseline: pass\n")
    caught = survived = noop = 0
    fails = []
    try:
        for name, path, old, new in MUTANTS:
            src = backups[path]
            n = src.count(old)
            if n != 1:
                print(f"  SKIP  {name}: anchor occurs {n} times")
                fails.append((name, f"anchor x{n}"))
                continue
            mutated = src.replace(old, new, 1)
            if mutated == src:
                noop += 1
                print(f"  NOOP  {name}")
                continue
            open(path, "w", encoding="utf8").write(mutated)
            rc, out = run()
            open(path, "w", encoding="utf8").write(src)
            if rc != 0:
                caught += 1
                msg = ""
                for line in out.splitlines():
                    if "AssertionError" in line:
                        msg = line.split("AssertionError")[-1].strip()[:96]
                        break
                print(f"  caught {name:32} {msg}")
            else:
                survived += 1
                fails.append((name, "SURVIVED"))
                print(f"  SURVIVED {name}")
    finally:
        for f, s in backups.items():
            open(f, "w", encoding="utf8").write(s)
    rc, _ = run()
    print(f"\nmutants {len(MUTANTS)}  caught {caught}  survived {survived}  no-ops {noop}")
    print(f"restored baseline: {'pass' if rc == 0 else 'FAIL'}")
    for n, why in fails:
        print(f"  !! {n}: {why}")
    return 0 if survived == 0 and noop == 0 and rc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
