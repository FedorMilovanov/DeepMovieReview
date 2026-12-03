"""РЕД.104 — ink over the cover art on paper.

The screen puts a scrim behind the cover's title; `printBackground:false` drops
it, and the paper reset darkens every ink. The backdrop is therefore the photograph
itself. Contrast is measured against a raster of the sheet with the text removed,
at DPI 144, inside each span's own box.
"""
import pymupdf, sys, math, json

DPI = 144; Z = DPI / 72

def lum(r, g, b):
    def ch(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

def audit(path, pno, boxes):
    doc = pymupdf.open(path)
    page = doc[pno]
    spans = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0: continue
        for l in b["lines"]:
            for s in l["spans"]:
                t = s["text"].strip()
                if not t: continue
                r = pymupdf.Rect(s["bbox"])
                if not any(r.intersects(pymupdf.Rect(x)) for x in boxes): continue
                spans.append({"text": t, "color": s["color"], "size": round(s["size"], 1), "bbox": list(r)})
    # a text-free raster: redact every span box, keep the images
    for s in spans:
        page.add_redact_annot(pymupdf.Rect(s["bbox"]))
    page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE)
    pm = page.get_pixmap(dpi=DPI)
    out = []
    for s in spans:
        x0, y0, x1, y1 = [int(v * Z) for v in s["bbox"]]
        x0 = max(0, x0); y0 = max(0, y0); x1 = min(pm.width, x1); y1 = min(pm.height, y1)
        vals = []
        for y in range(y0, y1):
            for x in range(x0, x1):
                r, g, b = pm.pixel(x, y)[:3]
                vals.append(lum(r, g, b))
        if not vals: continue
        vals.sort()
        ink = lum((s["color"] >> 16) & 255, (s["color"] >> 8) & 255, s["color"] & 255)
        med = vals[len(vals) // 2]
        worst = vals[0] if ink > med else vals[-1]
        out.append({"text": s["text"][:32], "size": s["size"], "ink": "#%06x" % s["color"],
                    "backdropMedian": round(med, 4),
                    "contrastMedian": round(ratio(ink, med), 2),
                    "contrastWorst": round(ratio(ink, worst), 2),
                    "needed": 3.0 if s["size"] >= 18 else 4.5})
    return out

if __name__ == "__main__":
    tag = sys.argv[1]
    # the whole reel band on the front page's second sheet: from its kicker to
    # the next section's kicker, so every cover and every caption is measured
    path = f"/tmp/w32/pdf/{tag}-home.pdf"
    doc = pymupdf.open(path); page = doc[1]
    def norm(t): return "".join(ch for ch in t.upper() if ch.isalnum())
    ys = {}
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0: continue
        for l in b["lines"]:
            t = norm("".join(s["text"] for s in l["spans"]))
            if "ВЫБОРФИЛЬМА" in t: ys["start"] = l["bbox"][1]
            if "ЖУРНАЛ" in t and "МЕТОД" in t: ys.setdefault("end", l["bbox"][1])
    # If the next section's kicker moved to the following sheet, the band runs to
    # the bottom of this sheet's content — otherwise the last caption is missed.
    end = ys["end"] - 2 if "end" in ys else page.rect.height - 28
    boxes = [(28, ys.get("start", 90) - 2, 567, end)]
    rows = audit(path, 1, boxes)
    json.dump(rows, open(f"/tmp/w32/ink-{tag}.json", "w"), ensure_ascii=False, indent=1)
    bad = [r for r in rows if r["contrastMedian"] < r["needed"]]
    for r in rows:
        flag = "LOW " if r["contrastMedian"] < r["needed"] else "ok  "
        print(f"{flag}{r['text']:34} {r['size']:>5}pt {r['ink']} median {r['contrastMedian']:>6}:1 worst {r['contrastWorst']:>6}:1 need {r['needed']}")
    print(f"{tag}: spans {len(rows)} below threshold {len(bad)}")
