"""W37 — did fixing the widow move any content, or only the pagination?

Compares the ordered sequence of (x, text) line pairs over the whole document,
concatenated across sheets, before and after. Re-pagination changes WHICH sheet a
line lands on; it must not change the order of the lines, their horizontal
position, or their text. Margin bands are dropped so the folio is not counted.
"""
import json, re, sys
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def seq(path):
    d = pymupdf.open(path)
    out = []
    for p in d:
        H = p.rect.height
        ls = []
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                y0, y1 = l["bbox"][1], l["bbox"][3]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                s = "".join(sp["text"] for sp in l["spans"]).strip()
                if s:
                    ls.append((y0, l["bbox"][0], s))
        ls.sort(key=lambda t: (round(t[0], 1), t[1]))
        out.extend((round(x, 1), t) for _, x, t in ls)
    return len(d), out


base_tag, base_dir = sys.argv[1], sys.argv[2]
report = {}
for tag, dir_ in [(a, b) for a, b in zip(sys.argv[3::2], sys.argv[4::2])]:
    changed = 0
    deltas = {}
    total = 0
    for r in ROUTES:
        n0, s0 = seq(f"{base_dir}/{base_tag}-{r}.pdf")
        n1, s1 = seq(f"{dir_}/{tag}-{r}.pdf")
        total += n1
        if n0 != n1:
            deltas[r] = (n0, n1)
        if s0 != s1:
            changed += 1
            first = next((i for i in range(min(len(s0), len(s1))) if s0[i] != s1[i]), None)
            print(f"  CHANGED {r}: len {len(s0)}->{len(s1)} first diff at {first}")
            if first is not None:
                print(f"     before {s0[first]}")
                print(f"     after  {s1[first]}")
    print(f"{tag}: TOTAL SHEETS {total}  sheet deltas {deltas}  routes with a line-sequence change {changed}/{len(ROUTES)}")
    report[tag] = {"sheets": total, "deltas": deltas, "changed": changed}
json.dump(report, open("/tmp/w37/content.json", "w"), ensure_ascii=False, indent=1)
