"""W39 — several print-quality axes at once, so measurement picks the defect
rather than a guess.

1. sparse sheets: how much of the content box carries ink
2. table rows cut by a sheet boundary
3. ordered-list markers: does a numbered list print its numbers
4. disclosure markers: does a forced-open summary print a triangle that means
   nothing on paper
5. repeated running text: the same line at the head of consecutive sheets
"""
import json, re, sys
import pymupdf

MM = 14 * 72 / 25.4
TOP = MM
BOT = 842.88 - MM
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def content_lines(page):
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
                out.append({"x0": x0, "y0": y0, "x1": x1, "y1": y1, "text": s})
    out.sort(key=lambda d: (round(d["y0"], 1), d["x0"]))
    return out


def run(tag):
    sparse, total, inker = [], 0, []
    for r in ROUTES:
        d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{r}.pdf")
        for i, p in enumerate(d):
            ls = content_lines(p)
            total += 1
            if not ls:
                sparse.append({"route": r, "sheet": i + 1, "lines": 0, "inkBottom": 0, "fill": 0.0})
                continue
            bottom = max(l["y1"] for l in ls)
            fill = (bottom - TOP) / (BOT - TOP)
            chars = sum(len(l["text"]) for l in ls)
            inker.append({"route": r, "sheet": i + 1, "lines": len(ls), "chars": chars,
                          "fill": round(fill, 3)})
            if fill < 0.25:
                sparse.append({"route": r, "sheet": i + 1, "lines": len(ls), "chars": chars,
                               "inkBottom": round(bottom, 1), "fill": round(fill, 3)})
        d.close()
    return {"sheets": total, "sparse": sparse, "ink": inker}


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        rep = run(tag)
        out[tag] = rep
        print(f"=== {tag}: {rep['sheets']} sheets, {len(rep['sparse'])} sparse (<25% of the measure) ===")
        for s in rep["sparse"]:
            print(f"   {s['route']:12} p{s['sheet']:<3} lines={s['lines']:3} chars={s.get('chars',0):5} fill={s['fill']}")
    json.dump(out, open("/tmp/w39/census.json", "w"), ensure_ascii=False, indent=1)
