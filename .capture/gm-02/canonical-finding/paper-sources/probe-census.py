"""РЕД.104 — the РЕД.103 census must not regress, and the sheet must gain nothing
empty. Same strict audit, same whitelist of legitimate trailing labels.
"""
import sys, json, re, os
sys.path.insert(0, "/tmp/w31")
from pagination2 import audit

ROUTES = ["truman","making","fast","pilot","second","methodology","home","films",
          "living-frame","six-lenses","moral-lens","scene-autopsy","narrative","observatory"]
tails = json.load(open("/tmp/w31/tails.json"))

def keys(route):
    return frozenset(re.sub(r"[^A-ZА-ЯЁ0-9]", "", t.upper()) for t in tails.get(route, []))

if __name__ == "__main__":
    tag = sys.argv[1]
    rows = {}
    for r in ROUTES:
        p = f"/tmp/w32/pdf/{tag}-{r}.pdf"
        if not os.path.exists(p): continue
        j = audit(p, keys(r))
        rows[r] = j
        json.dump(j, open(f"/tmp/w32/pag-{r}-{tag}.json", "w"), ensure_ascii=False, indent=1)
        print(f"{r:14} pages {j['pages']:>3} stranded {len(j['stranded'])} sparse {j['sparsePages']} "
              f"medianFill {j['medianFill']}")
        for s in j["stranded"]: print("    ", s["kind"], s["text"][:70])
    json.dump(rows, open(f"/tmp/w32/census-{tag}.json", "w"), ensure_ascii=False, indent=1)
    print("TOTAL stranded", sum(len(j["stranded"]) for j in rows.values()))
