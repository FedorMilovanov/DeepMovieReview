"""РЕД.106 — is the cited source findable from the ink on the sheet?

The PDF keeps link annotations, so a PDF reader can click. A printed sheet cannot.
For every external link the print DOM shows, this asks whether its address is
present as TEXT in the PDF: the whole address, or at least its host.
"""
import json, re, sys
import pymupdf

TAG = sys.argv[1] if len(sys.argv) > 1 else "before"
OUT = "/tmp/w34"
links = json.load(open(f"{OUT}/links-{TAG}.json"))


def norm(t):
    return re.sub(r"[^0-9A-Za-z]", "", t).lower()


rows = []
for route in sorted({r["route"] for r in links}):
    doc = pymupdf.open(f"{OUT}/pdf/{TAG}-{route}.pdf")
    text = norm("".join(p.get_text() for p in doc))
    annots = sum(len(p.get_links()) for p in doc)
    ext = [l for l in links if l["route"] == route]
    full = host = neither = 0
    detail = []
    for l in ext:
        href = l["href"]
        h = re.sub(r"^https?://", "", href).split("/")[0]
        has_full = norm(href) in text
        has_host = norm(h) in text
        if has_full: full += 1
        elif has_host: host += 1
        else: neither += 1
        detail.append({"href": href, "text": l["text"], "chain": l["chain"],
                       "full": has_full, "host": has_host})
    rows.append({"route": route, "pages": len(doc), "externalLinks": len(ext),
                 "addressInInk": full, "hostOnlyInInk": host, "nothingInInk": neither,
                 "linkAnnotations": annots, "detail": detail})
    print(f"{route:14} pages {len(doc):3} links {len(ext):3}  full address in ink {full:3}  host only {host:3}  nothing {neither:3}  annotations {annots:3}")

summary = {"tag": TAG,
           "externalLinks": sum(r["externalLinks"] for r in rows),
           "addressInInk": sum(r["addressInInk"] for r in rows),
           "hostOnlyInInk": sum(r["hostOnlyInInk"] for r in rows),
           "nothingInInk": sum(r["nothingInInk"] for r in rows),
           "pages": sum(r["pages"] for r in rows),
           "linkAnnotations": sum(r["linkAnnotations"] for r in rows)}
json.dump({"summary": summary, "routes": rows}, open(f"{OUT}/findable-{TAG}.json", "w"), ensure_ascii=False, indent=1)
print("TOTAL", json.dumps(summary, ensure_ascii=False))
