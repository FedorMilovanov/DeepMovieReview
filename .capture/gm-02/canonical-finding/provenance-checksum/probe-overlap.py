"""W38 — does the edition cell's spill collide with its neighbour on paper?
The meta strong overflows its 338.5px cell by 259px at the print measure. It stays
inside the page, so nothing is lost — but does it overprint the adjacent column?
"""
import sys, json
import pymupdf
MM = 14 * 72 / 25.4
ROUTES = ["truman","making","fast","pilot","second","methodology","home","films",
          "living-frame","six-lenses","moral-lens","scene-autopsy","narrative","observatory"]
def lines_of(page):
    H = page.rect.height; out=[]
    for b in page.get_text("dict")["blocks"]:
        if b["type"]!=0: continue
        for l in b["lines"]:
            x0,y0,x1,y1=l["bbox"]
            if y1<=MM+0.6 or y0>=H-MM-0.6: continue
            s="".join(sp["text"] for sp in l["spans"]).strip()
            if s: out.append((x0,y0,x1,y1,s))
    return out
def overlaps(page):
    ls=lines_of(page); hits=[]
    for i in range(len(ls)):
        for j in range(i+1,len(ls)):
            a,b=ls[i],ls[j]
            vo=min(a[3],b[3])-max(a[1],b[1])
            if vo<=0: continue
            smaller=min(a[3]-a[1],b[3]-b[1])
            if smaller<=0 or vo/smaller<0.5: continue
            ho=min(a[2],b[2])-max(a[0],b[0])
            if ho<=8: continue
            hits.append({"a":a[4][:60],"b":b[4][:60],"overlapPt":round(vo,1)})
    return hits
if __name__=="__main__":
    rep={}
    for tag in sys.argv[1:]:
        total=0; per={}
        for r in ROUTES:
            d=pymupdf.open(f"/tmp/w38/pdf/{tag}-{r}.pdf")
            hits=[]
            for i,p in enumerate(d):
                for h in overlaps(p): hits.append({"sheet":i+1,**h})
            d.close()
            per[r]=hits; total+=len(hits)
        rep[tag]={"total":total,"per":per}
        print(f"{tag:10} overprinting line pairs {total}")
        for r,hs in per.items():
            for h in hs[:3]: print(f"   {r} p{h['sheet']} {h['overlapPt']}pt {h['a']!r} / {h['b']!r}")
    json.dump(rep,open("/tmp/w38/overlap.json","w"),ensure_ascii=False,indent=1)
