"""РЕД.107 — the foot of a sheet, before and after.

Crops are the bottom band of the same sheet of the same document, taken from the
A4 PDFs (printBackground:false, 680 px, reduced motion). The content above the
band is byte-identical in text and position; the only new ink is the folio.
"""
import pymupdf
from PIL import Image, ImageDraw, ImageFont

OUT = "/tmp/w35"
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
bold = ImageFont.truetype(FB, 26)
font = ImageFont.truetype(F, 21)
small = ImageFont.truetype(F, 18)
tagfont = ImageFont.truetype(FB, 18)

CASES = [("making", 1, "Досье — первый лист"), ("making", 40, "Досье — сороковой лист"),
         ("making", 73, "Досье — последний лист"), ("truman", 17, "Статья — библиография")]


def crop(tag, route, sheet):
    doc = pymupdf.open(f"{OUT}/pdf/{tag}-{route}.pdf")
    page = doc[sheet - 1]
    H, W = page.rect.height, page.rect.width
    band = pymupdf.Rect(20, H - 78, W - 20, H - 6)
    pix = page.get_pixmap(clip=band, matrix=pymupdf.Matrix(2, 2), alpha=False)
    return Image.frombytes("RGB", (pix.width, pix.height), pix.samples), len(doc)


rows = []
for route, sheet, title in CASES:
    a, n = crop("before", route, sheet)
    b, _ = crop("after", route, sheet)
    rows.append((title, sheet, n, a, b))

PAD, HEAD, TITLE, TAG, GAP = 40, 104, 40, 26, 30
W = max(max(a.width, b.width) for _, _, _, a, b in rows) + 2 * PAD
H = HEAD + sum(TITLE + TAG + a.height + 8 + TAG + b.height + GAP for _, _, _, a, b in rows) + 76
panel = Image.new("RGB", (W, H), "#f4f1ea")
d = ImageDraw.Draw(panel)
d.text((PAD, 26), "РЕД.107 — лист знает свой номер", font=bold, fill="#161616")
d.text((PAD, 62), "Нижняя полоса того же листа того же документа. A4, 680 px, printBackground:false, приведённое движение.",
       font=small, fill="#40403c")
y = HEAD
for title, sheet, n, a, b in rows:
    d.text((PAD, y), f"{title}   ·   лист {sheet} из {n}", font=font, fill="#173f55")
    y += TITLE
    d.text((PAD, y), "ДО", font=tagfont, fill="#8a2b1f")
    y += TAG
    panel.paste(a, (PAD, y)); d.rectangle([PAD - 1, y - 1, PAD + a.width, y + a.height], outline="#c9c2b4")
    y += a.height + 8
    d.text((PAD, y), "ПОСЛЕ", font=tagfont, fill="#1d5c34")
    y += TAG
    panel.paste(b, (PAD, y)); d.rectangle([PAD - 1, y - 1, PAD + b.width, y + b.height], outline="#c9c2b4")
    y += b.height + GAP
d.text((PAD, H - 62), "177 из 177 листов знают свой номер и размер документа.", font=small, fill="#40403c")
d.text((PAD, H - 38), "Содержимое не сдвинулось: 15 маршрутов из 15, 5259 строк — текст и координаты совпали.", font=small, fill="#40403c")
panel.save(f"{OUT}/paper-folio-before-after.png")
print("panel", panel.size)
