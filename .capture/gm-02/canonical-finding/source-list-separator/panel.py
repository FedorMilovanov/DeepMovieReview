"""W39 / РЕД.111 — before/after panel of the dangling separator.

Crops the head of the trailing sheet of `second` (p4) and `fast` (p21) from the
true A/B PDFs, at identical scale, and stacks base over fixed with labels.
"""
import pymupdf
from pathlib import Path

OUT = Path("/tmp/w39")
SCALE = 2.0
# (route, sheet, y0, y1) in PDF points — whole-line boundaries, padded
CROPS = [("second", 4, 34, 130), ("fast", 21, 86, 176)]
LABELS = {"b2": "ДО — пустой список рисует линейку", "fixed": "ПОСЛЕ — линейки нет"}
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def crop(tag, route, sheet, y0, y1):
    d = pymupdf.open(OUT / f"pdf/{tag}-{route}.pdf")
    p = d[sheet - 1]
    r = pymupdf.Rect(36, y0, p.rect.width - 36, y1)
    pm = p.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=r)
    d.close()
    return pm


def main():
    tiles = []
    for route, sheet, y0, y1 in CROPS:
        for tag in ("b2", "fixed"):
            tiles.append((f"{route} p{sheet} · {LABELS[tag]}", crop(tag, route, sheet, y0, y1)))

    pad, gap, label_h = 18, 14, 26
    w = max(t[1].width for t in tiles) + pad * 2
    h = pad + sum(label_h + t[1].height + gap for t in tiles)
    canvas = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, w, h))
    canvas.clear_with(255)

    doc = pymupdf.open()
    page = doc.new_page(width=w, height=h)
    page.draw_rect(pymupdf.Rect(0, 0, w, h), color=None, fill=(1, 1, 1))
    y = pad
    for label, pm in tiles:
        page.insert_font(fontname="cyr", fontfile=FONT)
        page.insert_text((pad, y + 15), label, fontsize=11, fontname="cyr",
                         color=(0.12, 0.12, 0.12))
        y += label_h
        page.insert_image(pymupdf.Rect(pad, y, pad + pm.width, y + pm.height), pixmap=pm)
        page.draw_rect(pymupdf.Rect(pad, y, pad + pm.width, y + pm.height),
                       color=(0.75, 0.75, 0.75), width=0.6)
        y += pm.height + gap
    out = OUT / "panel.png"
    page.get_pixmap(matrix=pymupdf.Matrix(1, 1)).save(out)
    doc.close()
    print(f"panel: {out} {w}x{h}")


if __name__ == "__main__":
    main()
