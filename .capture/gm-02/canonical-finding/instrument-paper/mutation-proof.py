import subprocess, json, shutil, re
ROOT="/tmp/dmr-w30fix"; ORIG="/tmp/w30/orig"
FILES={"paper-instruments.css":"src/styles/shell/paper-instruments.css",
       "layout.tsx":"src/app/layout.tsx",
       "regression.test.ts":"tests/regression.test.ts",
       "discovery.css":"src/styles/home/discovery.css"}
def restore():
    for base,rel in FILES.items(): shutil.copyfile(f"{ORIG}/{base}", f"{ROOT}/{rel}")
def edit(base, fn):
    p=f"{ROOT}/{FILES[base]}"; s=open(p).read(); s2=fn(s)
    assert s2!=s, "mutation was a no-op"
    open(p,'w').write(s2)
P="paper-instruments.css"; L="layout.tsx"; D="discovery.css"
S="html body .appShell .meaningGrid"
MUT=[
 ("M1 whole paper block removed", P, lambda s: s[:s.index("@media print {")]),
 ("M2 cascade forced", P, lambda s: s.replace("    display: block;\n    margin-top: 4mm;","    display: block !important;\n    margin-top: 4mm;",1)),
 ("M3 rule leaked to screen", P, lambda s: s.replace("@media print {",f"{S} {{ display: block; }}\n@media print {{",1)),
 ("M4 card floor returns", P, lambda s: s.replace("    min-height: 0;\n    padding: 1.6mm 0;","    padding: 1.6mm 0;",1)),
 ("M5 screen padding carried over", P, lambda s: s.replace("    padding: 1.6mm 0;","    padding: 24px;",1)),
 ("M6 row stops being a label/value pair", P, lambda s: s.replace(f"{S} > div {{\n    display: grid;",f"{S} > div {{\n    display: block;",1)),
 ("M7 label column loses its measure", P, lambda s: s.replace("    grid-template-columns: 42mm 1fr;","    grid-template-columns: 1fr;",1)),
 ("M8 baseline alignment dropped", P, lambda s: s.replace("    align-items: baseline;\n","",1)),
 ("M9 row hairline dropped", P, lambda s: s.replace(f"{S} > div {{\n    display: grid;\n    grid-template-columns: 42mm 1fr;\n    gap: 0 4mm;\n    align-items: baseline;\n    min-height: 0;\n    padding: 1.6mm 0;\n    background: transparent;\n    border-bottom: 1px solid #c6c6c6;",f"{S} > div {{\n    display: grid;\n    grid-template-columns: 42mm 1fr;\n    gap: 0 4mm;\n    align-items: baseline;\n    min-height: 0;\n    padding: 1.6mm 0;\n    background: transparent;",1)),
 ("M10 row may split across pages", P, lambda s: s.replace("    break-inside: avoid;\n    page-break-inside: avoid;","",1)),
 ("M11 grid keeps its background hairlines", P, lambda s: s.replace("    background: transparent;\n    border: 0;\n    border-top: 1px solid #c6c6c6;","    border: 0;\n    border-top: 1px solid #c6c6c6;",1)),
 ("M12 scope weakened to one class", P, lambda s: s.replace(f"{S} {{",".meaningGrid {",1)),
 ("M13 scope tied to the essay", P, lambda s: s.replace(S,"html body:has(.articleShell) .appShell .meaningGrid")),
 ("M14 value held to screen measure", P, lambda s: s.replace(f"{S} strong {{\n    font-size: 10.5pt;\n    line-height: 1.35;\n    font-weight: 600;\n    max-width: none;",f"{S} strong {{\n    font-size: 10.5pt;\n    line-height: 1.35;\n    font-weight: 600;",1)),
 ("M15 sheet imported before screen sheets", L, lambda s: s.replace('import "../styles/shell/paper-instruments.css";\n','').replace('import "../styles/homepage.css";','import "../styles/shell/paper-instruments.css";\nimport "../styles/homepage.css";',1)),
 ("M16 screen card floor edited instead", D, lambda s: s.replace(".meaningGrid > div {\n  min-height: 150px;",".meaningGrid > div {\n  min-height: 0;",1)),
]
res=[]
for name,base,fn in MUT:
    restore()
    try: edit(base,fn)
    except AssertionError as e:
        res.append({"mutation":name,"error":str(e)}); print(f"{name:44} NO-OP"); continue
    r=subprocess.run(["node","--experimental-strip-types","scripts/run-regression-tests.mjs"],cwd=ROOT,capture_output=True,text=True)
    out=r.stdout+r.stderr
    m=re.search(r"^. fail (\d+)", out, re.M); n=int(m.group(1)) if m else -1
    res.append({"mutation":name,"failCount":n,"failed":sorted(set(re.findall(r"^✖ (.+?) \(", out, re.M)))})
    print(f"{name:44} fail={n}")
restore()
r=subprocess.run(["node","--experimental-strip-types","scripts/run-regression-tests.mjs"],cwd=ROOT,capture_output=True,text=True)
out=r.stdout+r.stderr
p=re.search(r"^. pass (\d+)",out,re.M); f=re.search(r"^. fail (\d+)",out,re.M)
print(f"RESTORED pass={p.group(1) if p else '?'} fail={f.group(1) if f else '?'}")
res.append({"restored":{"pass":int(p.group(1)) if p else None,"fail":int(f.group(1)) if f else None}})
json.dump(res,open("/tmp/w30/mutations.json","w"),ensure_ascii=False,indent=1)
