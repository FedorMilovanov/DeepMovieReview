"""РЕД.108 — a cut record does not merely separate: its continuation overprints.

On the head of the sheet that receives a split grid item, the continuation line
and the record's own citation are drawn at almost the same y. Two lines of ink
occupying one line box is not a pagination cost, it is unreadable text. This
counts line pairs whose boxes overlap vertically by more than half the smaller
line's height AND share horizontal extent, over the content area of every sheet.
"""
import sys, json
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def lines_of(page):
    H = page.rect.height
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            x0, y0, x1, y1 = l["bbox"]
            if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                continue
            s = "".join(sp["text"] for sp in l["spans"]).strip()
            if s:
                out.append((x0, y0, x1, y1, s))
    return out


def overlaps(page):
    ls = lines_of(page)
    hits = []
    for i in range(len(ls)):
        for j in range(i + 1, len(ls)):
            a, b = ls[i], ls[j]
            vo = min(a[3], b[3]) - max(a[1], b[1])
            if vo <= 0:
                continue
            smaller = min(a[3] - a[1], b[3] - b[1])
            if smaller <= 0 or vo / smaller < 0.5:
                continue
            ho = min(a[2], b[2]) - max(a[0], b[0])
            if ho <= 8:
                continue
            hits.append({"a": a[4][:60], "b": b[4][:60], "overlapPt": round(vo, 1)})
    return hits


if __name__ == "__main__":
    report = {}
    for tag in sys.argv[1:]:
        total = 0
        per = {}
        for r in ROUTES:
            try:
                d = pymupdf.open(f"/tmp/w36/pdf/{tag}-{r}.pdf")
            except Exception:
                continue
            n = 0
            pages = []
            for i, p in enumerate(d):
                h = overlaps(p)
                if h:
                    n += len(h)
                    pages.append({"sheet": i + 1, "pairs": h})
            per[r] = {"count": n, "sheets": pages}
            total += n
        report[tag] = {"total": total, "routes": per}
        print(f"{tag}: overlapping line pairs {total}")
        for r, v in per.items():
            if v["count"]:
                print(f"   {r:14} {v['count']:3}  sheets {[s['sheet'] for s in v['sheets']]}")
    json.dump(report, open("/tmp/w36/overlap.json", "w"), ensure_ascii=False, indent=1)
