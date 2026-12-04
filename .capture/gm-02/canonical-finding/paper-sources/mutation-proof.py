"""РЕД.106 — mutation proof for the printed-address guard.

Each mutant is a change a later editor could plausibly make: the comma-list trap
that silently covered 13 of 121 citations, a host-only or hand-written address, a
carrier that shrank or hid the ink, a lost family, a label that splits again, an
import in the wrong place, a screen carrier edited, a relative href in the data.
Every one must be caught by the guard, and none may be a no-op.
"""
import json, re, subprocess

ROOT = "/tmp/dmr-w34fix"
CSS = f"{ROOT}/src/styles/shell/paper-sources.css"
LAYOUT = f"{ROOT}/src/app/layout.tsx"
ANALYSIS = f"{ROOT}/src/styles/modules/analysis.css"
PROD = f"{ROOT}/src/styles/article/production.css"
DATA = f"{ROOT}/src/data/films/the-truman-show-production-sources.ts"
TEST = "print: a cited source prints the address it points at"
ORIG = {p: open(p).read() for p in (CSS, LAYOUT, ANALYSIS, PROD, DATA)}

A = "html body .appShell :where(.productionSourceEntry) > a::after"
B = "html body .appShell :where(.filmSourceList) a::after"
LABEL = "html body .appShell :where(.productionSourceGroup) > :where(.microLabel)"
IMPORT = 'import "../styles/shell/paper-sources.css";\n'


def sub(path, old, new, count=1):
    def go():
        s = ORIG[path]
        assert s.count(old) == count, (path, old[:50], s.count(old))
        return s.replace(old, new)
    return [(path, go)]


def whole(path, text):
    return [(path, lambda: text)]


M = []
M.append(("M1 sheet emptied", whole(CSS, "")))
M.append(("M2 print wrapper removed", whole(CSS, ORIG[CSS].replace("@media print {", "").rstrip()[:-1])))
M.append(("M3 screen instead of print", sub(CSS, "@media print {", "@media screen {")))
M.append(("M4 the comma-list trap", sub(CSS, A + ",\n  " + B, A.replace("::after", "") + ",\n  " + B)))
M.append(("M5 pseudo dropped from both", sub(CSS, "::after", "", 2)))
M.append(("M6 publisher instead of address", sub(CSS, 'content: " — " attr(href);', 'content: " — источник";')))
M.append(("M7 attr(data-url)", sub(CSS, 'content: " — " attr(href);', 'content: " — " attr(data-url);')))
M.append(("M8 hand-written address", sub(CSS, 'content: " — " attr(href);', 'content: " — https://example.com";')))
M.append(("M9 content removed", sub(CSS, '    content: " — " attr(href);\n', "")))
M.append(("M10 word-break removed", sub(CSS, "    word-break: break-all;\n", "")))
M.append(("M11 word-break normal", sub(CSS, "word-break: break-all;", "word-break: normal;")))
M.append(("M12 overflow-wrap removed", sub(CSS, "    overflow-wrap: anywhere;\n", "")))
M.append(("M13 overflow-wrap normal", sub(CSS, "overflow-wrap: anywhere;", "overflow-wrap: normal;")))
M.append(("M14 nowrap", sub(CSS, "    word-break: break-all;", "    white-space: nowrap;\n    word-break: break-all;")))
M.append(("M15 block carrier (rejected)", sub(CSS, "    word-break: break-all;", "    display: block;\n    word-break: break-all;")))
M.append(("M16 smaller ink (rejected)", sub(CSS, "    word-break: break-all;", "    font-size: 8pt;\n    word-break: break-all;")))
M.append(("M17 recoloured ink", sub(CSS, "    word-break: break-all;", "    color: #666;\n    word-break: break-all;")))
M.append(("M18 margin added", sub(CSS, "    word-break: break-all;", "    margin-inline-start: 4px;\n    word-break: break-all;")))
M.append(("M19 padding added", sub(CSS, "    word-break: break-all;", "    padding-block: 2px;\n    word-break: break-all;")))
M.append(("M20 absolute positioning", sub(CSS, "    word-break: break-all;", "    position: absolute;\n    word-break: break-all;")))
M.append(("M21 hidden ink", sub(CSS, "    word-break: break-all;", "    visibility: hidden;\n    word-break: break-all;")))
M.append(("M22 content-visibility", sub(CSS, "    word-break: break-all;", "    content-visibility: hidden;\n    word-break: break-all;")))
M.append(("M23 underline stripped", sub(CSS, "    word-break: break-all;", "    text-decoration: none;\n    word-break: break-all;")))
M.append(("M24 register family lost", sub(CSS, "  " + A + ",\n", "")))
M.append(("M25 bibliography family lost", sub(CSS, ",\n  " + B, "")))
M.append(("M26 blanket anchor selector", sub(CSS, A, "html body .appShell a::after")))
M.append(("M27 prose selector added", sub(CSS, A + ",", A + ",\n  html body .appShell :where(.productionSourceEntry) p a::after,")))
M.append(("M28 label rule removed", sub(CSS, "\n  " + LABEL + " {\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }\n", "")))
M.append(("M29 label break-inside auto", sub(CSS, "    break-inside: avoid;", "    break-inside: auto;")))
M.append(("M30 break-inside removed", sub(CSS, "    break-inside: avoid;\n", "")))
M.append(("M31 legacy alias removed", sub(CSS, "    page-break-inside: avoid;\n", "")))
M.append(("M32 break-after instead", sub(CSS, "    break-inside: avoid;\n    page-break-inside: avoid;", "    break-after: avoid;")))
M.append(("M33 label scope widened", sub(CSS, LABEL, "html body .appShell :where(.microLabel)")))
M.append(("M34 forced cascade", sub(CSS, "attr(href);", "attr(href) !important;")))
M.append(("M35 import removed", sub(LAYOUT, IMPORT, "")))


def misplaced(anchor):
    def go():
        s = ORIG[LAYOUT].replace(IMPORT, "")
        assert anchor in s
        return s.replace(anchor, IMPORT + anchor)
    return [(LAYOUT, go)]


M.append(("M36 import before the paper tail", misplaced('import "../styles/shell/paper.css";\n')))
M.append(("M37 import before the heading sheet", misplaced('import "../styles/shell/paper-breaks.css";\n')))
M.append(("M38 screen carrier grows an address", sub(ANALYSIS, ".filmSourceList a {\n", '.filmSourceList a {\n  content: " — " attr(href);\n')))
M.append(("M39 screen pseudo added", sub(PROD, ".productionSourceEntry a {\n", '.productionSourceEntry a::after { content: " — " attr(href); }\n.productionSourceEntry a {\n')))
M.append(("M40 relative href in the data", sub(DATA, 'url: "https://www.truman-show.com/",', 'url: "/sources/truman-show",')))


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
try:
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
            print(f"{name:38} NO-OP")
            continue
        n, fails = run()
        caught = any(TEST in f for f in fails)
        rows.append({"mutation": name, "failCount": n, "caught": caught, "failed": fails[:4]})
        print(f"{name:38} fails {n:3}  caught {caught}")
finally:
    restore()

n, fails = run()
rows.append({"restored": {"fail": n, "failed": fails[:4]}})
print("restored fail count:", n)
json.dump(rows, open("/tmp/w34/mutations.json", "w"), ensure_ascii=False, indent=1)
caught = sum(1 for r in rows if r.get("caught"))
noops = sum(1 for r in rows if r.get("noop"))
print(f"mutants {len(M)}  caught {caught}  no-ops {noops}")
