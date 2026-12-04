"""РЕД.106 — the printed citation, before and after, as the reader sees it.

Crops come straight out of the A4 PDFs the probe produced (printBackground:false,
680 px, reduced motion), so the panel shows ink, not a DOM screenshot.
"""
import pymupdf
from PIL import Image, ImageDraw, ImageFont

OUT = "/tmp/w34"
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
bold = ImageFont.truetype(FB, 26)
font = ImageFont.truetype(F, 21)
small = ImageFont.truetype(F, 18)
tagfont = ImageFont.truetype(FB, 18)

CASES = [
    ("making", "Открыть источник: BFI", "Реестр досье — запись источника", 62, None),
    ("making", "Открыть источник: The Baltimore Sun", "Реестр досье — самый длинный адрес, 227 знаков", 96, "81. Looking back"),
    ("truman", "Blu-ray.com — карточка издания", "Библиография статьи", 78, "Paramount Pictures — официальная"),
]


def crop(tag, route, needle, height, stop=None):
    doc = pymupdf.open(f"{OUT}/pdf/{tag}-{route}.pdf")
    for pno, page in enumerate(doc):
        hits = page.search_for(needle)
        if not hits:
            continue
        r = hits[0]
        bottom = r.y0 + height
        if stop:
            nxt = page.search_for(stop)
            nxt = [h for h in nxt if h.y0 > r.y1 + 2]
            if nxt:
                bottom = min(bottom, nxt[0].y0 - 8)
        band = pymupdf.Rect(30, max(0, r.y0 - 12), page.rect.width - 30, min(page.rect.height, bottom))
        pix = page.get_pixmap(clip=band, matrix=pymupdf.Matrix(2, 2), alpha=False)
        return Image.frombytes("RGB", (pix.width, pix.height), pix.samples), pno + 1
    raise SystemExit(f"not found: {tag} {route} {needle}")


rows = []
for route, needle, title, h, stop in CASES:
    a, pa = crop("before", route, needle, h, stop)
    b, pb = crop("after", route, needle, h, stop)
    rows.append((title, a, pa, b, pb))

PAD, HEAD, TITLE, TAG, GAP = 40, 104, 40, 28, 34
W = max(max(a.width, b.width) for _, a, _, b, _ in rows) + 2 * PAD
H = HEAD + sum(TITLE + TAG + a.height + 10 + TAG + b.height + GAP for _, a, _, b, _ in rows) + 56
panel = Image.new("RGB", (W, H), "#f4f1ea")
d = ImageDraw.Draw(panel)
d.text((PAD, 26), "РЕД.106 — адрес источника на бумаге", font=bold, fill="#161616")
d.text((PAD, 62), "A4, 680 px, printBackground:false, приведённое движение. Вырезки из PDF: сверху «до», снизу «после».",
       font=small, fill="#40403c")
y = HEAD
for title, a, pa, b, pb in rows:
    d.text((PAD, y), f"{title}   ·   лист {pa} → {pb}", font=font, fill="#173f55")
    y += TITLE
    d.text((PAD, y), "ДО", font=tagfont, fill="#8a2b1f")
    y += TAG
    panel.paste(a, (PAD, y)); d.rectangle([PAD - 1, y - 1, PAD + a.width, y + a.height], outline="#c9c2b4")
    y += a.height + 10
    d.text((PAD, y), "ПОСЛЕ", font=tagfont, fill="#1d5c34")
    y += TAG
    panel.paste(b, (PAD, y)); d.rectangle([PAD - 1, y - 1, PAD + b.width, y + b.height], outline="#c9c2b4")
    y += b.height + GAP
d.text((PAD, H - 42), "121 из 121 адреса в краске (было 0). Реестр 72 → 73 листа; остальные 13 маршрутов — без изменений.",
       font=small, fill="#40403c")
panel.save(f"{OUT}/paper-sources-before-after.png")
print("panel", panel.size)
