"""РЕД.104 — which words the sheet never receives.

The print DOM is asked for its visible text; the PDF is asked for its glyphs.
A word of four letters or more that the DOM shows and the paper does not carry is
content lost to the sheet. Letter-spaced labels are compared without spaces, so
«В Ы Б О Р» is not reported as a loss.
"""
import pymupdf, json, re, sys, os

OUT = "/tmp/w32"
ROUTES = ["truman","making","fast","pilot","second","methodology","home","films",
          "living-frame","six-lenses","moral-lens","scene-autopsy","narrative","observatory"]

def norm(t): return re.sub(r"[^0-9A-ZА-ЯЁ]", "", t.upper())

def audit(route, tag):
    dom = json.load(open(f"{OUT}/dom-{route}-{tag}.json"))
    doc = pymupdf.open(f"{OUT}/pdf/{tag}-{route}.pdf")
    paper = norm("".join(p.get_text() for p in doc))
    words = {}
    for w in re.findall(r"[0-9A-Za-zА-Яа-яЁё]{4,}", dom.get("textPaper", dom["text"])):
        k = norm(w)
        if len(k) < 4: continue
        if k not in paper: words.setdefault(k, w)
    return {"route": route, "tag": tag, "pages": len(doc),
            "domWords": len(set(norm(w) for w in re.findall(r"[0-9A-Za-zА-Яа-яЁё]{4,}", dom.get("textPaper", dom["text"])))),
            "lost": sorted(words.keys()), "lostSample": list(words.values())[:40],
            "clipped": dom["clipped"], "pastEdge": dom["pastEdge"]}

if __name__ == "__main__":
    tag = sys.argv[1] if len(sys.argv) > 1 else "before"
    rows = [audit(r, tag) for r in ROUTES]
    json.dump(rows, open(f"{OUT}/lost-{tag}.json", "w"), ensure_ascii=False, indent=1)
    total = 0
    for r in rows:
        total += len(r["lost"])
        print(f"{r['route']:14} pages {r['pages']:>3} domWords {r['domWords']:>5} lost {len(r['lost']):>4}  {r['lostSample'][:8]}")
    print("TOTAL LOST", total)
