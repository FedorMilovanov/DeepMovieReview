"""РЕД.107 — what a sheet says about itself.

A folio and a running title live in the page margin, outside the content area, so
they cannot move a single line of the text. This measures the margin bands of every
sheet: is there a sheet number, is there a title, do they stay inside the margin,
and how far are they from the content.
"""
import json, re, sys
import pymupdf

TAG = sys.argv[1] if len(sys.argv) > 1 else "before"
OUT = "/tmp/w35"
MM = 72 / 25.4
ROUTES = ["truman", "making", "article", "fast", "pilot", "second", "methodology", "home",
          "films", "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]
FOLIO = re.compile(r"^\s*(\d+)\s*/\s*(\d+)\s*$")


def lum(rgb):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


rows = []
for route in ROUTES:
    doc = pymupdf.open(f"{OUT}/pdf/{TAG}-{route}.pdf")
    sheets = []
    for pno, page in enumerate(doc):
        W, H = page.rect.width, page.rect.height
        top, bottom = 14 * MM, H - 14 * MM
        left, right = 15 * MM, W - 15 * MM
        folio, title, other = None, [], []
        contentTop, contentBottom = None, None
        for b in page.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                text = "".join(s["text"] for s in l["spans"]).strip()
                if not text:
                    continue
                r = pymupdf.Rect(l["bbox"])
                inTop = r.y1 <= top + 0.6
                inBottom = r.y0 >= bottom - 0.6
                if inTop or inBottom:
                    m = FOLIO.match(text)
                    span = l["spans"][0]
                    rec = {"text": text[:90], "bbox": [round(v, 1) for v in r], "size": round(span["size"], 2),
                           "ink": "#%06x" % span["color"],
                           "contrast": round(ratio(lum(((span["color"] >> 16) & 255, (span["color"] >> 8) & 255, span["color"] & 255)), 1.0), 2),
                           "insideMargin": r.x0 >= left - 0.6 and r.x1 <= right + 0.6 and r.y0 >= 0 and r.y1 <= H}
                    if m:
                        folio = {**rec, "page": int(m.group(1)), "of": int(m.group(2))}
                    elif inTop:
                        title.append(rec)
                    else:
                        other.append(rec)
                else:
                    contentTop = r.y0 if contentTop is None else min(contentTop, r.y0)
                    contentBottom = r.y1 if contentBottom is None else max(contentBottom, r.y1)
        gapTop = round(min((t["bbox"][3] for t in title), default=0) and (contentTop - max(t["bbox"][3] for t in title)), 1) if title and contentTop else None
        gapBottom = round(min(t["bbox"][1] for t in [folio]) - contentBottom, 1) if folio and contentBottom else None
        sheets.append({"sheet": pno + 1, "folio": folio, "title": title, "otherMarginInk": other,
                       "gapTop": gapTop, "gapBottom": gapBottom})
    n = len(doc)
    ok = [s for s in sheets if s["folio"] and s["folio"]["page"] == s["sheet"] and s["folio"]["of"] == n]
    rows.append({"route": route, "sheets": n, "withFolio": len(ok), "withTitle": sum(1 for s in sheets if s["title"]),
                 "wrongNumber": [s["sheet"] for s in sheets if s["folio"] and (s["folio"]["page"] != s["sheet"] or s["folio"]["of"] != n)],
                 "outsideMargin": sum(1 for s in sheets for r in ([s["folio"]] if s["folio"] else []) + s["title"] if not r["insideMargin"]),
                 "minGapTop": min((s["gapTop"] for s in sheets if s["gapTop"] is not None), default=None),
                 "minGapBottom": min((s["gapBottom"] for s in sheets if s["gapBottom"] is not None), default=None),
                 "minContrast": min((r["contrast"] for s in sheets for r in ([s["folio"]] if s["folio"] else []) + s["title"]), default=None),
                 "sizes": sorted({r["size"] for s in sheets for r in ([s["folio"]] if s["folio"] else []) + s["title"]}),
                 "titleSample": (sheets[0]["title"][0]["text"] if sheets and sheets[0]["title"] else None),
                 "otherMarginInk": sum(len(s["otherMarginInk"]) for s in sheets)})
    r = rows[-1]
    print(f"{route:14} sheets {r['sheets']:3} folio {r['withFolio']:3} title {r['withTitle']:3} wrong {len(r['wrongNumber'])} outside {r['outsideMargin']} gapTop {r['minGapTop']} gapBottom {r['minGapBottom']} contrast {r['minContrast']} :: {str(r['titleSample'])[:50]}")
json.dump(rows, open(f"{OUT}/margin-ink-{TAG}.json", "w"), ensure_ascii=False, indent=1)
print("TOTAL sheets", sum(r["sheets"] for r in rows), "with folio", sum(r["withFolio"] for r in rows), "with title", sum(r["withTitle"] for r in rows))
