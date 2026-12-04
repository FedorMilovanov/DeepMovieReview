"""РЕД.108 — line-level immobility of the printed content.

Compares the ordered sequence of (x, text) line pairs, not just the text: a
carrier that stacked the paper columns would keep the text order but move every
body line from x=174.5 to x=42.8. Margin bands (14mm) are dropped so the РЕД.107
folio does not enter the comparison.
"""
import pymupdf, re, sys
from collections import Counter

TAG = sys.argv[1]
MM = 14 * 72 / 25.4
norm = lambda s: re.sub(r"\s+", "", s)
ROUTES = ["making", "truman", "methodology", "fast", "pilot", "second", "living-frame",
          "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory", "home", "films"]


def lines(f):
    d = pymupdf.open(f)
    out = []
    for p in d:
        H = p.rect.height
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                y0, y1 = l["bbox"][1], l["bbox"][3]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                t = norm("".join(s["text"] for s in l["spans"]))
                if t:
                    out.append((round(l["bbox"][0], 1), t))
    return out, d.page_count


total = 0
bad = []
sheets = {}
moved = 0
for r in ROUTES:
    a, na = lines(f"/tmp/w36/pdf/before-{r}.pdf")
    b, nb = lines(f"/tmp/w36/pdf/{TAG}-{r}.pdf")
    sheets[r] = (na, nb)
    total += nb
    if a != b:
        # locate the first divergence and classify it
        i = next((k for k in range(min(len(a), len(b))) if a[k] != b[k]), min(len(a), len(b)))
        kind = "x-shift" if i < min(len(a), len(b)) and a[i][1] == b[i][1] else "text/order"
        bad.append((r, len(a), len(b), kind, a[i:i + 1], b[i:i + 1]))
        moved += 1

print(f"{TAG}: TOTAL SHEETS {total}")
print("  sheet deltas:", {k: v for k, v in sheets.items() if v[0] != v[1]})
print(f"  routes whose (x,text) line sequence changed: {moved} / {len(ROUTES)}")
for r, la, lb, kind, xa, xb in bad:
    print(f"    {r}: lines {la}->{lb} {kind}")
    print(f"       before {xa}")
    print(f"       after  {xb}")
