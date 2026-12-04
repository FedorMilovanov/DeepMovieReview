"""РЕД.105 — the press-area ledger: before / after, per class and per width."""
import json, statistics as st

B = json.load(open("/tmp/w33/dead-before-390_768_1440.json"))
A = json.load(open("/tmp/w33/dead-after-390_768_1440.json"))
key = lambda r: (r["route"], r["width"], r["chain"], r["text"], r["href"])
b = {key(r): r for r in B}
a = {key(r): r for r in A}
assert set(b) == set(a), (len(b), len(a))

def cls(k):
    c = k[2]
    if "productionSourceEntry" in c: return "source action link"
    if "microLabel" in c: return "standalone nav label"
    if "coverReelNav" in c: return "round carousel button"
    if "evidenceRegisterExtra" in c: return "prose link in a table cell"
    if "evidenceList" in c: return "lab disclosure summary"
    return "other"

rows = []
for k in sorted(b):
    rows.append({"route": k[0], "width": k[1], "class": cls(k), "chain": k[2], "text": k[3],
                 "deadBefore": b[k]["deadPct"], "deadAfter": a[k]["deadPct"],
                 "pressBefore": b[k]["pressH"], "pressAfter": a[k]["pressH"],
                 "centreBefore": b[k]["centreDead"], "centreAfter": a[k]["centreDead"],
                 "boxBefore": b[k]["box"], "boxAfter": a[k]["box"],
                 "inSentence": b[k]["inSentence"]})

summary = {"targets": len(rows),
           "centreDead": [sum(r["centreBefore"] for r in rows), sum(r["centreAfter"] for r in rows)],
           "deadGe5": [sum(r["deadBefore"] >= 5 for r in rows), sum(r["deadAfter"] >= 5 for r in rows)],
           "boxChanged": sum(r["boxBefore"] != r["boxAfter"] for r in rows),
           "worse": sum(r["deadAfter"] > r["deadBefore"] + 0.5 or r["pressAfter"] < r["pressBefore"] for r in rows)}

per = {}
for name in sorted({r["class"] for r in rows}):
    g = [r for r in rows if r["class"] == name]
    per[name] = {
        "n": len(g),
        "centreDead": [sum(r["centreBefore"] for r in g), sum(r["centreAfter"] for r in g)],
        "pressMin": [min(r["pressBefore"] for r in g), min(r["pressAfter"] for r in g)],
        "pressMedian": [st.median(r["pressBefore"] for r in g), st.median(r["pressAfter"] for r in g)],
        "deadMean": [round(st.mean(r["deadBefore"] for r in g), 2), round(st.mean(r["deadAfter"] for r in g), 2)],
        "deadWorst": [max(r["deadBefore"] for r in g), max(r["deadAfter"] for r in g)],
        "under24": [sum(r["pressBefore"] < 24 for r in g), sum(r["pressAfter"] < 24 for r in g)],
    }

bywidth = {}
for w in (390, 768, 1440):
    g = [r for r in rows if r["width"] == w]
    bywidth[w] = {"targets": len(g),
                  "centreDead": [sum(r["centreBefore"] for r in g), sum(r["centreAfter"] for r in g)],
                  "under24": [sum(r["pressBefore"] < 24 for r in g), sum(r["pressAfter"] < 24 for r in g)]}

out = {"conditions": "Chromium 158, screen, prefers-reduced-motion: reduce, 14 routes x 390/768/1440, "
                     "2 px grid over each control's own box, elementFromPoint ownership test",
       "summary": summary, "perClass": per, "byWidth": bywidth, "rows": rows}
json.dump(out, open("/tmp/w33/ledger.json", "w"), ensure_ascii=False, indent=1)
print(json.dumps(summary, ensure_ascii=False))
for k, v in per.items(): print(f"{k:28}", json.dumps(v, ensure_ascii=False))
for k, v in bywidth.items(): print(k, json.dumps(v, ensure_ascii=False))
