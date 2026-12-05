"""W39 / РЕД.111 — mutation testing.

Every mutant restores a way the defect can come back. The guard must fail on
each one. A mutant that survives means the guard is decorative.
"""
import json, re, subprocess, shutil, sys
from pathlib import Path

ROOT = Path("/home/user/DeepMovieReview")
VIEW = ROOT / "src/components/film-modules/module-components.tsx"
CSS = ROOT / "src/styles/modules/analysis.css"
BACKUP = {VIEW: VIEW.read_text(), CSS: CSS.read_text()}

OL_BLOCK = '''      {module.sources.length > 0 ? (
        <ol className="filmSourceList">
          {module.sources.map((source) => (
            <li key={source.id}>
              <span className="microLabel">{sourceKindLabels[source.kind]}{source.researchRole ? ` · ${researchSourceRoleLabels[source.researchRole]}` : ""}</span>
              <div>
                {source.href ? <a href={source.href}>{source.label}</a> : <strong>{source.label}</strong>}
                {source.locator ? <p>{source.locator}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}'''

UNGUARDED = '''      <ol className="filmSourceList">
        {module.sources.map((source) => (
          <li key={source.id}>
            <span className="microLabel">{sourceKindLabels[source.kind]}{source.researchRole ? ` · ${researchSourceRoleLabels[source.researchRole]}` : ""}</span>
            <div>
              {source.href ? <a href={source.href}>{source.label}</a> : <strong>{source.label}</strong>}
              {source.locator ? <p>{source.locator}</p> : null}
            </div>
          </li>
        ))}
      </ol>'''


def sub_view(old, new):
    def f():
        t = BACKUP[VIEW]
        assert old in t, f"anchor missing: {old[:60]}"
        VIEW.write_text(t.replace(old, new, 1))
    return f


def sub_css(old, new):
    def f():
        t = BACKUP[CSS]
        assert old in t, f"css anchor missing: {old[:60]}"
        CSS.write_text(t.replace(old, new, 1))
    return f


MUTANTS = [
    ("M01 guard removed entirely (the original defect)",
     sub_view(OL_BLOCK, UNGUARDED)),
    ("M02 guard inverted: >= 0 is always true",
     sub_view("module.sources.length > 0 ?", "module.sources.length >= 0 ?")),
    ("M03 guard tests the wrong collection (hiddenSourceCount)",
     sub_view("module.sources.length > 0 ?", "module.hiddenSourceCount !== undefined ?")),
    ("M04 off-by-one: > -1 always true",
     sub_view("module.sources.length > 0 ?", "module.sources.length > -1 ?")),
    ("M05 empty branch renders an empty fragment instead of null",
     sub_view("</ol>\n      ) : null}", "</ol>\n      ) : <></>}")),
    ("M06 empty branch renders an empty ol (landmark survives)",
     sub_view("</ol>\n      ) : null}", '</ol>\n      ) : <ol className="filmSourceList" />}')),
    ("M07 guard dropped but list kept (ternary head removed)",
     sub_view("{module.sources.length > 0 ? (\n        <ol", "{true ? (\n        <ol")),
    ("M08 list maps a different array than the one tested",
     sub_view("{module.sources.map((source) => (", "{(module.sources ?? []).concat([]).map((source) => (")),
    ("M09 CSS :empty patch instead of removing the element",
     lambda: (sub_view(OL_BLOCK, UNGUARDED)(),
              CSS.write_text(BACKUP[CSS] + "\n.filmSourceList:empty { display: none; }\n"))),
    ("M10 separator stripped from the list (populated lists lose their rule)",
     sub_css(".filmSourceList {\n  list-style: none;\n  padding: 0;\n  margin: clamp(2rem, 5vw, 4rem) 0 0;\n  border-top: 1px solid var(--stroke-default);\n}",
             ".filmSourceList {\n  list-style: none;\n  padding: 0;\n  margin: clamp(2rem, 5vw, 4rem) 0 0;\n}")),
    ("M11 guard present but ol className renamed (rule escapes the owner)",
     sub_view('<ol className="filmSourceList">', '<ol className="filmSourceListX">')),
    ("M12 guard uses a truthy object check that is always true",
     sub_view("module.sources.length > 0 ?", "module.sources ? ")),
]

TEST_NAME = "a source list that hides every source prints no separator"


def run_guard():
    p = subprocess.run(
        ["npx", "tsx", "--test", "--test-name-pattern", TEST_NAME, "tests/regression.test.ts"],
        cwd=ROOT, capture_output=True, text=True, timeout=600)
    out = p.stdout + p.stderr
    m = re.search(r"^# fail (\d+)|^ℹ fail (\d+)", out, re.M)
    fails = int(next(g for g in m.groups() if g is not None)) if m else None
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
            print(f"  {name}: ANCHOR FAIL {e}")
            results.append({"mutant": name, "killed": False, "error": str(e)})
            continue
        rc, fails, out = run_guard()
        killed = rc != 0 or (fails or 0) > 0
        reason = ""
        if killed:
            m = re.search(r"AssertionError[^\n]*\n?\s*(?:message:)?\s*([^\n]+)", out)
            reason = (m.group(1).strip() if m else "")[:150]
        print(f"  {'KILLED ' if killed else 'SURVIVED'} {name}" + (f"  :: {reason}" if reason else ""))
        results.append({"mutant": name, "killed": killed, "exit": rc, "fails": fails, "reason": reason})
    restore()
    rc, fails, _ = run_guard()
    print(f"\nRESTORED: exit={rc} fails={fails}")
    killed = sum(1 for r in results if r["killed"])
    print(f"MUTATION SCORE: {killed}/{len(results)}")
    json.dump({"baseline": "pass", "killed": killed, "total": len(results), "results": results},
              open("/tmp/w39/mutation.json", "w"), ensure_ascii=False, indent=1)
