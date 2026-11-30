#!/usr/bin/env python3
"""Animate a still — the light moves, the picture does not.

Three plates are built by the same code, so it takes a preset:

    --preset=threshold   images/art/threshold-master.jpg   doorway of light, /films
    --preset=cover       images/art/cover-water.png        deep water  → cover-water-*
    --preset=arch        images/art/cover-arch.png         stone ring  → cover-arch-*

Turning a still into a video by generating frames would be inventing a film that
does not exist. So nothing is generated here: every frame is the same photograph,
and only the light in it is displaced.

A light field is sampled from the still, that field is displaced by two travelling
harmonics, and the displacement is applied to the photograph only where the light
is. Edges keep their place because the mask is multiplied by the inverse of the
local gradient — a door frame that wobbles, or the lip of a wave that slides, is
the one thing that would give the trick away.

    python3 scripts/brand/render-threshold-loop.py                     # threshold
    python3 scripts/brand/render-threshold-loop.py --preset=cover      # the cover
    python3 scripts/brand/render-threshold-loop.py --preset=cover --preview

Loop: 8 s. Every term is an integer multiple of 1/8 Hz, so the last frame would be
frame 0 exactly; the player closes the seam. Measured, not assumed: `--preview`
prints the difference between the last and first frame next to an ordinary step.

Outputs (public/brand/motion), per preset:
    threshold-full.mp4   1600×900, 24 fps, CRF 20  — desktop
    threshold-lite.mp4    960×540, CRF 23            — phone
    threshold-full.jpg / -lite.jpg   posters
    cover-water-full.mp4 1200×630, 30 fps, CRF 21
    cover-water-lite.mp4 1200×630, 24 fps, CRF 27
    cover-water-full.jpg            one poster for both cuts (same pixels)

The cover preset also grades the still: the frame arrives with teal in the shadows
and the brand is amber, so blue and green are pulled out of the darks while the
gold stays where it is (`grade()`), before any frame is computed.

Needs numpy, Pillow and an ffmpeg binary. `imageio-ffmpeg` ships one; the script
uses it when `ffmpeg` is not on PATH, so no system package is required.
"""
import math
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

OUT = "public/brand/motion"
SECONDS = 8

# Three plates now use this renderer, so the numbers live in presets rather than
# in constants: the threshold is a still doorway, the cover is deep water and its
# light can move further out of the shadows before it reads as liquid, the arch
# may move furthest of all because its light sits on stone, not on water. The
# preset key is not always the output name — `cover` writes `cover-water-*` and
# `arch` writes `cover-arch-*` — so grep the key, not the file.
PRESETS = {
    "threshold": {
        "master": "images/art/threshold-master.jpg",
        "name": "threshold",
        "full": {"size": (1600, 900), "fps": 24, "crf": 20},
        "lite": {"size": (960, 540), "fps": 24, "crf": 23},
        "far_hi": 0.62,
        "pulse_hi": 0.90,
        "amplitude": 1.0,
    },
    "cover": {
        "master": "images/art/cover-water.png",
        "name": "cover-water",
        "full": {"size": (1200, 630), "fps": 30, "crf": 21},
        "lite": {"size": (1200, 630), "fps": 24, "crf": 27},
        "far_hi": 0.86,
        "pulse_hi": 0.97,
        "amplitude": 1.4,
        # Both cuts are the same 1200×630, so one poster covers them both; a
        # second copy would be the same pixels under a second name (25 KB of
        # that is not worth a rule that says every plate needs two posters).
        "poster_cut": "full",
        # The still arrives with teal in the shadows, which is the palette we
        # renamed away from. Pull the blue and green out of the darks, leave the
        # gold where it is: (blue, green, desaturate shadows, gain).
        "grade": (0.55, 0.72, 0.35, 1.03),
    },
    "arch": {
        "master": "images/art/cover-arch.png",
        "name": "cover-arch",
        "full": {"size": (1200, 630), "fps": 30, "crf": 22},
        "lite": {"size": (1200, 630), "fps": 24, "crf": 28},
        "far_hi": 0.90,
        "pulse_hi": 0.98,
        "amplitude": 2.4,
        # The guard is softer than at the threshold: here the ripples on open
        # water are edges too, and a frozen reflection looks like glass.
        "edge_guard": 0.95,
        # The arch meets the water at 0.47 of the height; ripples below that line
        # drift sideways, which is what makes the reflection read as water.
        "ripple": (3.4, 0.45, 4.0),
        # One poster again: both cuts are the same 1200×630.
        "poster_cut": "full",
        # No grade here on purpose: this frame arrives amber — shadows are
        # r9 g8 b6, the brand palette rather than teal. Any colour move would be
        # taste, and the plate is the owner's choice, not ours to reinterpret.
    },
}


def ffmpeg_exe() -> str:
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
    except ImportError:  # pragma: no cover - fallback for a system ffmpeg
        return "ffmpeg"
    return get_ffmpeg_exe()


def light_mask(
    rgb: np.ndarray, far_hi: float = 0.62, pulse_hi: float = 0.90, edge_guard: float = 1.6
) -> tuple[np.ndarray, np.ndarray]:
    """Where the light moves, and where it only breathes."""
    lum = (rgb @ np.array([0.2126, 0.7152, 0.0722])) / 255.0
    lo, hi = 0.16, 0.72
    m = np.clip((lum - lo) / (hi - lo), 0.0, 1.0) ** 1.15

    # Gradient magnitude, normalised to its own 99th percentile, then inverted:
    # a crisp frame edge gets ~0 weight and stays put. How hard it holds is a
    # preset's business: a door frame must not move at all, but the ripples on
    # open water are edges too, and freezing them would kill the shot.
    gy, gx = np.gradient(lum)
    grad = np.hypot(gx, gy)
    grad /= max(np.percentile(grad, 99), 1e-6)
    m = m * np.clip(1.0 - edge_guard * grad, 0.0, 1.0)

    mask = Image.fromarray((m * 255).astype(np.uint8))
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    mask = np.asarray(mask, dtype=np.float32) / 255.0

    # The opening itself does not move. Its sky is thirty metres away and the
    # rim is the one line that tells the eye where the door is; bending either
    # makes the doorway look rubber. They keep the brightness pulse (applied
    # separately) and lose the displacement.
    far = np.clip((far_hi - lum) / 0.12, 0.0, 1.0)
    # A pixel already at 255 cannot get brighter, so a pulse there can only dim
    # it — the rim would flicker like a broken lamp. Fade the pulse out first.
    near_white = np.clip((pulse_hi - lum) / 0.15, 0.0, 1.0)
    far = np.asarray(Image.fromarray((far * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255.0
    return mask * far, mask * near_white


def fields(h: int, w: int, t: float, amplitude: float = 1.0) -> tuple[np.ndarray, np.ndarray]:
    """Two travelling harmonics; small, integer-period, seamless at t = 1."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    x = xs / w
    y = ys / h
    amp = (w / 1600.0) * amplitude  # same optical speed at any resolution
    phase = 2 * math.pi * t

    dx = amp * (
        5.0 * np.sin(2 * math.pi * (1 * x + 1 * y) + phase)
        + 3.0 * np.sin(2 * math.pi * (2 * x - 1 * y) - 2 * phase)
    )
    dy = amp * (
        4.0 * np.sin(2 * math.pi * (1 * y - 1 * x) - phase)
        + 2.5 * np.sin(2 * math.pi * (1 * x + 2 * y) + 2 * phase)
    )
    return dx, dy


def grade(rgb: np.ndarray, settings: tuple[float, float, float, float]) -> np.ndarray:
    """Warm the shadows without touching the light that is already gold."""
    blue, green, desat, gain = settings
    weights = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    lum = ((rgb @ weights) / 255.0)[..., None]
    out = rgb.copy()
    # The darker the pixel, the more of its blue and green it gives up.
    out[..., 2:3] = rgb[..., 2:3] * (blue + (1 - blue) * lum)
    out[..., 1:2] = rgb[..., 1:2] * (green + (1 - green) * lum)
    luma = (out @ weights)[..., None]
    out = out * (1 - desat * (1 - lum)) + luma * (desat * (1 - lum))
    return np.clip(out * gain, 0, 255)


def sample(img: np.ndarray, dx: np.ndarray, dy: np.ndarray) -> np.ndarray:
    """Bilinear gather. 10 px of displacement does not deserve scipy."""
    h, w, _ = img.shape
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    sx = np.clip(xs + dx, 0, w - 1.001)
    sy = np.clip(ys + dy, 0, h - 1.001)
    x0 = sx.astype(np.int32)
    y0 = sy.astype(np.int32)
    fx = (sx - x0)[..., None]
    fy = (sy - y0)[..., None]
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    top = img[y0, x0] * (1 - fx) + img[y0, x1] * fx
    bottom = img[y1, x0] * (1 - fx) + img[y1, x1] * fx
    return top * (1 - fy) + bottom * fy


def frame(
    base: np.ndarray,
    masks: tuple[np.ndarray, np.ndarray],
    index: int,
    total: int,
    amplitude: float = 1.0,
    ripple: tuple[float, float, float] | None = None,
) -> np.ndarray:
    t = index / total
    move, pulse = masks
    dx, dy = fields(base.shape[0], base.shape[1], t, amplitude)
    if ripple:
        # Standing water is not still: the reflection under the surface drifts
        # sideways in slow ripples, and that is the one motion a displaced
        # photograph cannot fake by moving light alone. `ripple` is
        # (pixels, waterline as a fraction of height, cycles across the width);
        # it is masked by the light, so the dark stone stays put.
        strength, waterline, cycles = ripple
        ys, xs = np.mgrid[0 : base.shape[0], 0 : base.shape[1]].astype(np.float32)
        depth = np.clip((ys / base.shape[0] - waterline) / 0.35, 0.0, 1.0)
        phase = 2 * math.pi * t
        sway = np.sin(2 * math.pi * cycles * xs / base.shape[1] + phase) * depth
        curl = np.cos(2 * math.pi * cycles * 1.7 * ys / base.shape[0] - 2 * phase) * depth
        dx = dx + strength * sway * move
        dy = dy + 0.45 * strength * curl * move
    moved = sample(base, dx, dy)
    m = move[..., None]
    out = base * (1 - m) + moved * m
    # A slow brightness pulse, 3.5 %, wherever the light is — including the sky.
    out = out * (1.0 + 0.035 * math.sin(2 * math.pi * t) * pulse[..., None])
    return np.clip(out, 0, 255)


def render(preset: dict, cut: str) -> None:
    settings = preset[cut]
    tw, th = settings["size"]
    fps = settings["fps"]
    total = SECONDS * fps
    name = f"{preset['name']}-{cut}"
    out_mp4 = f"{OUT}/{name}.mp4"
    out_jpg = f"{OUT}/{name}.jpg"

    source = Image.open(preset["master"]).convert("RGB")
    # Fill the target aspect from the master instead of stretching it.
    scale = max(tw / source.width, th / source.height)
    if scale != 1:
        source = source.resize((round(source.width * scale), round(source.height * scale)), Image.LANCZOS)
    left = (source.width - tw) // 2
    top = (source.height - th) // 2
    still = source.crop((left, top, left + tw, top + th))
    if preset.get("grade"):
        still = Image.fromarray(grade(np.asarray(still, dtype=np.float32), preset["grade"]).astype(np.uint8))

    base = np.asarray(still, dtype=np.float32)
    masks = light_mask(base, preset["far_hi"], preset["pulse_hi"], preset.get("edge_guard", 1.6))
    if preset.get("poster_cut", cut) == cut:
        still.save(out_jpg, quality=84, optimize=True, progressive=True)

    command = [
        ffmpeg_exe(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{tw}x{th}", "-r", str(fps), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", str(settings["crf"]),
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
        out_mp4,
    ]
    process = subprocess.Popen(command, stdin=subprocess.PIPE)
    for index in range(total):
        process.stdin.write(
            frame(base, masks, index, total, preset["amplitude"], preset.get("ripple")).astype(np.uint8).tobytes()
        )
        if index % fps == 0:
            print(f"  {out_mp4}: {index}/{total}", flush=True)
    process.stdin.close()
    if process.wait() != 0:
        raise SystemExit(f"ffmpeg failed for {out_mp4}")


def preview(preset: dict) -> None:
    source = Image.open(preset["master"]).convert("RGB").resize((800, 450), Image.LANCZOS)
    if preset.get("grade"):
        source = Image.fromarray(grade(np.asarray(source, dtype=np.float32), preset["grade"]).astype(np.uint8))
    base = np.asarray(source, dtype=np.float32)
    masks = light_mask(base, preset["far_hi"], preset["pulse_hi"], preset.get("edge_guard", 1.6))
    total = SECONDS * 24
    marks = (0, total // 4, total - 1)
    def shot(i: int) -> np.ndarray:
        return frame(base, masks, i, total, preset["amplitude"], preset.get("ripple"))

    frames = {i: shot(i) for i in marks}
    step = float(np.abs(frames[0] - shot(1)).mean())
    seam = float(np.abs(frames[marks[-1]] - frames[0]).mean())
    print(f"light moves over {(masks[0] > 0.15).mean() * 100:.1f} %, breathes over {(masks[1] > 0.15).mean() * 100:.1f} %")
    print(f"mean |diff| ordinary step {step:.2f} · seam {seam:.2f} (seam must not exceed a step)")
    strip = Image.new("RGB", (800, 450 * 3))
    for row, index in enumerate(marks):
        strip.paste(Image.fromarray(frames[index].astype(np.uint8)), (0, row * 450))
    out = f"/tmp/out/{preset['name']}-preview.jpg"
    strip.save(out, quality=88)
    print(f"preview: {out}")


def main() -> None:
    args = sys.argv[1:]
    name = "threshold"
    for arg in args:
        if arg.startswith("--preset="):
            name = arg.split("=", 1)[1]
    preset = PRESETS.get(name)
    if preset is None:
        raise SystemExit(f"unknown preset {name}; known: {', '.join(PRESETS)}")

    os.makedirs(OUT, exist_ok=True)
    if "--preview" in args:
        preview(preset)
        return
    for cut in ("full", "lite"):
        print(f"{preset['name']} {cut}")
        render(preset, cut)
    cuts = ("full", "lite")
    for cut in cuts:
        for suffix in ("mp4", "jpg"):
            path = f"{OUT}/{preset['name']}-{cut}.{suffix}"
            if os.path.exists(path):
                print(f"{path} — {os.path.getsize(path) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
