"""РЕД.106 — the printed address as ink: size, contrast against the stock, edge.

`word-break: break-all` splits an address mid-word, so an address is not one span
and often not one line. A line belongs to an address when its own letters are a
substring of one of the cited URLs. Those lines' spans are what the reader sees.
"""
import json, sys, re
import pymupdf

TAG = sys.argv[1] if len(sys.argv) > 1 else "after"
OUT = "/tmp/w34"
links = json.load(open(f"{OUT}/links-{TAG}.json"))
norm = lambda t: re.sub(r"[^0-9A-Za-z]", "", t).lower()


def lum(r, g, b):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


rows = []
for route in ("making", "truman"):
    urls = [norm(l["href"]) for l in links if l["route"] == route]
    doc = pymupdf.open(f"{OUT}/pdf/{TAG}-{route}.pdf")
    spans, lines = [], 0
    for pno, page in enumerate(doc):
        w = page.rect.width
        for b in page.get_text("dict")["blocks"]:
            if b["type"] != 0: continue
            for l in b["lines"]:
                text = "".join(s["text"] for s in l["spans"])
                n = norm(text)
                if len(n) < 8: continue
                # an address line carries no spaces (URLs have none) or holds the
                # scheme itself; an English title that happens to be a substring
                # of a path is neither
                if re.search(r"[\u0400-\u04FF]", text): continue
                if " " in text.strip() and "http" not in text: continue
                if not any(n in u for u in urls): continue
                lines += 1
                for s in l["spans"]:
                    if not s["text"].strip(): continue
                    r = pymupdf.Rect(s["bbox"])
                    ink = lum((s["color"] >> 16) & 255, (s["color"] >> 8) & 255, s["color"] & 255)
                    spans.append({"page": pno + 1, "text": s["text"].strip()[:60], "size": round(s["size"], 2),
                                  "ink": "#%06x" % s["color"], "contrast": round(ratio(ink, 1.0), 2),
                                  "rightMargin": round(w - r.x1, 1), "pastEdge": r.x1 > w - 28})
    rows.append({"route": route, "pages": len(doc), "addressLines": lines, "addressSpans": len(spans),
                 "belowThreshold": sum(1 for s in spans if s["contrast"] < 4.5),
                 "pastEdge": sum(1 for s in spans if s["pastEdge"]),
                 "minSize": min((s["size"] for s in spans), default=None),
                 "maxSize": max((s["size"] for s in spans), default=None),
                 "minContrast": min((s["contrast"] for s in spans), default=None),
                 "minRightMargin": min((s["rightMargin"] for s in spans), default=None),
                 "inks": sorted({s["ink"] for s in spans}),
                 "sample": spans[:2]})
    print(route, json.dumps({k: v for k, v in rows[-1].items() if k != "sample"}, ensure_ascii=False))
json.dump(rows, open(f"{OUT}/address-ink-{TAG}.json", "w"), ensure_ascii=False, indent=1)
