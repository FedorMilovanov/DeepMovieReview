"""W39 / РЕД.111 — diff the painted hairline inventory, base vs fixed.

Counting "rules with nothing under them" over-reports: a rule that closes a
section is legitimate even when the next section starts on the following
sheet. The honest question is narrower — which rules did the change remove,
and did it remove or move anything else? Text is compared separately, so a
rule diff cannot hide a reflow.
"""
import json, sys, collections
import pymupdf

ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def inventory(tag, route):
    d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{route}.pdf")
    inv = collections.Counter()
    for i, p in enumerate(d):
        for dr in p.get_drawings():
            r = dr["rect"]
            if dr["type"] == "f" and r.height <= 1.6 and r.width >= 300:
                inv[(i + 1, round(r.y0, 1), round(r.x0, 1), round(r.width, 1))] += 1
    n = len(d)
    d.close()
    return inv, n


def text(tag, route):
    d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{route}.pdf")
    t = [p.get_text() for p in d]
    d.close()
    return t


if __name__ == "__main__":
    a, b = sys.argv[1], sys.argv[2]
    report = {}
    tot_rem = tot_add = 0
    for route in ROUTES:
        ia, na = inventory(a, route)
        ib, nb = inventory(b, route)
        removed = ia - ib
        added = ib - ia
        ta, tb = text(a, route), text(b, route)
        text_same = ta == tb
        report[route] = {"sheets": [na, nb], "textIdentical": text_same,
                         "removed": [{"sheet": k[0], "y": k[1], "x": k[2], "w": k[3], "n": v}
                                     for k, v in sorted(removed.items())],
                         "added": [{"sheet": k[0], "y": k[1], "x": k[2], "w": k[3], "n": v}
                                   for k, v in sorted(added.items())]}
        tot_rem += sum(removed.values()); tot_add += sum(added.values())
        mark = "" if not removed and not added else "  <-- rule inventory changed"
        print(f"{route:14} sheets {na}->{nb} textSame={text_same} rules -{sum(removed.values())} +{sum(added.values())}{mark}")
        for k, v in sorted(removed.items()):
            print(f"    REMOVED p{k[0]} y={k[1]} x={k[2]} w={k[3]} (n={v})")
        for k, v in sorted(added.items()):
            print(f"    ADDED   p{k[0]} y={k[1]} x={k[2]} w={k[3]} (n={v})")
    print(f"\nTOTAL rules removed={tot_rem} added={tot_add}")
    json.dump(report, open(f"/tmp/w39/rulediff-{a}-{b}.json", "w"), ensure_ascii=False, indent=1)
