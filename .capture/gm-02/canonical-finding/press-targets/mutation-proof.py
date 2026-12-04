"""РЕД.105 — mutation proof for the press-area guard.

Every mutant is a change a future editor could plausibly make: a weaker padding,
a shorthand that moves pixels, the rejected overlay, a ring compensation, a
prose selector, a lost exclusion, an import in the wrong place. Each must be
caught by the guard, and each must actually change the file (no no-ops).
"""
import json, re, shutil, subprocess, os

ROOT = "/tmp/dmr-w33fix"
CSS = f"{ROOT}/src/styles/shell/press-targets.css"
LAYOUT = f"{ROOT}/src/app/layout.tsx"
PROD = f"{ROOT}/src/styles/article/production.css"
TEST = "screen: a standalone action link owns the rectangle it paints"
ORIG = {p: open(p).read() for p in (CSS, LAYOUT, PROD)}

SEL_A = "html body .appShell :where(.productionSourceEntry) > a"
SEL_B = "html body .appShell a:where(.microLabel):not(:where(.articleHeaderLinks a))"


def sub(path, old, new, count=1):
    def go():
        s = ORIG[path]
        assert s.count(old) == count, (path, old[:40], s.count(old))
        return s.replace(old, new)
    return [(path, go)]


def whole(path, text):
    return [(path, lambda: text)]


M = []
M.append(("M1 sheet emptied", whole(CSS, "")))
M.append(("M2 screen wrapper removed", whole(CSS, ORIG[CSS].replace("@media screen {", "").rstrip()[:-1])))
M.append(("M3 print instead of screen", sub(CSS, "@media screen {", "@media print {")))
M.append(("M4 five pixels (the seam)", sub(CSS, "padding-block: 6px;", "padding-block: 5px;")))
M.append(("M5 four pixels", sub(CSS, "padding-block: 6px;", "padding-block: 4px;")))
M.append(("M6 zero padding", sub(CSS, "padding-block: 6px;", "padding-block: 0px;")))
M.append(("M7 padding removed", sub(CSS, "    padding-block: 6px;\n", "")))
M.append(("M8 padding shorthand", sub(CSS, "padding-block: 6px;", "padding: 6px;")))
M.append(("M9 horizontal padding added", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    padding-inline: 6px;")))
M.append(("M10 inline-block", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    display: inline-block;")))
M.append(("M11 relative positioning", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    position: relative;")))
M.append(("M12 the rejected overlay", sub(CSS, "    padding-block: 6px;\n  }",
                                          "    padding-block: 6px;\n  }\n\n  " + SEL_A + "::after {\n    content: \"\";\n    position: absolute;\n    inset-block: -6px;\n  }")))
M.append(("M13 ring compensation", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    outline-offset: calc(var(--focus-offset) - 6px);")))
M.append(("M14 ring suppressed", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    outline: none;")))
M.append(("M15 min-height instead", sub(CSS, "padding-block: 6px;", "min-height: 24px;")))
M.append(("M16 line-height changed", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    line-height: 1.6;")))
M.append(("M17 negative margin", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    margin-block: -6px;")))
M.append(("M18 header exclusion lost", sub(CSS, ":not(:where(.articleHeaderLinks a))", "")))
M.append(("M19 nav family lost", sub(CSS, ",\n  " + SEL_B, "")))
M.append(("M20 source family lost", sub(CSS, SEL_A + ",\n  ", "")))
M.append(("M21 prose selector added", sub(CSS, SEL_A + ",", SEL_A + ",\n  html body .appShell :where(.productionSourceEntry) p a,")))
M.append(("M22 blanket anchor selector", sub(CSS, SEL_A, "html body .appShell a")))
M.append(("M23 forced cascade", sub(CSS, "padding-block: 6px;", "padding-block: 6px !important;")))
M.append(("M24 state-dependent scope", sub(CSS, ":where(.productionSourceEntry) > a", ":where(.productionSourceEntry):has(a:focus) > a")))
M.append(("M25 split into two rules", sub(CSS, SEL_A + ",\n  " + SEL_B + " {\n    padding-block: 6px;\n  }",
                                          SEL_A + " {\n    padding-block: 6px;\n  }\n\n  " + SEL_B + " {\n    padding-block: 6px;\n  }")))
M.append(("M26 import removed", sub(LAYOUT, 'import "../styles/shell/press-targets.css";\n', "")))
M.append(("M27 import after the paper tail", sub(LAYOUT, 'import "../styles/shell/press-targets.css";\n', "")))
M.append(("M28 screen carrier edited", sub(PROD, ".productionSourceEntry a {\n  color: var(--ink-4);",
                                           ".productionSourceEntry a {\n  padding-block: 6px;\n  color: var(--ink-4);")))
M.append(("M29 header target weakened", sub(PROD, "  min-height: 2.75rem;\n", "")))
M.append(("M30 header padding changed", sub(PROD, "  padding-block: var(--space-2);\n", "  padding-block: 6px;\n")))
M.append(("M31 content property", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    content: \"\";")))
M.append(("M32 inset property", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    inset-block: -6px;")))
M.append(("M33 fixed height", sub(CSS, "padding-block: 6px;", "padding-block: 6px;\n    height: 26px;")))
M.append(("M34 one-sided padding", sub(CSS, "padding-block: 6px;", "padding-block-start: 6px;")))

# M27 needs the import re-inserted inside the paper tail
def m27():
    s = ORIG[LAYOUT].replace('import "../styles/shell/press-targets.css";\n', "")
    anchor = 'import "../styles/shell/paper-reel.css";\n'
    if anchor not in s:
        anchor = 'import "../styles/shell/paper.css";\n'
    assert anchor in s
    return s.replace(anchor, anchor + 'import "../styles/shell/press-targets.css";\n')
M[26] = ("M27 import after the paper tail", [(LAYOUT, m27)])


def restore():
    for p, s in ORIG.items():
        open(p, "w").write(s)


def run():
    r = subprocess.run(["node", "--experimental-strip-types", "scripts/run-regression-tests.mjs"],
                       cwd=ROOT, capture_output=True, text=True)
    out = r.stdout + r.stderr
    fails = re.findall(r"✖ (.+?) \(", out) or re.findall(r"not ok \d+ - (.+)", out)
    m = re.search(r"^ℹ fail (\d+)", out, re.M)
    return int(m.group(1)) if m else -1, fails


rows = []
for name, edits in M:
    restore()
    changed = False
    for path, fn in edits:
        new = fn()
        if new != ORIG[path]:
            changed = True
        open(path, "w").write(new)
    if not changed:
        rows.append({"mutation": name, "noop": True, "failCount": -1, "failed": []})
        print(f"{name:36} NO-OP")
        continue
    n, fails = run()
    caught = any(TEST in f for f in fails)
    rows.append({"mutation": name, "failCount": n, "caught": caught, "failed": fails[:4]})
    print(f"{name:36} fails {n:3}  caught {caught}")
restore()
n, fails = run()
rows.append({"restored": {"fail": n, "failed": fails[:4]}})
print("restored fail count:", n)
json.dump(rows, open("/tmp/w33/mutations.json", "w"), ensure_ascii=False, indent=1)
caught = sum(1 for r in rows if r.get("caught"))
noops = sum(1 for r in rows if r.get("noop"))
print(f"mutants {len(M)}  caught {caught}  no-ops {noops}")
