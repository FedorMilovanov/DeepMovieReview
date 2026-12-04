"""РЕД.105 — the press map panel: where a press reaches the link, and where it does not."""
import json
from PIL import Image, ImageDraw, ImageFont

F = lambda n, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans' + ('-Bold' if b else '') + '.ttf', n)

SIDES = [("before", "ДО · РЕД.104"), ("after", "ПОСЛЕ · РЕД.105")]
SCALE = 3
PAD = 18
CAP = 144

tiles = []
for tag, title in SIDES:
    d = json.load(open(f"/tmp/w33/map/{tag}.json"))
    im = Image.open(f"/tmp/w33/map/{tag}.png").convert("RGB")
    x0, y0, x1, y1 = d["box"]
    # anchor the crop on the text, not on the padded box: the box grew by 6 px
    grow = 0 if tag == "before" else 6
    top = y0 + grow
    bottom = y1 - grow
    crop = im.crop((int(x0) - PAD, int(top) - PAD, int(x1) + PAD, int(bottom) + PAD))
    crop = crop.resize((crop.width * SCALE, crop.height * SCALE), Image.NEAREST)
    dr = ImageDraw.Draw(crop, "RGBA")
    ox, oy = int(x0) - PAD, int(top) - PAD
    for x, y in d["live"]:
        px, py = (x - ox) * SCALE, (y - oy) * SCALE
        dr.ellipse([px - 2, py - 2, px + 2, py + 2], fill=(60, 190, 120, 110))
    for x, y in d["dead"]:
        px, py = (x - ox) * SCALE, (y - oy) * SCALE
        dr.rectangle([px - 2, py - 2, px + 2, py + 2], fill=(220, 60, 60, 150))
    cx, cy = (d["centre"][0] - ox) * SCALE, (d["centre"][1] - oy) * SCALE
    col = (255, 210, 60, 255)
    dr.line([cx - 16, cy, cx + 16, cy], fill=col, width=2)
    dr.line([cx, cy - 16, cx, cy + 16], fill=col, width=2)
    dr.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], outline=col, width=2)
    tiles.append((title, crop, d))

w = max(t[1].width for t in tiles)
h = max(t[1].height for t in tiles)
panel = Image.new("RGB", (w * 2 + 3 * 24, h + CAP + 24 * 2 + 34), (16, 16, 16))
dr = ImageDraw.Draw(panel)
for i, (title, crop, d) in enumerate(tiles):
    x = 24 + i * (w + 24)
    dr.text((x, 12), title, fill=(240, 240, 240), font=F(19, True))
    panel.paste(crop, (x, 40))
    total = len(d["dead"]) + len(d["live"])
    pct = round(len(d["dead"]) / total * 100, 1)
    lines = [
        f"середина: {'МЕРТВА' if d['centreDead'] else 'жива'}",
        f"мёртвых точек: {len(d['dead'])} из {total} ({pct} %)",
        "жёлтый крест — центр прямоугольника ссылки",
        "красное — нажатие не доходит до ссылки",
        "остаток справа — пустой хвост короткой строки: чернил там нет",
    ]
    for j, ln in enumerate(lines):
        dr.text((x, 40 + h + 12 + j * 20), ln, fill=(210, 210, 210) if j else (255, 210, 60), font=F(15, j == 0))
dr.text((24, panel.height - 22),
        "Chromium 158 · 390 px · reduced motion · сетка 2 px по прямоугольнику ссылки · elementFromPoint",
        fill=(150, 150, 150), font=F(13))
panel.save("/home/user/DeepMovieReview/.capture/gm-02/canonical-finding/press-targets/press-map-before-after.png")
print("panel", panel.size)
