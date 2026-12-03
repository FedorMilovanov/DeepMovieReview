"""РЕД.104 — the sheet the reader actually gets, before and after."""
import pymupdf, os
from PIL import Image, ImageDraw, ImageFont

DPI = 100; Z = DPI / 72
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f13 = ImageFont.truetype(FONT, 14); f16 = ImageFont.truetype(FB, 17); f12 = ImageFont.truetype(FONT, 12)
MARGIN = 14 * 72 / 25.4
OUT = "/tmp/w32/panel"; os.makedirs(OUT, exist_ok=True)

def render(path, pno, clip=None):
    d = pymupdf.open(path); p = d[pno]
    pm = p.get_pixmap(dpi=DPI, clip=clip)
    return Image.frombytes("RGB", (pm.width, pm.height), pm.samples)

# 1. The front page's second sheet: the reel.
before = render("/tmp/w32/pdf/before-home.pdf", 1)
after = render("/tmp/w32/pdf/after-home.pdf", 1)
pad = 18; gap = 28; cap = 112
W = pad * 2 + before.width + after.width + gap
H = pad + 46 + cap + max(before.height, after.height) + pad
c = Image.new("RGB", (W, H), "#f4f1ea"); d = ImageDraw.Draw(c)
d.text((pad, pad), "РЕД.104 · Выбор фильма на бумаге — список, а не обрезанный скролл", font=f16, fill="#1b1b1b")
d.text((pad, pad + 24), "A4, printBackground:false, приведённое движение · лист 2 главной · слева ДО, справа ПОСЛЕ", font=f12, fill="#5c5c5c")
y = pad + 46
for k, (im, label, lines) in enumerate([
    (before, "ДО", ["трек 604 px при содержимом 1079 px · 8 боксов за краем листа",
                    "постер 2-го фильма: 52 pt из 390 (13.4 %) · статус «В разработке» не напечатан",
                    "подписи на фото: 9 из 10 ниже 4.5:1, худшая 1.08:1"]),
    (after, "ПОСЛЕ", ["обрезанных боксов 0 · за краем листа 0 · потерянных слов 0",
                      "оба постера в полную меру 454 pt · листов столько же: 4",
                     "подписи под артом, как у пластины: 18.1:1 и 10.37:1, ниже порога 0"]),
]):
    x = pad + k * (before.width + gap)
    d.text((x, y), label, font=f16, fill="#7a4a12" if k == 0 else "#1f5c34")
    for i, t in enumerate(lines): d.text((x, y + 24 + i * 18), t, font=f13, fill="#3a3a3a")
    c.paste(im, (x, y + cap))
    d.rectangle([x - 1, y + cap - 1, x + im.width, y + cap + im.height], outline="#c9c2b4")
    if k == 0:
        # the sliced cover: 473..525pt horizontally, 99..256pt vertically
        x0 = x + int(473 * Z); x1 = x + int(525 * Z)
        y0 = y + cap + int(99 * Z); y1 = y + cap + int(256 * Z)
        d.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], outline="#b03a2e", width=3)
        d.text((x0 - 150, y1 + 8), "обрезано краем листа", font=f13, fill="#b03a2e")
c.save(f"{OUT}/reel-before-after.png"); print(f"{OUT}/reel-before-after.png", c.size)

# 2. The reduced-motion sheet of the living-frame lab.
FOOT = 190; HEAD = 150
def strips(tag, foot_page, head_page):
    p = f"/tmp/w32/pdf/{tag}-living-frame.pdf"
    doc = pymupdf.open(p)
    a = doc[foot_page]; b = doc[head_page]
    f = render(p, foot_page, pymupdf.Rect(28, a.rect.height - MARGIN - FOOT, a.rect.width - 28, a.rect.height - MARGIN + 6))
    h = render(p, head_page, pymupdf.Rect(28, MARGIN - 6, b.rect.width - 28, MARGIN + HEAD))
    return f, h
bf, bh = strips("before", 0, 1)
af, ah = strips("after", 0, 1)
colw = bf.width
W = pad * 2 + colw * 2 + gap
H = pad + 46 + 64 + bf.height + bh.height + 30 + pad
c = Image.new("RGB", (W, H), "#f4f1ea"); d = ImageDraw.Draw(c)
d.text((pad, pad), "РЕД.104 · Лист под приведённым движением держит свой заголовок", font=f16, fill="#1b1b1b")
d.text((pad, pad + 24), "Лаборатория живого кадра, prefers-reduced-motion: reduce · пунктир — граница листов", font=f12, fill="#5c5c5c")
y = pad + 46
for k, (f, h, label, note) in enumerate([
    (bf, bh, "ДО", "лист 1 заканчивается заголовком «Trust / Control» — один, без содержания"),
    (af, ah, "ПОСЛЕ", "надзаголовок и заголовок ушли на лист 2 к своим измерениям · листов 4"),
]):
    x = pad + k * (colw + gap)
    d.text((x, y), label, font=f16, fill="#7a4a12" if k == 0 else "#1f5c34")
    d.text((x, y + 24), note, font=f12, fill="#3a3a3a")
    fy = y + 52
    c.paste(f, (x, fy)); c.paste(h, (x, fy + f.height + 8))
    d.rectangle([x - 1, fy - 1, x + colw, fy + f.height + h.height + 8], outline="#c9c2b4")
    by = fy + f.height + 4
    for xx in range(x, x + colw, 10): d.line([xx, by, xx + 5, by], fill="#b03a2e", width=2)
c.save(f"{OUT}/reduced-motion-before-after.png"); print(f"{OUT}/reduced-motion-before-after.png", c.size)
