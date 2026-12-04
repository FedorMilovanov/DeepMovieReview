"""РЕД.108 — are the nine methodology lens ARTICLES whole?

The list that holds them is 837px of records and is meant to span sheets; only
the articles are records. Margin bands are dropped so the folio cannot splice.
"""
import json, re, sys
import pymupdf

TAGS = sys.argv[1:] or ["before", "f-srckids"]
MM = 14 * 72 / 25.4
norm = lambda s: re.sub(r"\s+", "", s).lower()
rows = json.load(open("/tmp/w36/method-records.json"))

for tag in TAGS:
    doc = pymupdf.open(f"/tmp/w36/pdf/{tag}-methodology.pdf")
    pages = []
    for p in doc:
        H = p.rect.height
        parts = []
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                y0, y1 = l["bbox"][1], l["bbox"][3]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                parts.append("".join(s["text"] for s in l["spans"]))
        pages.append(norm("".join(parts)))
    split, whole, missing = [], 0, 0
    for r in rows:
        key = norm(r["full"])
        hit1 = [i + 1 for i, pg in enumerate(pages) if key in pg]
        if hit1:
            whole += 1
            continue
        hit2 = [i + 1 for i in range(len(pages) - 1) if key in pages[i] + pages[i + 1]]
        if hit2:
            split.append((r["idx"], r["h"], hit2))
        else:
            missing += 1
    print(f"{tag}: articles whole={whole} split={len(split)} unmatched={missing} sheets={doc.page_count}")
    for idx, h, where in split:
        print(f"    article {idx} h={h} spans {where}")
