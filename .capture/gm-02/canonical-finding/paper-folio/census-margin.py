"""РЕД.107 — the РЕД.103/104 census, made margin-aware.

The census counts every text line on the sheet. A folio lives in the page margin,
so the unchanged audit reports it as content: `tail` becomes «1 / 3», the fill
ratio passes 1.0 and four routes lose their «sparse» flag. That is the probe
measuring the new margin ink, not the product moving. This wrapper drops the
margin bands before the same audit runs, so before and after are compared on the
content area alone.
"""
import sys, json, re, os
sys.path.insert(0, "/tmp/w31")
import pagination2
from pagination2 import audit

MARGIN = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]
tails = json.load(open("/tmp/w31/tails.json"))
original = pagination2.blocks_of


def blocks_of(page):
    H = page.rect.height
    out = []
    for b in original(page):
        lines = [l for l in b["lines"] if not (l["y1"] <= MARGIN + 0.6 or l["y0"] >= H - MARGIN - 0.6)]
        if lines:
            out.append({"y0": min(l["y0"] for l in lines), "y1": max(l["y1"] for l in lines), "lines": lines})
    out.sort(key=lambda b: b["y0"])
    return out


pagination2.blocks_of = blocks_of


def keys(route):
    return frozenset(re.sub(r"[^A-ZА-ЯЁ0-9]", "", t.upper()) for t in tails.get(route, []))


if __name__ == "__main__":
    tag = sys.argv[1]
    rows = {}
    for r in ROUTES:
        p = f"/tmp/w35/pdf/{tag}-{r}.pdf"
        if not os.path.exists(p):
            continue
        j = audit(p, keys(r))
        j.pop("file", None)
        rows[r] = j
        print(f"{r:14} pages {j['pages']:>3} stranded {len(j['stranded'])} sparse {j['sparsePages']} medianFill {j['medianFill']}")
    json.dump(rows, open(f"/tmp/w35/census-margin-{tag}.json", "w"), ensure_ascii=False, indent=1)
    print("TOTAL sheets", sum(j["pages"] for j in rows.values()), "stranded", sum(len(j["stranded"]) for j in rows.values()))
