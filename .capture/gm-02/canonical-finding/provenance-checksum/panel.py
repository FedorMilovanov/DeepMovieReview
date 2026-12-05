"""РЕД.110 — the clipped checksum, before and after, on the SAME occurrence.

The locator is located by its own anchor text, not by a page number, and the
edition cell is shown separately: a document-wide search would find the healthy
copy and call the sheet whole. Margin bands are dropped so the folio does not
splice into the text. The measure edge is drawn so the lost tail is visible as
geometry, not only as a character count.
"""
import pymupdf
from PIL import Image, ImageDraw, ImageFont
import io, json, re

OUT = "/home/user/DeepMovieReview/.capture/gm-02/canonical-finding/provenance-checksum"
SCALE = 2.0
MM = 14 * 72 / 25.4
RIGHT = 595.92 - 15 * 72 / 25.4
HASH = "E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575"
ANCHOR = "английские субтитры; SHA-256"
norm = lambda s: re.sub(r"\s+", "", s).lower()


def lines(page):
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
                out.append((y0, y1, l["bbox"][0], l["bbox"][2], s))
    out.sort(key=lambda t: (round(t[0], 1), t[2]))
    return out


def locate(tag, needle):
    """Find the sheet and y-range of the locator's own hash line."""
    d = pymupdf.open(f"/tmp/w38/pdf/{tag}-truman.pdf")
    key = norm(needle)
    for i, p in enumerate(d):
        ls = lines(p)
        joined = [norm(x[4]) for x in ls]
        for k, t in enumerate(joined):
            if key in t:
                # the hash line is the next line that starts with the hash prefix
                for j in range(k, min(k + 4, len(ls))):
                    if ls[j][4].startswith("E8543F"):
                        return d, i, ls[j], ls
    raise SystemExit(f"{tag}: locator not located")


def crop(page, y0, y1, mark=None):
    r = pymupdf.Rect(28, y0, page.rect.width - 20, y1)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=r)
    im = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    dr = ImageDraw.Draw(im)
    x = (RIGHT - 28) * SCALE
    dr.line([(x, 0), (x, im.height)], fill="#c2410c", width=2)
    if mark:
        mx = (mark - 28) * SCALE
        dr.line([(mx, 0), (mx, im.height)], fill="#8a2b2b", width=1)
    return im


db, ib, lb, lsb = locate("base", ANCHOR)
df, if_, lf, lsf = locate("final", ANCHOR)

# show the locator's last prose line + the hash line + the following line
def window(ls, idx):
    """Only WHOLE lines: the hash line and the one that carries its continuation.
    Including a partial neighbour above or below reads as a cropping artefact
    rather than as the defect, so the box starts and ends on line boundaries."""
    a = ls[idx]
    b = ls[min(len(ls) - 1, idx + 1)]
    return a[0] - 3, b[1] + 3


ib_idx = lsb.index(lb)
if_idx = lsf.index(lf)
yb0, yb1 = window(lsb, ib_idx)
yf0, yf1 = window(lsf, if_idx)
before = crop(db[ib], yb0, yb1, mark=lb[3])
after = crop(df[if_], yf0, yf1)

# the edition cell: healthy copy that masked the defect in a whole-document search
def meta_crop(tag):
    d = pymupdf.open(f"/tmp/w38/pdf/{tag}-truman.pdf")
    for i, p in enumerate(d):
        ls = lines(p)
        for k, l in enumerate(ls):
            if l[4].startswith("E8543F") and l[2] < 100:
                y0 = l[0] - 3
                y1 = ls[min(len(ls) - 1, k + 1)][1] + 3
                return crop(p, y0, y1, mark=l[3]), i + 1, l
    raise SystemExit(f"{tag}: meta not found")


mb, mbp, mbl = meta_crop("base")
mf, mfp, mfl = meta_crop("final")

W, PAD, GAP, LAB = 1180, 26, 20, 26
colw = (W - PAD * 2 - GAP) // 2
fit = lambda im, w: im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)


def font(sz, bold=False):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else "")
    try:
        return ImageFont.truetype(p, sz)
    except Exception:
        return ImageFont.load_default()


def row(a, b, la, lb_, ca="#8a2b2b", cb="#1f6b3a"):
    a, b = fit(a, colw), fit(b, colw)
    im = Image.new("RGB", (colw * 2 + GAP, max(a.height, b.height) + LAB), "#ffffff")
    im.paste(a, (0, LAB)); im.paste(b, (colw + GAP, LAB))
    d = ImageDraw.Draw(im)
    d.text((0, 4), la, font=font(14), fill=ca)
    d.text((colw + GAP, 4), lb_, font=font(14), fill=cb)
    return im


r1 = row(before, after,
         f"BEFORE · sheet {ib+1}: 58 of 64 characters — tail B3B575 lost",
         f"AFTER · sheet {if_+1}: all 64 characters, wrapped inside the measure")
r2 = row(mb, mf,
         f"edition cell, sheet {mbp}: spills to x={mbl[3]:.1f}pt, past its own column",
         f"edition cell, sheet {mfp}: wraps at x={mfl[3]:.1f}pt, inside its column")

T = 40
H = PAD * 2 + 78 + T + r1.height + PAD + T + r2.height + 30
canvas = Image.new("RGB", (W, H), "#f4f1ea")
dr = ImageDraw.Draw(canvas)
dr.text((PAD, PAD), "РЕД.110 — a checksum is not a word the reader can guess", font=font(25, True), fill="#16130f")
dr.text((PAD, PAD + 33),
        "A4 evaluates media queries at 794px but its content box is 680px — the max-width:720px guard never fires on paper",
        font=font(14), fill="#5a5348")
dr.text((PAD, PAD + 54),
        "orange rule = the measure edge (553.4pt); thin red rule = where the ink actually stopped",
        font=font(13), fill="#5a5348")
y = PAD + 78 + 10
dr.text((PAD, y), "SOURCE LOCATOR  ·  the occurrence that lost ink", font=font(16, True), fill="#16130f")
canvas.paste(r1, (PAD, y + T - 16))
y += T + r1.height + PAD
dr.text((PAD, y), "EDITION CELL  ·  the healthy copy that masked it in a whole-document search", font=font(16, True), fill="#16130f")
canvas.paste(r2, (PAD, y + T - 16))
canvas.save(f"{OUT}/provenance-checksum-before-after.png")
json.dump({
    "hash": HASH, "characters": 64,
    "before": {"sheet": ib + 1, "printed": lb[4], "printedChars": len(lb[4]),
               "inkRight": round(lb[3], 2), "measureEdge": round(RIGHT, 2),
               "lostTail": "B3B575"},
    "after": {"sheet": if_ + 1, "lines": [l[4] for l in lsf if l[4].startswith(("E8543F", "4B3B575"))],
              "inkRight": round(lf[3], 2)},
    "editionCell": {"before": {"sheet": mbp, "inkRight": round(mbl[3], 2)},
                    "after": {"sheet": mfp, "inkRight": round(mfl[3], 2)}},
    "printMediaQueryWidth": 794, "printContentBoxPx": 680, "contentBoxPt": 510.75,
}, open(f"{OUT}/panel-subject.json", "w"), ensure_ascii=False, indent=1)
print("saved", canvas.size, "locator before p", ib + 1, "after p", if_ + 1)
