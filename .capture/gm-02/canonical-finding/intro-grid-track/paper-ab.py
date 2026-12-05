"""W41 — paper A/B. Per-page text equality plus a hairline inventory diff.
Same probe, same geometry both sides; A/A first to prove the comparison is not
just noisy. Text is compared as the ordered list of (page, span text) so a
reflow that moves a word between pages is caught, not only a lost word.
"""
import sys, collections
import pymupdf

ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]
MM = 14 * 72 / 25.4


def read(tag, route):
    d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{route}.pdf")
    pages, rules = [], []
    for i, p in enumerate(d):
        H = p.rect.height
        spans = []
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                for sp in l["spans"]:
                    t = sp["text"].strip()
                    if t:
                        spans.append(t)
        pages.append(spans)
        for dr in p.get_drawings():
            r = dr["rect"]
            if r.height <= 1.6 and r.width > 8:
                if r.y1 <= MM + 0.6 or r.y0 >= H - MM - 0.6:
                    continue
                rules.append((i + 1, round(r.y0, 1), round(r.x0, 1), round(r.width, 1)))
    n = d.page_count
    d.close()
    return pages, rules, n


def compare(ta, tb, label):
    tot_pages = 0
    text_diff, rule_add, rule_del = [], [], []
    for route in ROUTES:
        pa, ra, na = read(ta, route)
        pb, rb, nb = read(tb, route)
        tot_pages += na
        if na != nb:
            text_diff.append((route, "pagecount", na, nb))
            continue
        for i, (x, y) in enumerate(zip(pa, pb)):
            if x != y:
                sx, sy = set(x), set(y)
                text_diff.append((route, i + 1, sorted(sx - sy)[:4], sorted(sy - sx)[:4]))
        ca, cb = collections.Counter(ra), collections.Counter(rb)
        for k, v in (cb - ca).items():
            rule_add.append((route, k, v))
        for k, v in (ca - cb).items():
            rule_del.append((route, k, v))
    print(f"{label}: {tot_pages} pages; text-differing pages={len(text_diff)}; rules +{len(rule_add)} / -{len(rule_del)}")
    for t in text_diff[:8]:
        print("   TEXT", t)
    for r in rule_add[:6]:
        print("   RULE+", r)
    for r in rule_del[:6]:
        print("   RULE-", r)
    return len(text_diff), len(rule_add), len(rule_del)


if __name__ == "__main__":
    print("=== A/A (base vs base) — sensitivity control ===")
    aa = compare("w42base", "w42base", "A/A")
    print("\n=== A/B (base vs fixed) ===")
    ab = compare("w42base", "w42fixed", "A/B")
    print(f"\nA/A identical: {aa == (0,0,0)}; A/B identical: {ab == (0,0,0)}")
