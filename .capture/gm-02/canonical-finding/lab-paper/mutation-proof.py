import subprocess, json, shutil, re, os, glob
ROOT="/tmp/dmr-w28fix"; ORIG="/tmp/w28/orig"
FILES={os.path.basename(p):f"src/components/labs/{os.path.basename(p)}" for p in glob.glob(f"{ORIG}/*-lab.module.css")}
def restore():
    for base,rel in FILES.items(): shutil.copyfile(f"{ORIG}/{base}", f"{ROOT}/{rel}")
def edit(base, fn):
    p=f"{ROOT}/{FILES[base]}"; s=open(p).read(); s2=fn(s)
    assert s2!=s, "mutation was a no-op"
    open(p,'w').write(s2)
def drop_print(s):
    i=s.index("/* ── Paper ")
    return s[:i]
LF="living-frame-lab.module.css"; SL="six-lenses-lab.module.css"; ML="moral-lens-lab.module.css"
NP="narrative-permission-lab.module.css"; RO="relationship-observatory-lab.module.css"; SA="scene-autopsy-lab.module.css"
MUT=[
 ("M1 living-frame paper block removed", LF, drop_print),
 ("M2 entry selector weakened to one class", SL, lambda s: s.replace(".labShell .experience .lensRail .lensButton {",".lensButton {",1)),
 ("M3 cascade forced in moral-lens", ML, lambda s: s.replace("    display: block;\n    width: 100%;","    display: block !important;\n    width: 100%;",1)),
 ("M4 entry rule leaked to screen", NP, lambda s: s.replace("@media print {\n  .labShell .field .assessmentGrid .subjectList button {",".labShell .field .assessmentGrid .subjectList button { display: block; }\n@media print {\n  .labShell .field .assessmentGrid .subjectList button {",1)),
 ("M5 justify-self reset removed", SA, lambda s: s.replace(" > * { display: block; justify-self: start; }"," > * { display: block; }",1)),
 ("M6 trace dot hide removed", RO, lambda s: s.replace("  .labShell .traceWrap .eventRail .eventButton .eventDot { display: none; }\n","")),
 ("M7 trace dot hide weakened", RO, lambda s: s.replace(".labShell .traceWrap .eventRail .eventButton .eventDot { display: none; }",".eventDot { display: none; }")),
 ("M8 benchmark toggle printed as prose", LF, lambda s: s.replace("  .variantControls { display: block; grid-template-columns: none; }","  .depthToggle { display: block; }\n  .variantControls { display: block; grid-template-columns: none; }",1)),
 ("M9 fixture layers return to the sheet", LF, lambda s: s.replace("  .layer,\n  .opticalLayer { display: none; }\n","")),
 ("M10 six-lenses scene returns", SL, lambda s: s.replace("  .scene,\n  .annotationPoint { display: none; }","  .annotationPoint { display: none; }",1)),
 ("M11 scene pointer markers return", SA, lambda s: s.replace("  .anchor { display: none; }\n","")),
 ("M12 fixture keeps its enforced height", LF, lambda s: s.replace(".frame { aspect-ratio: auto; min-height: 0; overflow: visible; border: 0; }",".frame { aspect-ratio: auto; overflow: visible; border: 0; }")),
 ("M13 entry stops being a block", ML, lambda s: s.replace("    display: block;\n    width: 100%;","    width: 100%;",1)),
 ("M14 category strands on its own line", RO, lambda s: s.replace("  .eventText { display: contents; }\n","")),
 ("M15 rail keeps its columns", NP, lambda s: s.replace("  .subjectList { display: block; grid-template-columns: none; }\n","")),
 ("M16 entry may split across pages", RO, lambda s: s.replace("    break-inside: avoid;\n    page-break-inside: avoid;","",1)),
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
    fails=sorted(set(re.findall(r"^✖ (.+?) \(", out, re.M)))
    res.append({"mutation":name,"failCount":n,"failed":fails})
    print(f"{name:44} fail={n}")
restore()
r=subprocess.run(["node","--experimental-strip-types","scripts/run-regression-tests.mjs"],cwd=ROOT,capture_output=True,text=True)
out=r.stdout+r.stderr
p=re.search(r"^. pass (\d+)",out,re.M); f=re.search(r"^. fail (\d+)",out,re.M)
print(f"RESTORED pass={p.group(1) if p else '?'} fail={f.group(1) if f else '?'}")
res.append({"restored":{"pass":int(p.group(1)) if p else None,"fail":int(f.group(1)) if f else None}})
json.dump(res,open("/tmp/w28/mutations.json","w"),ensure_ascii=False,indent=1)
