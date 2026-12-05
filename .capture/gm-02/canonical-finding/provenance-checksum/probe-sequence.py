"""W38 — did the carrier move any ink other than the token it was meant to wrap?

Compares the ordered (x0, text) line sequence of every sheet, base against a
candidate, with the margin folio spliced out. A carrier that only grants a break
opportunity should change the sequence on exactly the one sheet that carried the
clipped token, and nowhere else.
"""
import sys, json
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
                x0, y0, x1, y1 = l["bbox"]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                s = "".join(sp["text"] for sp in l["spans"]).strip()
                if s:
                    ls.append((round(x0, 1), s))
        ls.sort(key=lambda t: t[0])
        out.append(ls)
    d.close()
    return out


def cmp(a, b):
    if len(a) != len(b):
        return {"sheets": (len(a), len(b)), "changed": "SHEET-COUNT"}
    diffs = []
    for i, (pa, pb) in enumerate(zip(a, b)):
        if pa != pb:
            sa = {t for _, t in pa}
            sb = {t for _, t in pb}
            diffs.append({"sheet": i + 1, "linesA": len(pa), "linesB": len(pb),
                          "onlyA": sorted(sa - sb)[:6], "onlyB": sorted(sb - sa)[:6]})
    return {"sheets": (len(a), len(b)), "changed": len(diffs), "diffs": diffs}


if __name__ == "__main__":
    base = sys.argv[1]
    report = {}
    for tag in sys.argv[2:]:
        per = {}
        for r in ROUTES:
            per[r] = cmp(seq(f"/tmp/w38/pdf/{base}-{r}.pdf"), seq(f"/tmp/w38/pdf/{tag}-{r}.pdf"))
        report[tag] = per
        changed = [r for r, v in per.items() if v["changed"] != 0]
        print(f"{tag:10} routes with a changed line sequence: {len(changed)}/14  {changed}")
        for r in changed:
            v = per[r]
            print(f"   {r}: sheets {v['sheets']}")
            for d in v.get("diffs", [])[:4]:
                print(f"     p{d['sheet']} lines {d['linesA']}->{d['linesB']}")
                for t in d["onlyA"]:
                    print(f"       - {t[:88]!r}")
                for t in d["onlyB"]:
                    print(f"       + {t[:88]!r}")
    json.dump(report, open("/tmp/w38/sequence.json", "w"), ensure_ascii=False, indent=1)
