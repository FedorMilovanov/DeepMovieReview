"""W38 — perturbation audit. At each of six offsets, is the checksum whole on
 BOTH occurrences, and does any line cross the right measure edge?"""
import json, re, sys
import pymupdf
MM=14*72/25.4; RIGHT=595.92-15*72/25.4
HASH="E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575"
ANCHORS=["SHA-256", "английскиесубтитры;SHA-256"]
def analyse(path):
    d=pymupdf.open(path); sheets=len(d); flat=""; spill=[]
    for i,p in enumerate(d):
        H=p.rect.height; parts=[]
        for b in p.get_text("dict")["blocks"]:
            if b["type"]!=0: continue
            for l in b["lines"]:
                x0,y0,x1,y1=l["bbox"]
                if y1<=MM+0.6 or y0>=H-MM-0.6: continue
                s="".join(sp["text"] for sp in l["spans"])
                if s.strip():
                    parts.append(s)
                    if x1>RIGHT+0.5: spill.append((i+1,round(x1-RIGHT,2),s[:60]))
        flat+=re.sub(r"\s+","","".join(parts))
    d.close()
    # occurrence 1: edition cell, ends with ';  ' occurrence 2: locator, ends '.'
    whole_semi=flat.count(HASH+";")
    whole_dot=flat.count(HASH+".")
    # the locator occurrence specifically, anchored by its own preceding prose
    a="английскиесубтитры;SHA-256"
    at=flat.find(a)
    loc=flat[at+len(a):at+len(a)+len(HASH)+1] if at>=0 else None
    return {"sheets":sheets,"wholeSemi":whole_semi,"wholeDot":whole_dot,
            "locatorWhole":loc==HASH+".","locatorGot":(loc or "")[:70],
            "spill":spill}
if __name__=="__main__":
    rep={}
    for tag in sys.argv[1:]:
        rows={}
        for mm in (0,4,8,12,16,20):
            rows[mm]=analyse(f"/tmp/w38/pdf/pert-{tag}-{mm}.pdf")
        rep[tag]=rows
        ok=sum(1 for r in rows.values() if r["locatorWhole"])
        sp=sum(len(r["spill"]) for r in rows.values())
        print(f"{tag:6} locator whole at {ok}/6 offsets   lines past measure {sp}   sheets {[r['sheets'] for r in rows.values()]}")
        for mm,r in rows.items():
            if not r["locatorWhole"]:
                print(f"   {mm:2}mm truncated: {r['locatorGot']!r}")
    json.dump(rep,open("/tmp/w38/perturbation.json","w"),ensure_ascii=False,indent=1)
