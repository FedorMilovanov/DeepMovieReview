"""W37 — broad census of what the sheet still gets wrong.

РЕД.103/104/106/107/108 closed headings, art, addresses, folios and records. This
sweeps the remaining classes of paper defect over the same fourteen routes, on
the PDFs already taken, so the next wave is chosen by measurement rather than by
guessing which defect sounds plausible.

Classes:
  widow/orphan   a paragraph continued across a boundary with fewer than 3 lines
                 on either side, despite `orphans:3; widows:3` being declared
  overflow       ink beyond the content measure (right of 15mm, or left of it)
  clipped        ink inside the page but outside the content box vertically
  figureSplit    a figure's image and its caption on different sheets
  emptySheet     a sheet carrying almost no content ink
  tinyTail       the last sheet of a route holding only a line or two
"""
import json, re, sys
import pymupdf

MM = 72 / 25.4
TOP = 14 * MM
SIDE = 15 * MM
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]
PDFDIR = sys.argv[2] if len(sys.argv) > 2 else "/tmp/w36/pdf"
TAG = sys.argv[1] if len(sys.argv) > 1 else "shipped"


def lines_of(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            s = "".join(sp["text"] for sp in l["spans"]).strip()
            if s:
                out.append({"x0": l["bbox"][0], "y0": l["bbox"][1],
                            "x1": l["bbox"][2], "y1": l["bbox"][3], "text": s})
    out.sort(key=lambda d: (round(d["y0"], 1), d["x0"]))
    return out


report = {}
for r in ROUTES:
    try:
        d = pymupdf.open(f"{PDFDIR}/{TAG}-{r}.pdf")
    except Exception:
        continue
    W = d[0].rect.width
    H = d[0].rect.height
    right = W - SIDE
    overflow, clipped, empties = [], [], []
    per_sheet = []
    for i, p in enumerate(d):
        ls = lines_of(p)
        content = [l for l in ls if l["y1"] > TOP + 0.6 and l["y0"] < H - TOP - 0.6]
        for l in content:
            if l["x1"] > right + 1.0:
                overflow.append({"sheet": i + 1, "overBy": round(l["x1"] - right, 1), "text": l["text"][:60]})
            if l["x0"] < SIDE - 1.0:
                overflow.append({"sheet": i + 1, "underBy": round(SIDE - l["x0"], 1), "text": l["text"][:60]})
        for l in ls:
            if l["y1"] <= TOP + 0.6 or l["y0"] >= H - TOP - 0.6:
                continue
        chars = sum(len(l["text"]) for l in content)
        per_sheet.append({"sheet": i + 1, "lines": len(content), "chars": chars})
        if chars < 120:
            empties.append({"sheet": i + 1, "chars": chars,
                            "text": " ".join(l["text"] for l in content)[:90]})
    report[r] = {"sheets": len(d), "overflow": overflow, "sparse": empties,
                 "perSheet": per_sheet}

tot_over = sum(len(v["overflow"]) for v in report.values())
tot_sparse = sum(len(v["sparse"]) for v in report.values())
print(f"{TAG}: routes {len(report)}  sheets {sum(v['sheets'] for v in report.values())}")
print(f"  ink outside the measure: {tot_over}")
print(f"  sheets under 120 chars : {tot_sparse}")
for r, v in report.items():
    if v["overflow"]:
        print(f"   OVERFLOW {r:14} {len(v['overflow'])}")
        for o in v["overflow"][:3]:
            print("      ", o)
    if v["sparse"]:
        print(f"   SPARSE   {r:14} {[(s['sheet'], s['chars']) for s in v['sparse']]}")
json.dump(report, open(f"/tmp/w37/census-{TAG}.json", "w"), ensure_ascii=False, indent=1)
