"""W40 / РЕД.112 — mutation testing.

Each mutant restores a way the height->width transfer can come back. The guard
must fail on every one.
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path("/home/user/DeepMovieReview")
CSS = ROOT / "src/components/labs/living-frame-lab.module.css"
HERO = ROOT / "src/styles/home/hero.css"
BACKUP = {CSS: CSS.read_text(), HERO: HERO.read_text()}

TEST_NAME = "the living frame fills its track instead of inventing a width from its height floor"


def sub(path, old, new, count=1):
    def f():
        t = BACKUP[path]
        assert old in t, f"anchor missing in {path.name}: {old[:70]}"
        path.write_text(t.replace(old, new, count))
    return f


BASE_BLOCK = """  width: 100%;
  min-width: 0;
  border: 1px solid var(--stroke-strong);
  background: #050505;"""

MUTANTS = [
    ("M01 width declaration removed (the original defect)",
     sub(CSS, BASE_BLOCK, """  min-width: 0;
  border: 1px solid var(--stroke-strong);
  background: #050505;""")),
    ("M02 width:auto restored explicitly",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  width: auto;\n  min-width: 0;")),
    ("M03 min-width:auto reopens the automatic minimum",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  width: 100%;\n  min-width: auto;")),
    ("M04 min-width removed",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  width: 100%;")),
    ("M05 width moved into the narrow breakpoint only (721-787 band left transferring)",
     lambda: CSS.write_text(
         BACKUP[CSS]
         .replace(BASE_BLOCK, "  min-width: 0;\n  border: 1px solid var(--stroke-strong);\n  background: #050505;", 1)
         .replace(".frame { aspect-ratio: 4 / 3; min-height: 390px; }",
                  ".frame { aspect-ratio: 4 / 3; min-height: 390px; width: 100%; }", 1))),
    ("M06 height floor deleted instead of pinning the width",
     sub(CSS, "  aspect-ratio: 2.39 / 1;\n  min-height: 310px;", "  aspect-ratio: 2.39 / 1;")),
    ("M07 narrow height floor deleted",
     sub(CSS, ".frame { aspect-ratio: 4 / 3; min-height: 390px; }",
         ".frame { aspect-ratio: 4 / 3; }")),
    ("M08 base crop changed (owner's 2.39:1 lost)",
     sub(CSS, "  aspect-ratio: 2.39 / 1;\n  min-height: 310px;", "  aspect-ratio: 16 / 9;\n  min-height: 310px;")),
    ("M09 width pinned but as a fixed px size, not the track",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  width: 520px;\n  min-width: 0;")),
    ("M10 max-width:none leaves the box unbounded",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  width: 100%;\n  min-width: 0;\n  max-width: none;")),
    ("M11 inline-size:auto reintroduced in a later rule",
     lambda: CSS.write_text(BACKUP[CSS] + "\n.frame { inline-size: auto; }\n")),
    ("M12 the sibling convention in hero.css is dropped (frames drift apart)",
     sub(HERO, "  width: 100%;\n  min-width: 0;", "  min-width: 0;")),
    ("M13 narrow crop override removed entirely",
     sub(CSS, ".frame { aspect-ratio: 4 / 3; min-height: 390px; }", "")),
    ("M14 width declaration hidden inside a comment (assert declarations, not text)",
     sub(CSS, "  width: 100%;\n  min-width: 0;", "  /* width: 100%; */\n  min-width: 0;")),
]


def run_guard():
    p = subprocess.run(
        ["npx", "tsx", "--test", "--test-name-pattern", TEST_NAME, "tests/regression.test.ts"],
        cwd=ROOT, capture_output=True, text=True, timeout=600)
    out = p.stdout + p.stderr
    m = re.search(r"^ℹ fail (\d+)", out, re.M)
    fails = int(m.group(1)) if m else None
    return p.returncode, fails, out


def restore():
    for path, text in BACKUP.items():
        path.write_text(text)


if __name__ == "__main__":
    restore()
    rc, fails, out = run_guard()
    print(f"BASELINE: exit={rc} fails={fails} (must be 0)")
    assert rc == 0 and fails == 0, out[-3000:]

    results = []
    for name, apply in MUTANTS:
        restore()
        try:
            apply()
        except AssertionError as e:
            print(f"  ANCHOR FAIL {name}: {e}")
            results.append({"mutant": name, "killed": False, "error": str(e)})
            continue
        rc, fails, out = run_guard()
        killed = rc != 0 or (fails or 0) > 0
        msg = ""
        m = re.search(r"AssertionError \[ERR_ASSERTION\]: ([^\n]+)", out)
        if m:
            msg = m.group(1)[:160]
        print(f"  {'KILLED  ' if killed else 'SURVIVED'} {name}" + (f"  :: {msg}" if msg else ""))
        results.append({"mutant": name, "killed": killed, "exit": rc, "fails": fails, "message": msg})
    restore()
    rc, fails, _ = run_guard()
    print(f"\nRESTORED: exit={rc} fails={fails}")
    killed = sum(1 for r in results if r["killed"])
    print(f"MUTATION SCORE: {killed}/{len(results)}")
    json.dump({"baseline": "pass", "killed": killed, "total": len(results), "results": results},
              open("/tmp/w40/mutation.json", "w"), ensure_ascii=False, indent=1)
