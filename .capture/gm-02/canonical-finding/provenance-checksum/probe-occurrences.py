"""W38 — per-OCCURRENCE token audit, anchored by context.

A document-wide search is not enough: the Truman checksum appears twice, and the
healthy copy (edition cell) masks the clipped one (source locator). Each owed
occurrence carries the 48 characters that precede it in its own element; the
audit finds THAT anchor in the sheet and reads what follows it.

Also reports every sheet line whose ink crosses the right measure edge — the
geometric signature of the same defect, independent of any token list.
"""
import sys, json, re
import pymupdf

MM = 14 * 72 / 25.4
RIGHT = 595.92 - 15 * 72 / 25.4   # A4 width minus the 15mm side margin
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def sheets_of(path):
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
                s = "".join(sp["text"] for sp in l["spans"])
                if s.strip():
                    ls.append((x0, y0, x1, y1, s))
        out.append(ls)
    d.close()
    return out


def flat(ls):
    return re.sub(r"\s+", "", "".join(l[4] for l in ls))


def audit(tag):
    owed = json.load(open(f"/tmp/w38/owed-{tag}.json"))
    report = {}
    for r in ROUTES:
        sh = sheets_of(f"/tmp/w38/pdf/{tag}-{r}.pdf")
        allflat = "".join(flat(ls) for ls in sh)
        rows = []
        for o in owed.get(r, []):
            tok = o["token"]
            anchor = o["anchor"]
            at = allflat.find(anchor) if anchor else -1
            got = None
            if at >= 0:
                tail = allflat[at + len(anchor): at + len(anchor) + len(tok) + 4]
                got = tail[:len(tok)]
            rows.append({**o, "anchorFound": at >= 0,
                         "printed": got,
                         "status": ("OK" if got == tok else
                                    "NO-ANCHOR" if at < 0 else
                                    "TRUNCATED" if got and tok.startswith(got.rstrip(".")) else "ALTERED"),
                         "printedLen": len(got or "")})
        spill = []
        for i, ls in enumerate(sh):
            for x0, y0, x1, y1, s in ls:
                if x1 > RIGHT + 0.5:
                    spill.append({"sheet": i + 1, "x1": round(x1, 2), "over": round(x1 - RIGHT, 2),
                                  "text": s[:70]})
        report[r] = {"sheets": len(sh), "occurrences": rows, "spill": spill}
    return report


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        rep = audit(tag)
        out[tag] = rep
        bad = [(r, o) for r, v in rep.items() for o in v["occurrences"] if o["status"] != "OK"]
        spill = [(r, s) for r, v in rep.items() for s in v["spill"]]
        sheets = sum(v["sheets"] for v in rep.values())
        n = sum(len(v["occurrences"]) for v in rep.values())
        print(f"{tag:12} sheets {sheets:4}  owed {n:3}  defects {len(bad)}  lines past measure {len(spill)}")
        for r, o in bad:
            print(f"   {r:10} {o['status']:10} {o['printedLen']}/{o['len']}  {o['token'][:66]}")
            print(f"        anchor {o['anchor'][-46:]!r}")
        for r, s in spill:
            print(f"   SPILL {r:10} p{s['sheet']:<3} +{s['over']:6}pt  {s['text']!r}")
    json.dump(out, open("/tmp/w38/token-audit2.json", "w"), ensure_ascii=False, indent=1)
