import subprocess, json, shutil, re, os
ROOT="/tmp/dmr-w29fix"; ORIG="/tmp/w29/orig"
FILES={"paper-plate.css":"src/styles/article/paper-plate.css",
       "layout.tsx":"src/app/layout.tsx",
       "regression.test.ts":"tests/regression.test.ts"}
def restore():
    for base,rel in FILES.items(): shutil.copyfile(f"{ORIG}/{base}", f"{ROOT}/{rel}")
def edit(base, fn):
    p=f"{ROOT}/{FILES[base]}"; s=open(p).read(); s2=fn(s)
    assert s2!=s, "mutation was a no-op"
    open(p,'w').write(s2)
P="paper-plate.css"; L="layout.tsx"
PS="html body:has(.articleShell) .appShell .filmEntryPlate"
HS="html body .appShell .filmMediaFrameHero"
MUT=[
 ("M1 whole paper block removed", P, lambda s: s[:s.index("@media print {")]),
 ("M2 cascade forced on the plate", P, lambda s: s.replace("    display: block;\n    width: min(100%, 125mm);","    display: block !important;\n    width: min(100%, 125mm);",1)),
 ("M3 plate rule leaked to screen", P, lambda s: s.replace("@media print {",f"{PS} {{ display: block; }}\n@media print {{",1)),
 ("M4 plate keeps its screen ratio", P, lambda s: s.replace("    aspect-ratio: auto;\n    min-height: 0;\n    overflow: visible;\n    margin: 0 0 6mm;","    min-height: 0;\n    overflow: visible;\n    margin: 0 0 6mm;",1)),
 ("M5 plate keeps its viewport floor", P, lambda s: s.replace("    aspect-ratio: auto;\n    min-height: 0;","    aspect-ratio: auto;",1)),
 ("M6 plate clips again", P, lambda s: s.replace("    overflow: visible;\n    margin: 0 0 6mm;","    overflow: hidden;\n    margin: 0 0 6mm;",1)),
 ("M7 media wrapper loses its position", P, lambda s: s.replace(f"{PS} .filmEntryPlateMedia {{\n    position: relative;",f"{PS} .filmEntryPlateMedia {{\n    position: static;",1)),
 ("M8 editor's crop discarded", P, lambda s: s.replace("    aspect-ratio: 16 / 7;","    aspect-ratio: auto;",1)),
 ("M9 caption stays on the artwork", P, lambda s: s.replace(f"{PS} .filmEntryPlateCopy {{\n    position: static;",f"{PS} .filmEntryPlateCopy {{\n    position: absolute;",1)),
 ("M10 porthole hairline returns", P, lambda s: s.replace(f"{PS} .filmEntryPlateRing {{\n    display: none;\n  }}",f"{PS} .filmEntryPlateRing {{\n    display: block;\n  }}",1)),
 ("M11 scrim returns", P, lambda s: s.replace(f"{PS} .filmEntryPlateShade,\n  {PS} .filmEntryPlateRing {{",f"{PS} .filmEntryPlateRing {{",1)),
 ("M12 plate scope weakened", P, lambda s: s.replace(f"{PS} {{",".filmEntryPlate {",1)),
 ("M13 hero scoped to the essay only", P, lambda s: s.replace(HS,"html body:has(.articleShell) .appShell .filmMediaFrameHero")),
 ("M14 provenance label hidden", P, lambda s: s.replace(f"{HS} .frameMeta {{\n    position: static;",f"{HS} .frameMeta {{\n    display: none;\n    position: static;",1)),
 ("M15 hero label stays on the art", P, lambda s: s.replace(f"{HS} .frameMeta {{\n    position: static;",f"{HS} .frameMeta {{\n    position: absolute;",1)),
 ("M16 pointer plane keeps its zoom", P, lambda s: s.replace("    transform: none;\n    transition: none;","    transition: none;",1)),
 ("M17 sheet imported before screen sheets", L, lambda s: s.replace('import "../styles/article/paper-plate.css";\n','').replace('import "../styles/homepage.css";','import "../styles/article/paper-plate.css";\nimport "../styles/homepage.css";',1)),
 ("M18 essay grammar edited instead", P, lambda s: s.replace(f"{PS} .filmEntryPlateQuestion {{\n    display: block;\n    margin: 0;\n    max-width: none;",f"{PS} .filmEntryPlateQuestion {{\n    display: block;\n    margin: 0;",1)),
]
res=[]
for name,base,fn in MUT:
    restore()
    try: edit(base,fn)
    except AssertionError as e:
        res.append({"mutation":name,"error":str(e)}); print(f"{name:42} NO-OP"); continue
    r=subprocess.run(["node","--experimental-strip-types","scripts/run-regression-tests.mjs"],cwd=ROOT,capture_output=True,text=True)
    out=r.stdout+r.stderr
    m=re.search(r"^. fail (\d+)", out, re.M); n=int(m.group(1)) if m else -1
    res.append({"mutation":name,"failCount":n,"failed":sorted(set(re.findall(r"^✖ (.+?) \(", out, re.M)))})
    print(f"{name:42} fail={n}")
restore()
r=subprocess.run(["node","--experimental-strip-types","scripts/run-regression-tests.mjs"],cwd=ROOT,capture_output=True,text=True)
out=r.stdout+r.stderr
p=re.search(r"^. pass (\d+)",out,re.M); f=re.search(r"^. fail (\d+)",out,re.M)
print(f"RESTORED pass={p.group(1) if p else '?'} fail={f.group(1) if f else '?'}")
res.append({"restored":{"pass":int(p.group(1)) if p else None,"fail":int(f.group(1)) if f else None}})
json.dump(res,open("/tmp/w29/mutations.json","w"),ensure_ascii=False,indent=1)
