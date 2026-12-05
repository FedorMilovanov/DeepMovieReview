"""W39 / РЕД.111 — count separator rules that print with nothing beneath them.

The measure is derived from the ink itself (the modal hairline x-span), not
from the page margin: the sheet carries an extra inner inset, so assuming
x0 == margin rejects every real rule.

A rule is dangling when no text line sits between it and the next rule (or the
foot of the measure). Folio lines live in the bottom margin band and are
excluded, so a trailing rule cannot be "explained" by the page number.
"""
import json, sys, collections
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def lines(page):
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
                out.append((y0, y1, x0, x1, s))
    return sorted(out)


def all_hairlines(page):
    out = []
    for dr in page.get_drawings():
        if dr["type"] != "f":
            continue
        r = dr["rect"]
        if r.height <= 1.6 and r.width >= 300:
            out.append((r.y0, r.y1, r.x0, r.x1, r.width))
    return sorted(out)


def audit(tag):
    # derive the measure from the most common hairline span across the corpus
    spans = collections.Counter()
    docs = {}
    for route in ROUTES:
        d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{route}.pdf")
        docs[route] = d
        for p in d:
            for (_, _, x0, x1, _) in all_hairlines(p):
                spans[(round(x0, 1), round(x1, 1))] += 1
    if not spans:
        return [], None
    (mx0, mx1), _ = spans.most_common(1)[0]
    rows = []
    for route in ROUTES:
        d = docs[route]
        for i, p in enumerate(d):
            H = p.rect.height
            ls = lines(p)
            hl = [h for h in all_hairlines(p)
                  if abs(h[2] - mx0) < 1.0 and abs(h[3] - mx1) < 1.0]
            for (ry0, ry1, _, _, rw) in hl:
                nxt = min([h[0] for h in hl if h[0] > ry1 + 0.5] + [H - MM])
                below = [l for l in ls if l[0] >= ry1 - 0.5 and l[1] <= nxt + 0.5]
                if not below:
                    rows.append({"route": route, "sheet": i + 1, "y": round(ry0, 2),
                                 "width": round(rw, 2), "nextBoundary": round(nxt, 2),
                                 "emptyGap": round(nxt - ry1, 2)})
        d.close()
    return rows, (mx0, mx1)


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        rows, measure = audit(tag)
        out[tag] = {"measure": measure, "dangling": rows}
        print(f"=== {tag}: measure={measure}, {len(rows)} rules with NO ink beneath ===")
        for r in rows:
            print(f"   {r['route']:14} p{r['sheet']:<3} y={r['y']:7} w={r['width']:7} empty gap={r['emptyGap']}pt")
    json.dump(out, open("/tmp/w39/rules.json", "w"), ensure_ascii=False, indent=1)
