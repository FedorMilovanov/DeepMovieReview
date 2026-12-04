"""РЕД.108 — which records the sheet boundary cuts in two.

The whole record is the locator, not a phrase from it: its letters, with every
whitespace character removed, are searched in one sheet, then in each run of two
and three consecutive sheets. A phrase repeats in a journal (a claim is quoted in
its own summary), so a short key is not a locator — that is why the first run
called three split claims «ambiguous».
"""
import json, re, sys
import pymupdf

TAG = sys.argv[1] if len(sys.argv) > 1 else "before"
OUT = "/tmp/w36"
records = json.load(open(f"{OUT}/records-{TAG}.json"))
norm = lambda s: re.sub(r"\s+", "", s).lower()
rows, unmatched = [], 0
for route in sorted({r["route"] for r in records}):
    doc = pymupdf.open(f"{OUT}/pdf/{TAG}-{route}.pdf")
    # РЕД.107 prints a folio in the page margin. Concatenating whole pages would
    # splice «42 / 73» into the middle of a record that crosses the boundary, so
    # the margin bands are dropped before the sheets are joined.
    MM = 14 * 72 / 25.4
    pages = []
    for p in doc:
        H = p.rect.height
        parts = []
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                y0, y1 = l["bbox"][1], l["bbox"][3]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                parts.append("".join(s["text"] for s in l["spans"]))
        pages.append(norm("".join(parts)))
    for rec in [x for x in records if x["route"] == route]:
        full = norm(rec["full"]) if "full" in rec else None
        if full is None:
            continue
        found = None
        for width in (1, 2, 3):
            for i in range(len(pages) - width + 1):
                if full in "".join(pages[i:i + width]):
                    found = (i + 1, i + width)
                    break
            if found:
                break
        if not found:
            unmatched += 1
            continue
        rows.append({"route": route, "chain": rec["chain"], "height": rec["height"], "chars": rec["chars"],
                     "breakInside": rec["breakInside"], "firstSheet": found[0], "lastSheet": found[1],
                     "split": found[0] != found[1], "tallerThanSheet": rec["height"] > 1000,
                     "text": rec["text"]})
json.dump(rows, open(f"{OUT}/split-{TAG}.json", "w"), ensure_ascii=False, indent=1)
splits = [r for r in rows if r["split"]]
fixable = [r for r in splits if not r["tallerThanSheet"]]
print(f"{TAG}: located {len(rows)}  split {len(splits)}  of them shorter than a sheet {len(fixable)}  unmatched {unmatched}")
for r in splits:
    print(f"  {r['route']:12} p{r['firstSheet']}->{r['lastSheet']} {r['height']:5}px avoid={r['breakInside']:5} tall={r['tallerThanSheet']} {r['chain'][:56]} :: {r['text'][:46]}")
