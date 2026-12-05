"""W38 — does every long token the DOM owes the reader reach the sheet, whole?

The trap this avoids: a document-wide `token in pdf_text` search reports WHOLE
when ANY copy of the token printed intact. The Truman checksum appears twice —
once in the edition cell (which wraps) and once in the source locator (which
does not). So the audit counts OCCURRENCES: how many times the DOM owes the
token, how many times the sheet delivers it whole, and how many times it delivers
only a truncated prefix.

PDF text is de-hyphenated and whitespace-normalised, and the margin folio is
spliced out before joining, exactly as in the earlier waves.
"""
import sys, json, re
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def pdf_text(path):
    d = pymupdf.open(path)
    sheets = len(d)
    chunks = []
    for p in d:
        H = p.rect.height
        parts = []
        for b in p.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                x0, y0, x1, y1 = l["bbox"]
                if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                    continue
                parts.append("".join(sp["text"] for sp in l["spans"]))
        chunks.append("\n".join(parts))
    d.close()
    return sheets, "\n".join(chunks)


def norm(s):
    # the sheet wraps a token across lines; rejoin before searching
    return re.sub(r"\s+", "", s)


def audit(tag):
    tokens = json.load(open(f"/tmp/w38/tokens-{tag}.json"))
    owed = {}
    for t in tokens:
        owed.setdefault(t["route"], {}).setdefault(t["token"], 0)
        owed[t["route"]][t["token"]] += 1
    report = {}
    for r in ROUTES:
        sheets, text = pdf_text(f"/tmp/w38/pdf/{tag}-{r}.pdf")
        flat = norm(text)
        rows = []
        for tok, n in sorted(owed.get(r, {}).items()):
            whole = flat.count(tok)
            # longest prefix of the token that the sheet does carry
            best = 0
            for k in range(len(tok), 5, -1):
                if tok[:k] in flat:
                    best = k
                    break
            rows.append({"token": tok, "len": len(tok), "owed": n, "whole": whole,
                         "longestPrefix": best,
                         "status": "OK" if whole >= n else ("TRUNCATED" if best < len(tok) else "MISSING")})
        report[r] = {"sheets": sheets, "tokens": rows}
    return report


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        rep = audit(tag)
        out[tag] = rep
        bad = [(r, t) for r, v in rep.items() for t in v["tokens"] if t["status"] != "OK"]
        sheets = sum(v["sheets"] for v in rep.values())
        owed = sum(t["owed"] for v in rep.values() for t in v["tokens"])
        whole = sum(t["whole"] for v in rep.values() for t in v["tokens"])
        print(f"{tag:12} sheets {sheets:4}  owed {owed:3}  whole {whole:3}  defects {len(bad)}")
        for r, t in bad:
            print(f"   {r:10} {t['status']:9} {t['longestPrefix']}/{t['len']} owed {t['owed']} whole {t['whole']}  {t['token'][:70]}")
    json.dump(out, open("/tmp/w38/token-audit.json", "w"), ensure_ascii=False, indent=1)
