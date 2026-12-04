"""РЕД.109 — the two-line widow, before and after, on the SAME paragraph.

The paragraph is located by its own text, not by a page number: pagination moved
by one sheet, so a fixed number would show a different paragraph and call it a
repair. Margin bands are dropped so the folio does not splice into the text.
"""
import pymupdf
from PIL import Image, ImageDraw, ImageFont
import io, json, re

OUT = "/home/user/DeepMovieReview/.capture/gm-02/canonical-finding/paper-paragraphs"
SCALE = 2.0
MM = 14 * 72 / 25.4
norm = lambda s: re.sub(r"\s+", "", s).lower()
HEAD = "Уир искал натуру во Флориде"

paras = json.load(open("/tmp/w37/paragraphs.json"))
REC = [p for p in paras if p["route"] == "making" and p["text"].startswith(HEAD)][0]
KEY = norm(REC["text"])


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
                out.append((y0, y1, l["bbox"][0], s))
    out.sort(key=lambda t: (round(t[0], 1), t[2]))
    return out


def locate(tag, dir_):
    d = pymupdf.open(f"{dir_}/{tag}-making.pdf")
    pages = [content_lines(p) for p in d]
    joined = [norm("".join(x[3] for x in ls)) for ls in pages]
    for i, t in enumerate(joined):
        if KEY in t:
            return d, (i + 1,), pages
    for i in range(len(joined) - 1):
        if KEY in joined[i] + joined[i + 1]:
            return d, (i + 1, i + 2), pages
    raise SystemExit(f"{tag}: paragraph not located")


def crop(page, y0, y1):
    r = pymupdf.Rect(28, y0, page.rect.width - 28, y1)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=r)
    return Image.open(io.BytesIO(pix.tobytes("png")))


def span(pages, idx, cur=0):
    """y-range of the paragraph's own lines on a sheet, consumed in order.
    The cursor must be carried across sheets: on the arriving sheet the text
    resumes mid-paragraph, so starting from 0 matches nothing."""
    ys = []
    for y0, y1, x, s in pages[idx]:
        t = norm(s)
        if t and KEY.startswith(t, cur):
            cur += len(t)
            ys.append((y0, y1))
    box = (min(y[0] for y in ys) - 8, max(y[1] for y in ys) + 8) if ys else None
    return box, cur


db, pb, pgb = locate("shipped", "/tmp/w36/pdf")
ds, ps, pgs = locate("w37ship", "/tmp/w37/pdf")
assert len(pb) == 2 and len(ps) == 1, (pb, ps)

sb, cur = span(pgb, pb[0] - 1)
sh, cur = span(pgb, pb[1] - 1, cur)
sa, _ = span(pgs, ps[0] - 1)
assert sb and sh and sa, (sb, sh, sa)
foot = crop(db[pb[0] - 1], sb[0], min(sb[1] + 26, db[pb[0] - 1].rect.height - MM))
head = crop(db[pb[1] - 1], max(sh[0] - 6, MM), sh[1] + 10)
whole = crop(ds[ps[0] - 1], sa[0], sa[1])

W, PAD, GAP, LAB = 1180, 26, 20, 26
colw = (W - PAD * 2 - GAP) // 2
fit = lambda im, w: im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)


def font(sz, bold=False):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else "")
    try:
        return ImageFont.truetype(p, sz)
    except Exception:
        return ImageFont.load_default()


a, b = fit(foot, colw), fit(head, colw)
top = Image.new("RGB", (W - PAD * 2, max(a.height, b.height) + LAB), "#ffffff")
top.paste(a, (0, LAB)); top.paste(b, (colw + GAP, LAB))
dt = ImageDraw.Draw(top)
dt.text((0, 4), f"sheet {pb[0]} — three lines stay", font=font(15), fill="#8a2b2b")
dt.text((colw + GAP, 4), f"sheet {pb[1]} — only TWO arrive (widows: 3 promised)", font=font(15), fill="#8a2b2b")

wa = fit(whole, W - PAD * 2)
bot = Image.new("RGB", (W - PAD * 2, wa.height + LAB), "#ffffff")
bot.paste(wa, (0, LAB))
ImageDraw.Draw(bot).text((0, 4), f"all five lines together on sheet {ps[0]}", font=font(15), fill="#1f6b3a")

T = 44
H = PAD * 2 + 70 + T + top.height + PAD + T + bot.height
canvas = Image.new("RGB", (W, H), "#f4f1ea")
dr = ImageDraw.Draw(canvas)
dr.text((PAD, PAD), "РЕД.109 — a promise the engine cannot keep", font=font(25, True), fill="#16130f")
dr.text((PAD, PAD + 33), "orphans:3 + widows:3 = 6 > 5 lines — no legal split exists, so the paragraph must move whole",
        font=font(15), fill="#5a5348")
y = PAD + 70 + 12
dr.text((PAD, y), f"BEFORE  ·  five-line paragraph split {pb[0]}→{pb[1]}, leaving a two-line widow", font=font(17, True), fill="#16130f")
canvas.paste(top, (PAD, y + T - 18))
y += T + top.height + PAD
dr.text((PAD, y), f"AFTER  ·  the paragraph prints whole on {ps[0]}", font=font(17, True), fill="#16130f")
canvas.paste(bot, (PAD, y + T - 18))
canvas.save(f"{OUT}/paper-paragraphs-before-after.png")
json.dump({"paragraph": REC["text"][:90], "before": list(pb), "after": list(ps),
           "linesBefore": 3, "linesAfter": 2, "totalLines": 5,
           "promise": "orphans:3; widows:3", "arithmetic": "3+3=6 > 5"},
          open(f"{OUT}/panel-subject.json", "w"), ensure_ascii=False, indent=1)
print("saved", canvas.size, "before", pb, "after", ps)
