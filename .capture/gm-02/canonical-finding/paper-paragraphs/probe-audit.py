"""W37 — one auditor for every tag: sheets, crossing paragraphs, widow violations.

The paragraph census must come from the SAME pass as the PDF, so each tag reads
its own paragraphs-{tag}.json. Lines are consumed in order so a short heading
cannot be absorbed into a long paragraph's line count.
"""
import json, re, sys, os
import pymupdf

MM = 14 * 72 / 25.4
norm = lambda s: re.sub(r"\s+", "", s).lower()
FULL = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
        "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def lines(page):
    H = page.rect.height
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            if l["bbox"][3] <= MM + 0.6 or l["bbox"][1] >= H - MM - 0.6:
                continue
            s = "".join(sp["text"] for sp in l["spans"]).strip()
            if s:
                out.append(s)
    return out


def audit(tag, pfile, pdfdir, routes):
    paras = json.load(open(pfile))
    cross, bad, sheets = 0, [], 0
    for r in routes:
        p = f"{pdfdir}/{tag}-{r}.pdf"
        if not os.path.exists(p):
            continue
        d = pymupdf.open(p)
        sheets += len(d)
        pg = [lines(x) for x in d]
        j = [norm("".join(x)) for x in pg]
        for rec in [x for x in paras if x["route"] == r]:
            key = norm(rec["text"])
            if len(key) < 80:
                continue
            if any(key in t for t in j):
                continue
            for i in range(len(j) - 1):
                if key not in j[i] + j[i + 1]:
                    continue
                if j[i].find(key[:40]) < 0:
                    break
                cur = a = 0
                for l in pg[i]:
                    t = norm(l)
                    if t and key.startswith(t, cur):
                        cur += len(t); a += 1
                b = 0
                for l in pg[i + 1]:
                    t = norm(l)
                    if t and key.startswith(t, cur):
                        cur += len(t); b += 1
                cross += 1
                if cur == len(key) and (a < 3 or b < 3):
                    bad.append({"route": r, "first": i + 1, "second": i + 2,
                                "before": a, "after": b, "text": rec["text"][:60]})
                break
    return {"sheets": sheets, "crossing": cross, "violations": len(bad), "detail": bad}


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        if tag.startswith("pert-"):
            pf, pd, routes = f"/tmp/w37/paragraphs-{tag}.json", "/tmp/w37/pdf", ["making", "truman"]
        elif tag == "shipped":
            pf, pd, routes = "/tmp/w37/paragraphs.json", "/tmp/w36/pdf", FULL
        else:
            pf, pd, routes = f"/tmp/w37/paragraphs-{tag}.json", "/tmp/w37/pdf", FULL
        r = audit(tag, pf, pd, routes)
        out[tag] = r
        print(f"{tag:18} sheets={r['sheets']:3} crossing={r['crossing']:2} violations={r['violations']}")
        for b in r["detail"]:
            print(f"     {b['route']} p{b['first']}->{b['second']} {b['before']}|{b['after']}  {b['text'][:50]}")
    json.dump(out, open("/tmp/w37/audit.json", "w"), ensure_ascii=False, indent=1)
