"""РЕД.103 — before/after ledger for the paper edition.

Pages, stranded headings/labels, headings split mid-phrase across a page
boundary, sparse sheets, median fill, and the token set (nothing may be lost).
"""
import pymupdf, json, re, os, sys

ROUTES = ["truman","making","fast","pilot","methodology","home","films",
          "living-frame","six-lenses","moral-lens","scene-autopsy","narrative","observatory"]
MARGIN = 14*72/25.4

def lines_of(page):
    out=[]
    for b in page.get_text("dict")["blocks"]:
        if b["type"]!=0: continue
        for l in b["lines"]:
            t="".join(s["text"] for s in l["spans"]).strip()
            if not t: continue
            out.append({"t":t,"size":round(max(s["size"] for s in l["spans"]),1),
                        "y0":l["bbox"][1],"y1":l["bbox"][3]})
    out.sort(key=lambda l:l["y0"])
    return out

def tokens(path):
    doc=pymupdf.open(path)
    bag={}
    for p in doc:
        for w in re.findall(r"[0-9A-Za-zА-Яа-яЁё]+", p.get_text()):
            w=w.upper()
            bag[w]=bag.get(w,0)+1
    return bag

def splits(path):
    """A display-size line at the foot of a sheet whose continuation, also
    display-size, opens the next sheet: the heading was cut mid-phrase."""
    doc=pymupdf.open(path); hits=[]
    for i in range(len(doc)-1):
        a=lines_of(doc[i]); b=lines_of(doc[i+1])
        if not a or not b: continue
        band=doc[i].rect.height-2*MARGIN
        tail=a[-1]; head=b[0]
        if tail["size"]>=13.0 and head["size"]>=13.0 and abs(tail["size"]-head["size"])<0.6 \
           and (doc[i].rect.height-MARGIN-tail["y1"])<24 and (head["y0"]-MARGIN)<24 \
           and len(tail["t"])<=120 and len(head["t"])<=120:
            hits.append({"page":i+1,"tail":tail["t"][:70],"head":head["t"][:70]})
    return hits

rows=[]
for name in ROUTES:
    row={"route":name}
    for tag in ("before","ship"):
        pdf=f"/tmp/w31/pdf/{tag}-{name}.pdf"
        j=json.load(open(f"/tmp/w31/pag2-{name}-{tag}.json"))
        row[tag]={"pages":j["pages"],"stranded":len(j["stranded"]),
                  "sparse":j["sparsePages"],"medianFill":j["medianFill"],
                  "splits":len(splits(pdf)),"empty":j["emptyPages"]}
        row[tag+"_tokens"]=tokens(pdf)
    a,b=row["before_tokens"],row["ship_tokens"]
    row["tokensLost"]=sorted(set(a)-set(b))
    row["tokensGained"]=sorted(set(b)-set(a))
    row["charDelta"]=sum(b.values())-sum(a.values())
    row["fillsBefore"]=[p["fill"] for p in json.load(open(f"/tmp/w31/pag2-{name}-before.json"))["pageDetail"]]
    row["fillsShip"]=[p["fill"] for p in json.load(open(f"/tmp/w31/pag2-{name}-ship.json"))["pageDetail"]]
    del row["before_tokens"],row["ship_tokens"]
    rows.append(row)

json.dump(rows,open("/tmp/w31/ledger.json","w"),ensure_ascii=False,indent=1)
tb=ta=sb=sa=pb=pa=0
print(f"{'route':14} {'pages':>9} {'stranded':>9} {'split':>7} {'sparse':>12} {'tokens':>8}")
for r in rows:
    b,a=r["before"],r["ship"]
    tb+=b["pages"]; ta+=a["pages"]; sb+=b["stranded"]; sa+=a["stranded"]
    pb+=b["splits"]; pa+=a["splits"]
    print(f"{r['route']:14} {str(b['pages'])+'→'+str(a['pages']):>9} "
          f"{str(b['stranded'])+'→'+str(a['stranded']):>9} "
          f"{str(b['splits'])+'→'+str(a['splits']):>7} "
          f"{str(b['sparse'])+'→'+str(a['sparse']):>12} "
          f"{'lost '+str(len(r['tokensLost'])) if r['tokensLost'] else 'kept':>8}")
print(f"{'TOTAL':14} {str(tb)+'→'+str(ta):>9} {str(sb)+'→'+str(sa):>9} {str(pb)+'→'+str(pa):>7}")
