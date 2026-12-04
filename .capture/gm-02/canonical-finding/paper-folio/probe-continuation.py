"""РЕД.107 — does a continuation sheet still name the columns?

For every table the print DOM shows, find the sheets its rows landed on (by the
row's own first-cell text) and ask whether the header text is on each of them.
"""
import json, re, sys
import pymupdf

TAG = sys.argv[1] if len(sys.argv) > 1 else "before"
OUT = "/tmp/w35"
tables = json.load(open(f"{OUT}/tables-{TAG}.json"))
norm = lambda t: re.sub(r"\s+", " ", t).strip().lower()
rows = []
for route in sorted({t["route"] for t in tables}):
    doc = pymupdf.open(f"{OUT}/pdf/{TAG}-{route}.pdf")
    pages = [norm(p.get_text()) for p in doc]
    for t in [x for x in tables if x["route"] == route]:
        if not t["visible"] or not t["rowKeys"]:
            continue
        hits = {}
        for key in t["rowKeys"]:
            k = norm(key)
            if len(k) < 6:
                continue
            for i, txt in enumerate(pages):
                if k in txt:
                    hits.setdefault(i + 1, []).append(key[:40])
        head = [norm(c) for c in t["headCells"] if len(norm(c)) >= 3]
        withHead, without = [], []
        for p in sorted(hits):
            ok = bool(head) and all(h in pages[p - 1] for h in head)
            (withHead if ok else without).append(p)
        rows.append({"route": route, "chain": t["chain"][:90], "rowCount": t["rowCount"],
                     "headDisplay": t["headDisplay"], "headText": t["headText"][:90],
                     "sheets": sorted(hits), "sheetsWithHeader": withHead, "sheetsWithoutHeader": without,
                     "spans": len(hits) > 1})
        print(f"{route:8} rows {t['rowCount']:3} sheets {sorted(hits)} head {t['headDisplay']:18} "
              f"withHead {withHead} without {without}  {t['headText'][:60]}")
json.dump(rows, open(f"{OUT}/continuation-{TAG}.json", "w"), ensure_ascii=False, indent=1)
spanning = [r for r in rows if r["spans"]]
bad = [r for r in spanning if r["sheetsWithoutHeader"]]
print(f"TOTAL tables {len(rows)}  spanning sheets {len(spanning)}  continuation without header {len(bad)}")
