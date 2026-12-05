"""W41 — mutation proof. Each mutant is a plausible wrong edit to the carrier or
to the exemption that the guard relies on. A mutant is KILLED only if the РЕД.113
guard itself fails; a build break or a different test failing does not count.
"""
import subprocess, pathlib, shutil, sys, re

ROOT = pathlib.Path("/home/user/DeepMovieReview")
CSS = ROOT / "src/components/labs/six-lenses-lab.module.css"
GUARD = "the six-lenses diagram scales its height floor with the type it carries"
ORIG = CSS.read_text()
BAK = pathlib.Path("/tmp/w41/carrier-orig.css")
BAK.write_text(ORIG)

MUTANTS = [
    ("base floor back to px",        "min-height: 38.75rem;", "min-height: 620px;"),
    ("base floor wrong rem value",   "min-height: 38.75rem;", "min-height: 30rem;"),
    ("base floor right number, px",  "min-height: 38.75rem;", "min-height: 38.75px;"),
    ("base floor dropped",           "min-height: 38.75rem;", ""),
    ("base floor 40rem (not 620px)", "min-height: 38.75rem;", "min-height: 40rem;"),
    ("base clip removed",            "  overflow: hidden;\n  min-height: 38.75rem;", "  overflow: visible;\n  min-height: 38.75rem;"),
    ("base isolation removed",       "  isolation: isolate;\n  overflow: hidden;", "  overflow: hidden;"),
    ("narrow floor back to px",      ".frame { min-height: 35rem; }", ".frame { min-height: 560px; }"),
    ("narrow floor too small",       ".frame { min-height: 35rem; }", ".frame { min-height: 25rem; }"),
    ("narrow floor dropped",         ".frame { min-height: 35rem; }", ".frame { }"),
    ("narrow floor equals base",     ".frame { min-height: 35rem; }", ".frame { min-height: 38.75rem; }"),
    ("phone floor becomes diseased", ".frame { min-height: 470px; }", ".frame { min-height: 560px; }"),
    ("phone text unhidden",          "  .annotation > div {\n    display: none;\n  }", "  .annotation > div {\n    display: block;\n  }"),
    ("annotation back in flow",      ".annotation {\n  position: absolute;", ".annotation {\n  position: static;"),
]


def run_guard():
    p = subprocess.run(["node", "scripts/run-regression-tests.mjs"],
                       cwd=ROOT, capture_output=True, text=True, timeout=900)
    text = p.stdout + p.stderr
    failing = GUARD in text.split("failing tests:")[-1] if "failing tests:" in text else False
    return p.returncode, failing, text


try:
    rc, failing, text = run_guard()
    print(f"pristine: exit={rc} guard-failing={failing}")
    if rc != 0:
        print("PRISTINE IS RED — aborting"); sys.exit(1)
    killed = 0
    for name, old, new in MUTANTS:
        if old not in ORIG:
            print(f"  SKIP  {name}: anchor not found"); continue
        CSS.write_text(ORIG.replace(old, new, 1))
        rc, failing, text = run_guard()
        status = "KILLED" if failing else "SURVIVED"
        if failing:
            killed += 1
        print(f"  {status:8} {name}  (exit={rc})")
        if not failing:
            m = re.search(r"failing tests:([\s\S]{0,400})", text)
            print("      ", (m.group(1).strip()[:200] if m else "no failing section"))
    print(f"\nMUTANTS KILLED: {killed}/{len(MUTANTS)}")
finally:
    CSS.write_text(ORIG)
    print("carrier restored:", CSS.read_text() == ORIG)
