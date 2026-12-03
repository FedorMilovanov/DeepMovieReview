"""Contrast of printed ink against what is actually behind it on the sheet.

Two PDFs of the same layout: the normal one gives each span's box and ink; the
ink-free one is rasterised to give the true backdrop, so CSS clipping, white
stock and the artwork are all accounted for. Measuring against white alone is
blind here, and measuring against the PDF image rect is wrong: that rect ignores
`overflow:hidden` and claims text below a clipped figure sits on the artwork.
"""
import pymupdf, json, sys, statistics

def lum(rgb):
    def ch(c):
        c/=255.0
        return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
    r,g,b=rgb[:3]
    return 0.2126*ch(r)+0.7152*ch(g)+0.0722*ch(b)

def ratio(a,b):
    la,lb=lum(a),lum(b)
    hi,lo=max(la,lb),min(la,lb)
    return (hi+0.05)/(lo+0.05)

DPI=144; SCALE=DPI/72.0

def audit(normal, noink):
    doc=pymupdf.open(normal); blank=pymupdf.open(noink)
    rows=[]
    for pno,page in enumerate(doc):
        if pno>=len(blank): break
        pm=blank[pno].get_pixmap(dpi=DPI)
        d=page.get_text("dict")
        for block in d["blocks"]:
            if block["type"]!=0: continue
            for line in block["lines"]:
                for span in line["spans"]:
                    txt=span["text"].strip()
                    if not txt: continue
                    x0,y0,x1,y1=span["bbox"]
                    X0=max(0,int(x0*SCALE)); X1=min(pm.width,int(x1*SCALE)+1)
                    Y0=max(0,int(y0*SCALE)); Y1=min(pm.height,int(y1*SCALE)+1)
                    if X1<=X0 or Y1<=Y0: continue
                    vals=[]
                    sx=max(1,(X1-X0)//48); sy=max(1,(Y1-Y0)//10)
                    for y in range(Y0,Y1,sy):
                        for x in range(X0,X1,sx):
                            vals.append(pm.pixel(x,y)[:3])
                    if not vals: continue
                    col=span["color"]; ink=((col>>16)&255,(col>>8)&255,col&255)
                    med=tuple(int(statistics.median(v[i] for v in vals)) for i in range(3))
                    # share of sampled backdrop that is not near-white stock
                    nonwhite=sum(1 for v in vals if min(v)<235)/len(vals)
                    rows.append({"page":pno+1,"text":txt[:70],"ink":list(ink),
                        "backdrop":list(med),"artShare":round(nonwhite,3),
                        "contrast":round(ratio(ink,med),2),
                        "contrastWorst":round(min(ratio(ink,v) for v in vals),2)})
    return {"pages":len(doc),"spans":len(rows),
            "overArt":sum(1 for r in rows if r["artShare"]>0.5),
            "below3":sum(1 for r in rows if r["contrast"]<3),
            "below45":sum(1 for r in rows if r["contrast"]<4.5),
            "rows":rows}

if __name__=="__main__":
    name=sys.argv[1]; tag=sys.argv[2]
    out=audit(f"/tmp/w29/pdf/{tag}-{name}.pdf", f"/tmp/w29/pdf/{tag}-{name}-noink.pdf")
    json.dump(out,open(f"/tmp/w29/ink2-{name}-{tag}.json","w"),ensure_ascii=False,indent=1)
    bad=[r for r in out["rows"] if r["contrast"]<3]
    print(f"{name:10} pages {out['pages']:>3} spans {out['spans']:>5} over-art {out['overArt']:>3} below3:1 {out['below3']:>3} below4.5:1 {out['below45']:>3}")
    for r in bad[:8]:
        print(f"   p{r['page']} {r['contrast']:>6}:1 ink{r['ink']} on {r['backdrop']} art{r['artShare']} {r['text']!r}")
