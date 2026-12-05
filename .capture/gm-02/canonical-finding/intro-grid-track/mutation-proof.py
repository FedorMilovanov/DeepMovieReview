"""W42 — mutation proof. A mutant is KILLED only if the РЕД.114 guard itself
fails; a build break or a different test failing does not count. Mutants are
spread across all six carriers so the guard's family coverage is tested too.
"""
import subprocess, pathlib, sys, re

ROOT = pathlib.Path("/home/user/DeepMovieReview")
LABS = ROOT / "src/components/labs"
GUARD = "a lab intro grid takes its track from the container, not from the longest word"

FILES = ["six-lenses-lab.module.css", "moral-lens-lab.module.css",
         "relationship-observatory-lab.module.css", "living-frame-lab.module.css",
         "narrative-permission-lab.module.css", "scene-autopsy-lab.module.css"]
ORIG = {f: (LABS / f).read_text() for f in FILES}

MUTANTS = [
    ("six-lenses: bare 1fr keeps the min-content floor", "six-lenses-lab.module.css",
     "grid-template-columns: minmax(0, 1fr);", "grid-template-columns: 1fr;"),
    ("six-lenses: track declaration dropped", "six-lenses-lab.module.css",
     "  grid-template-columns: minmax(0, 1fr);\n", ""),
    ("six-lenses: back to an auto track", "six-lenses-lab.module.css",
     "grid-template-columns: minmax(0, 1fr);", "grid-template-columns: auto;"),
    ("six-lenses: minmax(min-content, 1fr)", "six-lenses-lab.module.css",
     "grid-template-columns: minmax(0, 1fr);", "grid-template-columns: minmax(min-content, 1fr);"),
    ("six-lenses: minmax(auto, 1fr)", "six-lenses-lab.module.css",
     "grid-template-columns: minmax(0, 1fr);", "grid-template-columns: minmax(auto, 1fr);"),
    ("six-lenses: overflow-wrap dropped", "six-lenses-lab.module.css",
     "  overflow-wrap: break-word;\n", ""),
    ("six-lenses: overflow-wrap normal", "six-lenses-lab.module.css",
     "overflow-wrap: break-word;", "overflow-wrap: normal;"),
    ("six-lenses: container loses its definite width", "six-lenses-lab.module.css",
     ".intro,\n.experience,\n.rules {", ".experience,\n.rules {"),
    ("six-lenses: intro stops being a grid", "six-lenses-lab.module.css",
     ".intro {\n  display: grid;", ".intro {\n  display: block;"),
    ("moral-lens: bare 1fr (other carrier)", "moral-lens-lab.module.css",
     "grid-template-columns: minmax(0, 1fr);", "grid-template-columns: 1fr;"),
    ("observatory: overflow-wrap dropped (other carrier)", "relationship-observatory-lab.module.css",
     "  overflow-wrap: break-word;\n", ""),
    ("living-frame: track dropped (other carrier)", "living-frame-lab.module.css",
     "  grid-template-columns: minmax(0, 1fr);\n", ""),
    ("narrative: heading forced nowrap", "narrative-permission-lab.module.css",
     ".intro h1 {", ".intro h1 {\n  white-space: nowrap;"),
    ("scene-autopsy: whole .intro rule removed (family shrinks)", "scene-autopsy-lab.module.css",
     ".intro {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  overflow-wrap: break-word;\n  gap: 1.25rem;\n  padding-bottom: clamp(3.5rem, 8vw, 7rem);\n}", ""),
]


def restore():
    for f, t in ORIG.items():
        (LABS / f).write_text(t)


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
    for name, f, old, new in MUTANTS:
        src = ORIG[f]
        if old not in src:
            print(f"  SKIP     {name}: anchor not found"); continue
        restore()
        (LABS / f).write_text(src.replace(old, new, 1))
        rc, failing, text = run_guard()
        status = "KILLED" if failing else "SURVIVED"
        if failing:
            killed += 1
        print(f"  {status:8} {name}  (exit={rc})")
        if not failing:
            m = re.search(r"failing tests:([\s\S]{0,300})", text)
            print("      ", (m.group(1).strip()[:180] if m else "no failing section"))
    print(f"\nMUTANTS KILLED: {killed}/{len(MUTANTS)}")
finally:
    restore()
    print("carriers restored:", all((LABS / f).read_text() == t for f, t in ORIG.items()))
