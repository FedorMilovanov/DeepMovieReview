"""W38 — ink collision between the edition cell's spilled checksum and its
column partner. A 50%-of-line-height threshold misses a real overlap: two lines
of 11.7pt that share 5.7pt of vertical extent still draw glyphs on top of each
other. Measure ANY vertical overlap above 2pt with horizontal overlap above 8pt.
"""
import sys, json
import pymupdf
MM=14*72/25.4
def lines_of(p):
    H=p.rect.height; out=[]
    for b in p.get_text("dict")["blocks"]:
        if b["type"]!=0: continue
        for l in b["lines"]:
            x0,y0,x1,y1=l["bbox"]
            if y1<=MM+0.6 or y0>=H-MM-0.6: continue
            s="".join(sp["text"] for sp in l["spans"]).strip()
            if s: out.append((x0,y0,x1,y1,s))
    return out
def collisions(path, minvo=2.0):
    d=pymupdf.open(path); hits=[]
    for i,p in enumerate(d):
        ls=lines_of(p)
        for a in range(len(ls)):
            for b in range(a+1,len(ls)):
                A,B=ls[a],ls[b]
                vo=min(A[3],B[3])-max(A[1],B[1])
                if vo<=minvo: continue
                ho=min(A[2],B[2])-max(A[0],B[0])
                if ho<=8: continue
                hits.append({"sheet":i+1,"vo":round(vo,2),"ho":round(ho,2),
                             "a":A[4][:70],"b":B[4][:70]})
    d.close(); return hits
if __name__=="__main__":
    rep={}
    for tag in sys.argv[1:]:
        h=collisions(f"/tmp/w38/pdf/stress-{tag}.pdf")
        rep[tag]=h
        print(f"{tag:6} stress collisions {len(h)}")
        for x in h: print(f"   p{x['sheet']} v={x['vo']}pt h={x['ho']}pt\n      A={x['a']!r}\n      B={x['b']!r}")
    json.dump(rep,open("/tmp/w38/stress-collision.json","w"),ensure_ascii=False,indent=1)
