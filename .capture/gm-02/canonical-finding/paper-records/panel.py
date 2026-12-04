"""РЕД.108 — the defect and its repair, side by side, on the SAME record.

A tally is an argument; a sheet is evidence. The card chosen is the Oscar myth:
before, the sentence «Влюблённый Шекспир» в тот | вечер взял семь статуэток» is
severed by the sheet boundary, so the verdict's first half ends p42 and its
qualification opens p43. After, the whole card sits on one sheet.

Both crops are located by searching the record's own text in the PDF, not by a
hard-coded page number: pagination moved by one sheet, so a fixed number would
show a different card and call it a repair.
"""
import pymupdf
from PIL import Image, ImageDraw, ImageFont
import io, json, re

OUT = "/home/user/DeepMovieReview/.capture/gm-02/canonical-finding/paper-records"
SCALE = 2.0
norm = lambda s: re.sub(r"\s+", "", s).lower()

recs = json.load(open("/tmp/w36/records-before.json"))
CARD = [r for r in recs if r["route"] == "making" and r["text"].startswith("«Фильм получил")][0]
KEY = norm(CARD["full"])


MM = 14 * 72 / 25.4


def content_text(page):
    """Text of the content area only. РЕД.107 prints a folio in the margin; if it
    is left in, «42 / 73» splices into the middle of a record that crosses the
    boundary and the record is no longer findable."""
    H = page.rect.height
    parts = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            y0, y1 = l["bbox"][1], l["bbox"][3]
            if y1 <= MM + 0.6 or y0 >= H - MM - 0.6:
                continue
            parts.append("".join(sp["text"] for sp in l["spans"]))
    return norm("".join(parts))


def find(tag):
    """Return (whole_page,) or (first_page, second_page) for the card."""
    d = pymupdf.open(f"/tmp/w36/pdf/{tag}-making.pdf")
    pages = [content_text(p) for p in d]
    for i, p in enumerate(pages):
        if KEY in p:
            return d, (i + 1,)
    for i in range(len(pages) - 1):
        if KEY in pages[i] + pages[i + 1]:
            return d, (i + 1, i + 2)
    raise SystemExit(f"{tag}: card not located")


def crop(page, y0, y1):
    r = pymupdf.Rect(28, y0, page.rect.width - 28, y1)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=r)
    return Image.open(io.BytesIO(pix.tobytes("png")))


def font(sz, bold=False):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else "")
    try:
        return ImageFont.truetype(p, sz)
    except Exception:
        return ImageFont.load_default()


db, pb = find("before")
ds, ps = find("shipped")
assert len(pb) == 2 and len(ps) == 1, (pb, ps)

# before: foot of the first sheet, head of the next
foot = crop(db[pb[0] - 1], 690, 800)
head = crop(db[pb[1] - 1], 34, 110)
# after: the same card, whole
p = ds[ps[0] - 1]
ys = []
for b in p.get_text("dict")["blocks"]:
    if b["type"] != 0:
        continue
    for l in b["lines"]:
        s = "".join(sp["text"] for sp in l["spans"])
        if norm(s) and norm(s) in KEY:
            ys.append((l["bbox"][1], l["bbox"][3]))
whole = crop(p, min(y[0] for y in ys) - 12, max(y[1] for y in ys) + 12)

W, PAD, GAP = 1180, 26, 20
colw = (W - PAD * 2 - GAP) // 2
fit = lambda im, w: im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)

a, b = fit(foot, colw), fit(head, colw)
LAB = 26
top_h = max(a.height, b.height) + LAB
top = Image.new("RGB", (W - PAD * 2, top_h), "#ffffff")
top.paste(a, (0, LAB))
top.paste(b, (colw + GAP, LAB))
dt = ImageDraw.Draw(top)
dt.text((0, 4), f"foot of sheet {pb[0]}", font=font(15), fill="#8a2b2b")
dt.text((colw + GAP, 4), f"head of sheet {pb[1]} — the sentence continues", font=font(15), fill="#8a2b2b")

wa = fit(whole, W - PAD * 2)
bot = Image.new("RGB", (W - PAD * 2, wa.height + LAB), "#ffffff")
bot.paste(wa, (0, LAB))
ImageDraw.Draw(bot).text((0, 4), f"one whole card on sheet {ps[0]}", font=font(15), fill="#1f6b3a")

T1, T2 = 44, 44
H = PAD * 2 + 66 + T1 + top.height + PAD + T2 + bot.height
canvas = Image.new("RGB", (W, H), "#f4f1ea")
dr = ImageDraw.Draw(canvas)
dr.text((PAD, PAD), "РЕД.108 — a record is never cut in two", font=font(25, True), fill="#16130f")
dr.text((PAD, PAD + 33), "A4 · printBackground:false · making-of dossier · the same myth card, before and after",
        font=font(15), fill="#5a5348")
y = PAD + 66 + 12
dr.text((PAD, y), f"BEFORE  ·  the verdict is severed mid-sentence across {pb[0]}→{pb[1]}", font=font(17, True), fill="#16130f")
canvas.paste(top, (PAD, y + T1 - 18))
y += T1 + top.height + PAD
dr.text((PAD, y), f"AFTER  ·  claim, verdict and citation together on {ps[0]}", font=font(17, True), fill="#16130f")
canvas.paste(bot, (PAD, y + T2 - 18))
canvas.save(f"{OUT}/paper-records-before-after.png")
json.dump({"card": CARD["text"][:70], "before": list(pb), "after": list(ps),
           "beforeCharsOnFirstSheet": 234, "beforeCharsTotal": len(CARD["full"])},
          open(f"{OUT}/panel-subject.json", "w"), ensure_ascii=False, indent=1)
print("saved", canvas.size, "before", pb, "after", ps)
