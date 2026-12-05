"""W41 — printed ink contrast.

The paper pipeline prints with printBackground:false, so every scrim, panel and
dark stage is dropped. Text that was light-on-dark on screen becomes
light-on-WHITE on the sheet. Measure the contrast of every printed span against
the paper it actually lands on, and report the ones a reader cannot read.

WCAG relative luminance, ratio against white (1.0). Body text wants >= 4.5,
large text >= 3.0. Anything under 3.0 on a sheet is effectively invisible.
"""
import json, sys, collections
import pymupdf

MM = 14 * 72 / 25.4
ROUTES = ["truman", "making", "fast", "pilot", "second", "methodology", "home", "films",
          "living-frame", "six-lenses", "moral-lens", "scene-autopsy", "narrative", "observatory"]


def lum(rgb):
    def ch(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio_vs_white(rgb):
    return (1.0 + 0.05) / (lum(rgb) + 0.05)


def int_to_rgb(v):
    return ((v >> 16) & 255, (v >> 8) & 255, v & 255)


def audit(tag):
    rows = []
    per_route = collections.Counter()
    for route in ROUTES:
        d = pymupdf.open(f"/tmp/w39/pdf/{tag}-{route}.pdf")
        for i, p in enumerate(d):
            H = p.rect.height
            # painted fills on this sheet, so we can tell if text sits on ink
            fills = [dr["rect"] for dr in p.get_drawings()
                     if dr["type"] in ("f", "fs") and dr.get("fill") is not None]
            for b in p.get_text("dict")["blocks"]:
                if b["type"] != 0:
                    continue
                for l in b["lines"]:
                    x0, y0, x1, y1 = l["bbox"]
                    if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                        continue
                    for sp in l["spans"]:
                        txt = sp["text"].strip()
                        if not txt:
                            continue
                        rgb = int_to_rgb(sp["color"])
                        cr = ratio_vs_white(rgb)
                        size = sp["size"]
                        need = 3.0 if size >= 18 else 4.5
                        if cr >= need:
                            continue
                        # is there a dark fill behind it?
                        sb = pymupdf.Rect(sp["bbox"])
                        behind = []
                        for fr in fills:
                            if fr.contains(sb) or (fr & sb).get_area() > 0.6 * sb.get_area():
                                behind.append(fr)
                        rows.append({"route": route, "sheet": i + 1,
                                     "text": txt[:70], "size": round(size, 2),
                                     "rgb": rgb, "hex": "#%02x%02x%02x" % rgb,
                                     "contrast": round(cr, 2), "need": need,
                                     "bbox": [round(v, 1) for v in sp["bbox"]],
                                     "fillsBehind": len(behind)})
                        per_route[route] += 1
        d.close()
    return rows, per_route


if __name__ == "__main__":
    out = {}
    for tag in sys.argv[1:]:
        rows, per = audit(tag)
        out[tag] = rows
        print(f"=== {tag}: {len(rows)} spans below the contrast floor on white ===")
        for r, n in per.most_common():
            print(f"   {r:14} {n}")
        worst = sorted(rows, key=lambda r: r["contrast"])[:20]
        print("   worst:")
        for w in worst:
            print(f"     {w['route']:12} p{w['sheet']:<3} cr={w['contrast']:5} size={w['size']:5} {w['hex']} fills={w['fillsBehind']} {w['text'][:52]!r}")
    json.dump(out, open("/tmp/w41/ink.json", "w"), ensure_ascii=False, indent=1)
