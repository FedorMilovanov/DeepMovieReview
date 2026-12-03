"""Stranded headings, strictly: the last block on a page is a heading or a label,
with no body text after it on that page. A heading whose standfirst follows on
the same page is NOT stranded — that is ordinary typography.
"""
import pymupdf, json, sys, statistics, re, os

MARGIN=14*72/25.4

def blocks_of(page):
    out=[]
    for b in page.get_text("dict")["blocks"]:
        if b["type"]!=0: continue
        lines=[]
        for l in b["lines"]:
            txt="".join(s["text"] for s in l["spans"]).strip()
            if not txt: continue
            size=max(s["size"] for s in l["spans"])
            lines.append({"t":txt,"size":round(size,1),"y0":l["bbox"][1],"y1":l["bbox"][3]})
        if lines: out.append({"y0":min(l["y0"] for l in lines),"y1":max(l["y1"] for l in lines),"lines":lines})
    out.sort(key=lambda b:b["y0"])
    return out

def audit(path, tails=frozenset()):
    doc=pymupdf.open(path); pages=[]; stranded=[]
    for pno,page in enumerate(doc):
        bs=blocks_of(page)
        H=page.rect.height; band=H-2*MARGIN
        if not bs:
            pages.append({"page":pno+1,"blocks":0,"fill":0.0,"empty":True}); continue
        top=bs[0]["y0"]; bot=bs[-1]["y1"]
        chars=sum(len(l["t"]) for b in bs for l in b["lines"])
        pages.append({"page":pno+1,"blocks":len(bs),"chars":chars,
                      "fill":round((bot-top)/band,4),"empty":False,
                      "tail":[{"t":l["t"][:70],"size":l["size"]} for l in bs[-1]["lines"]],
                      "head":[{"t":l["t"][:70],"size":l["size"]} for l in bs[0]["lines"]]})
        if pno==len(doc)-1: continue
        last=bs[-1]
        sizes=[l["size"] for l in last["lines"]]
        # heading block: every line is display-size, or a lone small-caps label
        block_text=" ".join(l["t"] for l in last["lines"])
        # A heading is short. A long lead paragraph set large is body text, and
        # counting it as a heading was a false positive of the first probe.
        is_heading=all(s>=13.0 for s in sizes) and len(block_text)<=120
        is_label=len(last["lines"])==1 and sizes[0]<=10.0 and last["lines"][0]["t"].isupper()
        if is_label:
            key=re.sub(r"[^A-ZА-ЯЁ0-9]","",block_text.upper())
            if key in tails: is_label=False
        if is_heading or is_label:
            nxt=blocks_of(doc[pno+1])
            stranded.append({"page":pno+1,"kind":"heading" if is_heading else "label",
                             "text":" / ".join(l["t"] for l in last["lines"])[:90],
                             "size":max(sizes),"y0":round(last["y0"],1),
                             "nextPageStarts":(" / ".join(l["t"] for l in nxt[0]["lines"])[:70]) if nxt else None})
    sparse=[p["page"] for p in pages[:-1] if not p.get("empty") and p["fill"]<0.35]
    return {"file":path,"pages":len(doc),
            "emptyPages":[p["page"] for p in pages if p.get("empty")],
            "sparsePages":sparse,"stranded":stranded,
            "medianFill":round(statistics.median([p["fill"] for p in pages if not p.get("empty")]),4),
            "pageDetail":pages}

if __name__=="__main__":
    name,tag=sys.argv[1],sys.argv[2]
    tails=set()
    if os.path.exists("/tmp/w31/tails.json"):
        tails=set(json.load(open("/tmp/w31/tails.json")).get(name,[]))
    out=audit(f"/tmp/w31/pdf/{tag}-{name}.pdf", tails)
    json.dump(out,open(f"/tmp/w31/pag2-{name}-{tag}.json","w"),ensure_ascii=False,indent=1)
    print(f"{name:13} pages {out['pages']:>3} empty {out['emptyPages']} sparse {out['sparsePages']} stranded {len(out['stranded'])}")
    for s in out["stranded"]:
        print(f"   p{s['page']} [{s['kind']}] {s['size']}pt {s['text']!r} -> p{s['page']+1} starts {s['nextPageStarts']!r}")
