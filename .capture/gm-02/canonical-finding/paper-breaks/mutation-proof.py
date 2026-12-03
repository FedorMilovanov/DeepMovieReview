import subprocess, json, shutil, re, os
ROOT="/tmp/dmr-w31fix"; ORIG="/tmp/w31/orig"
FILES={"breaks.css":"src/styles/shell/paper-breaks.css",
       "layout.tsx":"src/app/layout.tsx",
       "lab.module.css":"src/components/labs/relationship-observatory-lab.module.css",
       "paper.css":"src/styles/shell/paper.css",
       "discovery.css":"src/styles/home/discovery.css"}
os.makedirs(ORIG,exist_ok=True)
for base,rel in FILES.items():
    if not os.path.exists(f"{ORIG}/{base}"): shutil.copyfile(f"{ROOT}/{rel}",f"{ORIG}/{base}")
def restore():
    for base,rel in FILES.items(): shutil.copyfile(f"{ORIG}/{base}",f"{ROOT}/{rel}")
def edit(base, fn):
    p=f"{ROOT}/{FILES[base]}"; s=open(p).read(); s2=fn(s)
    assert s2!=s, "mutation was a no-op"
    open(p,'w').write(s2)
B="breaks.css"; L="layout.tsx"; M="lab.module.css"
S="html body .appShell :where"
HEAD=f"{S}(h1, h2, h3, h4, h5, h6) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
LAB=f"{S}(.sectionIndex, .microLabel, .coverReelKicker) {{\n    break-after: avoid;\n    page-break-after: avoid;\n  }}"
GRP=f"{S}(.articleSectionHead, .coverReelHead, .articleSectionHead h2) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
BA=f"{S}(.coverReelHead, .articleSectionHead) {{\n    break-after: avoid;\n    page-break-after: avoid;\n  }}"
SRC=f"{S}(.productionSourceEntry) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
SUMI=f"{S}(summary) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
SUMA=f"{S}(summary) {{\n    break-after: avoid;\n    page-break-after: avoid;\n  }}"
CRAFT=f"{S}(.filmCraftGrid) {{\n    display: block;\n  }}"
CARDS=f"{S}(.characterGrid, .coverReel) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
CLAIM=f"{S}(.evidenceMapClaim) {{\n    break-inside: avoid;\n    page-break-inside: avoid;\n  }}"
MUT=[
 ("M1 paper block removed", B, lambda s: s[:s.index("@media print {")]),
 ("M2 cascade forced", B, lambda s: s.replace(HEAD, HEAD.replace("break-inside: avoid;","break-inside: avoid !important;"),1)),
 ("M3 rule leaked to screen", B, lambda s: s.replace("@media print {", f"{S}(summary) {{ break-inside: avoid; }}\n@media print {{",1)),
 ("M4 heading may split inside", B, lambda s: s.replace(HEAD, f"{S}(h1, h2, h3, h4, h5, h6) {{\n    page-break-inside: avoid;\n  }}",1)),
 ("M5 heading legacy property dropped", B, lambda s: s.replace(HEAD, f"{S}(h1, h2, h3, h4, h5, h6) {{\n    break-inside: avoid;\n  }}",1)),
 ("M6 label hands the break back", B, lambda s: s.replace(LAB, LAB.replace("break-after: avoid","break-after: auto"),1)),
 ("M7 label rule deleted", B, lambda s: s.replace(LAB,"",1)),
 ("M8 number may separate from title", B, lambda s: s.replace(GRP,"",1)),
 ("M9 group loses break-after", B, lambda s: s.replace(BA,"",1)),
 ("M10 citation may split", B, lambda s: s.replace(SRC,"",1)),
 ("M11 reference chips may leave the claim", B, lambda s: s.replace(f"{S}(.productionRefs) {{\n    break-before: avoid;\n    page-break-before: avoid;\n  }}","",1)),
 ("M12 summary may split inside", B, lambda s: s.replace(SUMI,"",1)),
 ("M13 summary may end a page", B, lambda s: s.replace(SUMA,"",1)),
 ("M14 craft grid stays a grid", B, lambda s: s.replace(CRAFT, f"{S}(.filmCraftGrid) {{\n    display: grid;\n  }}",1)),
 ("M15 block flow loses the separator", B, lambda s: s.replace(f"{S}(.filmCraftGrid) > * + * {{\n    margin-top: 1px;\n  }}","",1)),
 ("M16 short card grid may split", B, lambda s: s.replace(CARDS,"",1)),
 ("M17 evidence claim may split", B, lambda s: s.replace(CLAIM,"",1)),
 ("M18 scope weakened to one class", B, lambda s: s.replace(f"{S}(summary) {{\n    break-inside","summary {\n    break-inside",1)),
 ("M19 scope tied to the essay", B, lambda s: s.replace("html body .appShell","html body:has(.articleShell) .appShell")),
 ("M20 rejected sibling rule returns", B, lambda s: s.replace("@media print {", f"@media print {{\n  {S}(h1, h2, h3, h4) + * {{\n    break-before: avoid;\n  }}",1)),
 ("M21 whole section made unbreakable", B, lambda s: s.replace("@media print {", f"@media print {{\n  html body .appShell .sectionShell {{\n    break-inside: avoid;\n  }}",1)),
 ("M22 printed appearance edited", B, lambda s: s.replace(CRAFT, f"{S}(.filmCraftGrid) {{\n    display: block;\n    padding: 4mm;\n  }}",1)),
 ("M23 content hidden to fix pagination", B, lambda s: s.replace(CLAIM, f"{S}(.evidenceMapClaim) {{\n    display: none;\n  }}",1)),
 ("M24 module kicker rule removed", M, lambda s: s.replace("  .labShell .rules .kicker { break-after: avoid; page-break-after: avoid; }\n","",1)),
 ("M25 module heading rule removed", M, lambda s: s.replace("  .labShell .rules .kicker + h2 { break-inside: avoid; page-break-inside: avoid; }\n","",1)),
 ("M26 module rules block unbreakable", M, lambda s: s.replace("  .labShell .rules .kicker { break-after: avoid;","  .rules { break-inside: avoid; }\n  .labShell .rules .kicker { break-after: avoid;",1)),
 ("M27 import removed", L, lambda s: s.replace('import "../styles/shell/paper-breaks.css";\n',"",1)),
 ("M28 import before screen sheets", L, lambda s: s.replace('import "../styles/shell/paper-breaks.css";\n',"",1).replace('import "../styles/homepage.css";','import "../styles/shell/paper-breaks.css";\nimport "../styles/homepage.css";',1)),
 ("M29 journal grammar rewritten", "paper.css", lambda s: s.replace(":where(h1, h2, h3, h4, summary, figcaption, .sectionIndex) {\n    break-after: avoid;",":where(h1, h2, h3, h4, summary, figcaption, .sectionIndex) {\n    break-after: auto;",1)),
 ("M30 screen card grid edited", "discovery.css", lambda s: s.replace(".characterGrid {\n  display: grid;\n  grid-template-columns: repeat(2, 1fr);",".characterGrid {\n  display: block;\n  grid-template-columns: repeat(2, 1fr);",1)),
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
json.dump(res,open("/tmp/w31/mutations.json","w"),ensure_ascii=False,indent=1)
