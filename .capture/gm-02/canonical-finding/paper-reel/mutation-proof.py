import subprocess, json, shutil, re, os
ROOT="/tmp/dmr-w32fix"; ORIG="/tmp/w32/orig"
FILES={"reel.css":"src/styles/shell/paper-reel.css",
       "layout.tsx":"src/app/layout.tsx",
       "lab.module.css":"src/components/labs/living-frame-lab.module.css",
       "cover-reel.css":"src/styles/home/cover-reel.css",
       "breaks.css":"src/styles/shell/paper-breaks.css"}
os.makedirs(ORIG,exist_ok=True)
for base,rel in FILES.items():
    if not os.path.exists(f"{ORIG}/{base}"): shutil.copyfile(f"{ROOT}/{rel}",f"{ORIG}/{base}")
def restore():
    for base,rel in FILES.items(): shutil.copyfile(f"{ORIG}/{base}",f"{ROOT}/{rel}")
def edit(base, fn):
    p=f"{ROOT}/{FILES[base]}"; s=open(p).read(); s2=fn(s)
    assert s2!=s, "mutation was a no-op"
    open(p,'w').write(s2)
R="reel.css"; L="layout.tsx"; M="lab.module.css"; C="cover-reel.css"
S="html body .appShell :where"
TRACK=f"{S}(.coverReelTrack) {{\n    display: block;\n    overflow-x: visible;\n    scroll-snap-type: none;\n    margin: 0;\n    padding: 0 0 1rem;\n  }}"
CARD=f"{S}(.coverReelCard) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
GAP=f"{S}(.coverReelTrack) > * + * {{\n    margin-top: 1rem;\n  }}"
LAB="  .labShell .experimentTopline { break-after: avoid; page-break-after: avoid; }"
MUT=[
 ("M1 paper block removed", R, lambda s: s[:s.index("@media print {")]),
 ("M2 cascade forced", R, lambda s: s.replace("display: block;","display: block !important;",1)),
 ("M3 rule leaked to screen", R, lambda s: s.replace("@media print {", f"{S}(.coverReelTrack) {{ display: block; }}\n@media print {{",1)),
 ("M4 track stays a grid", R, lambda s: s.replace(TRACK, TRACK.replace("display: block;","display: grid;"),1)),
 ("M5 track clips again", R, lambda s: s.replace(TRACK, TRACK.replace("overflow-x: visible;","overflow-x: auto;"),1)),
 ("M6 overflow declaration dropped", R, lambda s: s.replace(TRACK, TRACK.replace("    overflow-x: visible;\n",""),1)),
 ("M7 snapping kept on paper", R, lambda s: s.replace(TRACK, TRACK.replace("    scroll-snap-type: none;\n",""),1)),
 ("M8 hover buffer kept on paper", R, lambda s: s.replace(TRACK, TRACK.replace("    margin: 0;\n",""),1)),
 ("M9 gap lost between covers", R, lambda s: s.replace(GAP,"",1)),
 ("M10 cover may split", R, lambda s: s.replace(CARD, f"{S}(.coverReelCard) {{\n    page-break-inside: avoid;\n  }}",1)),
 ("M11 cover legacy property dropped", R, lambda s: s.replace(CARD, f"{S}(.coverReelCard) {{\n    break-inside: avoid;\n  }}",1)),
 ("M12 column flow returns", R, lambda s: s.replace(TRACK, TRACK.replace("display: block;","display: grid;\n    grid-auto-flow: column;"),1)),
 ("M13 cover hidden instead of printed", R, lambda s: s.replace(CARD, f"{S}(.coverReelCard) {{\n    display: none;\n  }}",1)),
 ("M14 scope ratio edited", R, lambda s: s.replace(CARD, CARD.replace("break-inside: avoid;","aspect-ratio: 16/9;\n    break-inside: avoid;"),1)),
 ("M15 corner radius edited", R, lambda s: s.replace(CARD, CARD.replace("break-inside: avoid;","border-radius: 0;\n    break-inside: avoid;"),1)),
 ("M16 scope weakened to one class", R, lambda s: s.replace(f"{S}(.coverReelCard) {{", ".coverReelCard {",1)),
 ("M17 scope tied to a focus state", R, lambda s: s.replace("html body .appShell","html body .appShell:has(.coverReelLink:focus-visible)")),
 ("M18 import removed", L, lambda s: s.replace('import "../styles/shell/paper-reel.css";\n',"",1)),
 ("M19 import before screen sheets", L, lambda s: s.replace('import "../styles/shell/paper-reel.css";\n',"",1).replace('import "../styles/homepage.css";','import "../styles/shell/paper-reel.css";\nimport "../styles/homepage.css";',1)),
 ("M20 screen column flow edited", C, lambda s: s.replace("grid-auto-flow:column;","",1)),
 ("M21 screen scroll edited", C, lambda s: s.replace("overflow-x:auto;","",1)),
 ("M22 screen scope ratio edited", C, lambda s: s.replace("aspect-ratio:2.39/1;","aspect-ratio:16/9;",1)),
 ("M23 module topline rule removed", M, lambda s: s.replace(LAB+"\n","",1)),
 ("M24 module legacy property dropped", M, lambda s: s.replace(LAB,"  .labShell .experimentTopline { break-after: avoid; }",1)),
 ("M25 module experiment unbreakable", M, lambda s: s.replace(LAB,"  .experiment { break-inside: avoid; }\n"+LAB,1)),
 ("M26 heading sheet edited instead", "breaks.css", lambda s: s.replace("@media print {","@media print {\n  html body .appShell :where(.coverReelTrack) { display: block; }",1)),
 ("M27 caption stays on the photo", R, lambda s: s.replace("html body .appShell :where(.coverReelCaption) {\n    position: static;","html body .appShell :where(.coverReelCaption) {\n    position: absolute;",1)),
 ("M28 caption keeps its flex row", R, lambda s: s.replace("html body .appShell :where(.coverReelCaption) {\n    position: static;\n    inset: auto;\n    display: block;","html body .appShell :where(.coverReelCaption) {\n    position: static;\n    inset: auto;\n    display: flex;",1)),
 ("M29 art loses its scope ratio", R, lambda s: s.replace("    aspect-ratio: 2.39 / 1;","    aspect-ratio: 16 / 9;",1)),
 ("M30 media stays absolute", R, lambda s: s.replace("html body .appShell :where(.coverReelMedia) {\n    position: relative;","html body .appShell :where(.coverReelMedia) {\n    position: absolute;",1)),
 ("M31 link keeps paint containment", R, lambda s: s.replace("    contain: none;","    contain: paint;",1)),
 ("M32 link keeps the art ratio", R, lambda s: s.replace("html body .appShell :where(.coverReelLink) {\n    display: block;\n    aspect-ratio: auto;","html body .appShell :where(.coverReelLink) {\n    display: block;\n    aspect-ratio: 2.39 / 1;",1)),
 ("M33 scrim kept on paper", R, lambda s: s.replace("  html body .appShell :where(.coverReelScrim) {\n    display: none;\n  }","",1)),
 ("M34 a cover hidden too", R, lambda s: s.replace("html body .appShell :where(.coverReelTitle) {\n    display: block;","html body .appShell :where(.coverReelTitle) {\n    display: none;",1)),
 ("M35 index pill kept", R, lambda s: s.replace("html body .appShell :where(.coverReelIndex) {\n    position: static;","html body .appShell :where(.coverReelIndex) {\n    position: absolute;",1)),
 ("M36 cover type recoloured", R, lambda s: s.replace("html body .appShell :where(.coverReelTitle) {\n    display: block;","html body .appShell :where(.coverReelTitle) {\n    display: block;\n    color: #e8cba1;",1)),
 ("M37 cover corners squared", R, lambda s: s.replace("html body .appShell :where(.coverReelTitle) {\n    display: block;","html body .appShell :where(.coverReelTitle) {\n    display: block;\n    border-radius: 0;",1)),
 ("M38 poster rule added", R, lambda s: s.replace("html body .appShell :where(.coverReelTitle) {","html body .appShell :where(.coverReelPoster) {\n    display: block;\n  }\n  html body .appShell :where(.coverReelTitle) {",1)),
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
json.dump(res,open("/tmp/w32/mutations.json","w"),ensure_ascii=False,indent=1)
