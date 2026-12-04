"""W37 — count a crossing paragraph's lines by consuming its text IN ORDER.

The first counter asked «is this line a substring of the paragraph». A short
heading like «РЕЕСТР» is a substring of a long paragraph, so it was counted as one
of its lines and a 3|2 split was reported as 3|3. Here the paragraph's normalized
text is consumed left to right: a line counts only if it matches at the current
cursor, so a stray heading cannot be absorbed and order is respected.
"""
import json, re, sys
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]
TAG = sys.argv[1] if len(sys.argv) > 1 else "shipped"
PDFDIR = sys.argv[2] if len(sys.argv) > 2 else "/tmp/w36/pdf"
norm = lambda s: re.sub(r"\s+", "", s).lower()


def content_lines(page):
    H = page.rect.height
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            y0, y1 = l["bbox"][1], l["bbox"][3]
            if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                continue
            s = "".join(sp["text"] for sp in l["spans"]).strip()
            if s:
                out.append({"y0": y0, "x0": l["bbox"][0], "text": s})
    out.sort(key=lambda d: (round(d["y0"], 1), d["x0"]))
    return out


def consume(lines, key, cursor):
    """Walk lines in reading order, advancing the cursor only on an exact match."""
    n = 0
    for l in lines:
        t = norm(l["text"])
        if not t:
            continue
        if key.startswith(t, cursor):
            cursor += len(t)
            n += 1
    return n, cursor


paras = json.load(open("/tmp/w37/paragraphs.json"))
rows = []
for route in ROUTES:
    try:
        d = pymupdf.open(f"{PDFDIR}/{TAG}-{route}.pdf")
    except Exception:
        continue
    pages = [content_lines(p) for p in d]
    joined = [norm("".join(l["text"] for l in ls)) for ls in pages]
    for rec in [p for p in paras if p["route"] == route]:
        key = norm(rec["text"])
        if len(key) < 80:
            continue
        if any(key in t for t in joined):
            continue
        for i in range(len(joined) - 1):
            if key not in joined[i] + joined[i + 1]:
                continue
            # find where the paragraph starts on the departing sheet
            start = joined[i].find(key[:40])
            if start < 0:
                break
            cur = 0
            a = 0
            for l in pages[i]:
                t = norm(l["text"])
                if not t:
                    continue
                if cur == 0:
                    if key.startswith(t):
                        cur += len(t); a += 1
                elif key.startswith(t, cur):
                    cur += len(t); a += 1
            b, cur = consume(pages[i + 1], key, cur)
            complete = cur == len(key)
            rows.append({"route": route, "first": i + 1, "second": i + 2,
                         "linesBefore": a, "linesAfter": b, "fullyConsumed": complete,
                         "totalLines": a + b, "height": rec["height"], "chain": rec["chain"],
                         "text": rec["text"][:80]})
            break
bad = [r for r in rows if r["fullyConsumed"] and (r["linesBefore"] < 3 or r["linesAfter"] < 3)]
print(f"{TAG}: crossing {len(rows)}  fully located {sum(r['fullyConsumed'] for r in rows)}  "
      f"violating orphans/widows(3) {len(bad)}")
for r in rows:
    flag = "VIOLATION" if r in bad else ("ok" if r["fullyConsumed"] else "partial")
    print(f"  {flag:9} {r['route']:12} p{r['first']}->{r['second']}  {r['linesBefore']}|{r['linesAfter']}"
          f"  total={r['totalLines']}  {r['text'][:56]}")
json.dump({"crossing": rows, "violations": bad}, open(f"/tmp/w37/widows2-{TAG}.json", "w"),
          ensure_ascii=False, indent=1)
