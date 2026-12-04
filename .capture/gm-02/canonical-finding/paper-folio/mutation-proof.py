"""РЕД.107 — mutation proof for the folio guard.

Each mutant is a change a later editor could plausibly make: a position without a
total, a folio in the flow, a running title that resolves to nothing, a smaller or
paler number, a page area resized under it, an import in the wrong place, a second
number in another corner. Every one must be caught, and none may be a no-op.
"""
import json, re, subprocess

ROOT = "/tmp/dmr-w35fix"
CSS = f"{ROOT}/src/styles/shell/paper-folio.css"
LAYOUT = f"{ROOT}/src/app/layout.tsx"
PAPER = f"{ROOT}/src/styles/shell/paper.css"
READING = f"{ROOT}/src/styles/article/reading.css"
TEST = "print: a sheet carries its own number and the size of the document"
ORIG = {p: open(p).read() for p in (CSS, LAYOUT, PAPER, READING)}
IMPORT = 'import "../styles/shell/paper-folio.css";\n'
CONTENT = 'content: counter(page) " / " counter(pages);'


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
M.append(("M4 @page wrapper removed", sub(CSS, "  @page {\n", "")))
M.append(("M5 folio moved to the head", sub(CSS, "@bottom-right", "@top-left")))
M.append(("M6 folio centred", sub(CSS, "@bottom-right", "@bottom-center")))
M.append(("M7 position without total", sub(CSS, CONTENT, "content: counter(page);")))
M.append(("M8 total without position", sub(CSS, CONTENT, "content: counter(pages);")))
M.append(("M9 hand-written number", sub(CSS, CONTENT, 'content: "1 / 73";')))
M.append(("M10 running title carrier", sub(CSS, CONTENT, "content: string(paperTitle);")))
M.append(("M11 string-set added", sub(CSS, "  }\n}\n", "  }\n\n  html body .appShell h1 { string-set: paperTitle content(); }\n}\n")))
M.append(("M12 six points", sub(CSS, "font-size: 8pt;", "font-size: 6pt;")))
M.append(("M13 fourteen points", sub(CSS, "font-size: 8pt;", "font-size: 14pt;")))
M.append(("M14 size removed", sub(CSS, "      font-size: 8pt;\n", "")))
M.append(("M15 pale ink", sub(CSS, "color: #404040;", "color: #999999;")))
M.append(("M16 ink removed", sub(CSS, "      color: #404040;\n", "")))
M.append(("M17 proportional figures", sub(CSS, "      font-variant-numeric: tabular-nums;\n", "")))
M.append(("M18 forced cascade", sub(CSS, "counter(pages);", "counter(pages) !important;")))
M.append(("M19 page margin raised", sub(CSS, "  @page {\n", "  @page {\n    margin: 20mm 15mm;\n")))
M.append(("M20 paper size changed", sub(CSS, "  @page {\n", "  @page {\n    size: A5;\n")))
M.append(("M21 padding in the box", sub(CSS, "      font-size: 8pt;", "      padding: 2mm;\n      font-size: 8pt;")))
M.append(("M22 fixed-position carrier", sub(CSS, "  }\n}\n", "  }\n\n  html body .appShell footer { position: fixed; bottom: 0; }\n}\n")))
M.append(("M23 folio as generated content", sub(CSS, "  }\n}\n", "  }\n\n  html body .appShell h1::after { content: counter(page); }\n}\n")))
M.append(("M24 box made a block", sub(CSS, "      font-size: 8pt;", "      display: block;\n      font-size: 8pt;")))
M.append(("M25 hidden ink", sub(CSS, "      font-size: 8pt;", "      visibility: hidden;\n      font-size: 8pt;")))
M.append(("M26 content-visibility", sub(CSS, "      font-size: 8pt;", "      content-visibility: hidden;\n      font-size: 8pt;")))
M.append(("M27 import removed", sub(LAYOUT, IMPORT, "")))


def misplaced(anchor):
    def go():
        s = ORIG[LAYOUT].replace(IMPORT, "")
        assert anchor in s
        return s.replace(anchor, IMPORT + anchor)
    return [(LAYOUT, go)]


M.append(("M28 import before the paper tail", misplaced('import "../styles/shell/paper.css";\n')))
M.append(("M29 import before the addresses", misplaced('import "../styles/shell/paper-sources.css";\n')))
M.append(("M30 duplicate import", sub(LAYOUT, IMPORT, IMPORT + IMPORT)))
M.append(("M31 paper margin shrunk", sub(PAPER, "margin: 14mm 15mm;", "margin: 10mm 15mm;")))
M.append(("M32 article margin shrunk", sub(READING, "margin: 14mm 15mm;", "margin: 10mm 15mm;")))
M.append(("M33 a second number", sub(CSS, "    @bottom-right {", "    @bottom-left {\n      content: counter(page);\n      font-size: 8pt;\n      color: #404040;\n    }\n\n    @bottom-right {")))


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
json.dump(rows, open("/tmp/w35/mutations.json", "w"), ensure_ascii=False, indent=1)
caught = sum(1 for r in rows if r.get("caught"))
noops = sum(1 for r in rows if r.get("noop"))
print(f"mutants {len(M)}  caught {caught}  no-ops {noops}")
