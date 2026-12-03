"""Screen must not move: РЕД.103 is a print-only sheet."""
import pymupdf, os, json, sys

OUT="/tmp/w31/screen"
rows=[]
for f in sorted(os.listdir(OUT)):
    if not f.endswith("-a.png"): continue
    b=f[:-6]+"-b.png"
    pa=pymupdf.Pixmap(os.path.join(OUT,f)); pb=pymupdf.Pixmap(os.path.join(OUT,b))
    if (pa.width,pa.height)!=(pb.width,pb.height):
        rows.append({"pair":f[:-6],"size":[pa.width,pa.height,pb.width,pb.height],"diffPx":-1}); continue
    sa=pa.samples; sb=pb.samples; n=pa.n
    diff=0; total=pa.width*pa.height
    for i in range(0,len(sa),n):
        if abs(sa[i]-sb[i])>2 or abs(sa[i+1]-sb[i+1])>2 or abs(sa[i+2]-sb[i+2])>2: diff+=1
    rows.append({"pair":f[:-6],"w":pa.width,"h":pa.height,"diffPx":diff,
                 "diffPct":round(100*diff/total,4)})
json.dump(rows,open("/tmp/w31/screen-diff.json","w"),indent=1)
for r in rows: print(f"{r['pair']:34} {r.get('w')}x{r.get('h')} diff {r['diffPx']} px  {r.get('diffPct')}%")
print("pairs",len(rows),"nonzero",sum(1 for r in rows if r["diffPx"]!=0))
