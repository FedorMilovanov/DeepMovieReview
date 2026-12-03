"""РЕД.104 — the ledger: what the sheet gains, and what it costs."""
import pymupdf, json, re, collections

ROUTES = ["truman","making","fast","pilot","second","methodology","home","films",
          "living-frame","six-lenses","moral-lens","scene-autopsy","narrative","observatory"]

def bag(p):
    c = collections.Counter()
    for pg in pymupdf.open(p):
        c.update(w.upper() for w in re.findall(r"[0-9A-Za-zА-Яа-яЁё]+", pg.get_text()))
    return c

def images(p):
    return [[round(v) for v in b["bbox"]] for pg in pymupdf.open(p)
            for b in pg.get_text("dict")["blocks"] if b["type"] != 0]

rows = []
for r in ROUTES:
    row = {"route": r}
    for tag in ("before", "after"):
        lost = json.load(open(f"/tmp/w32/lost-{tag}.json"))
        rec = next(x for x in lost if x["route"] == r)
        cen = json.load(open(f"/tmp/w32/pag-{r}-{tag}.json"))
        dom = json.load(open(f"/tmp/w32/dom-{r}-{tag}.json"))
        row[tag] = {"pages": rec["pages"], "lost": len(rec["lost"]), "lostWords": rec["lost"],
                    "clipped": len(rec["clipped"]), "pastEdge": len(rec["pastEdge"]),
                    "stranded": len(cen["stranded"]), "sparse": cen["sparsePages"],
                    "medianFill": cen["medianFill"],
                    "atOnly": sum(1 for c in rec["clipped"] if "visuallyHidden" in c["chain"]),
                    "scrollers": len(dom.get("scrollers", []))}
    b, a = bag(f"/tmp/w32/pdf/before-{r}.pdf"), bag(f"/tmp/w32/pdf/after-{r}.pdf")
    row["tokensLost"] = sorted(set(b) - set(a))
    row["tokensGained"] = sorted(set(a) - set(b))
    row["imagesBefore"] = images(f"/tmp/w32/pdf/before-{r}.pdf")
    row["imagesAfter"] = images(f"/tmp/w32/pdf/after-{r}.pdf")
    rows.append(row)

json.dump(rows, open("/tmp/w32/ledger.json", "w"), ensure_ascii=False, indent=1)
print(f"{'route':14} {'pages':>9} {'lost':>7} {'clipped':>9} {'pastEdge':>9} {'stranded':>9} {'tokens':>10}")
tot = {k: [0, 0] for k in ("pages", "lost", "clipped", "pastEdge", "stranded")}
for r in rows:
    b, a = r["before"], r["after"]
    for k in tot: tot[k][0] += b[k]; tot[k][1] += a[k]
    tok = "lost " + str(len(r["tokensLost"])) if r["tokensLost"] else ("+" + ",".join(r["tokensGained"]) if r["tokensGained"] else "kept")
    print(f"{r['route']:14} {str(b['pages'])+'→'+str(a['pages']):>9} {str(b['lost'])+'→'+str(a['lost']):>7} "
          f"{str(b['clipped'])+'→'+str(a['clipped']):>9} {str(b['pastEdge'])+'→'+str(a['pastEdge']):>9} "
          f"{str(b['stranded'])+'→'+str(a['stranded']):>9} {tok:>10}")
print("TOTAL", {k: f"{v[0]}→{v[1]}" for k, v in tot.items()})
print("AT-only clipped boxes remaining:", sum(r["after"]["atOnly"] for r in rows))
