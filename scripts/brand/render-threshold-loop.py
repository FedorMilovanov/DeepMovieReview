#!/usr/bin/env python3
"""Animate the threshold still — the light moves, the stone does not.

The image is a doorway of light in a dark wall (`images/art/threshold-master.jpg`).
Turning it into a video by generating frames would be inventing a film that does
not exist. So nothing is generated here: every frame is the same photograph, and
only the light in it is displaced.

The model is the one the cover uses, in a cheaper form: a light field is sampled
from the still, that field is displaced by two travelling harmonics, and the
displacement is applied to the photograph only where the light is. Stone keeps
its edges because the mask is multiplied by the inverse of the local gradient —
a door frame that wobbles is the one thing that would give the trick away.

    python3 scripts/brand/render-threshold-loop.py            # full render
    python3 scripts/brand/render-threshold-loop.py --preview  # 3 frames, no encode
    python3 scripts/brand/render-threshold-loop.py --no-encode  # frames only

Loop: 8 s at 24 fps, 192 frames. Every term is an integer multiple of 1/8 Hz, so
frame 192 would be frame 0 exactly; the last frame written is 191 and the player
closes the seam. Measured, not assumed: `--preview` prints the difference between
the last and first frame next to an ordinary step.

Outputs (public/brand/motion):
    threshold-full.mp4   1600×900, CRF 20  — desktop
    threshold-lite.mp4    960×540, CRF 23  — phone
    threshold-full.jpg   poster, 1600×900
    threshold-lite.jpg   poster,  960×540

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

MASTER = "images/art/threshold-master.jpg"
OUT = "public/brand/motion"
SECONDS = 8
FPS = 24
FRAMES = SECONDS * FPS

FULL = (1600, 900)
LITE = (960, 540)


def ffmpeg_exe() -> str:
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
    except ImportError:  # pragma: no cover - fallback for a system ffmpeg
        return "ffmpeg"
    return get_ffmpeg_exe()


def light_mask(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Where the light moves, and where it only breathes."""
    lum = (rgb @ np.array([0.2126, 0.7152, 0.0722])) / 255.0
    lo, hi = 0.16, 0.72
    m = np.clip((lum - lo) / (hi - lo), 0.0, 1.0) ** 1.15

    # Gradient magnitude, normalised to its own 99th percentile, then inverted:
    # a crisp frame edge gets ~0 weight and stays put.
    gy, gx = np.gradient(lum)
    edge = np.hypot(gx, gy)
    edge /= max(np.percentile(edge, 99), 1e-6)
    m = m * np.clip(1.0 - 1.6 * edge, 0.0, 1.0)

    mask = Image.fromarray((m * 255).astype(np.uint8))
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    mask = np.asarray(mask, dtype=np.float32) / 255.0

    # The opening itself does not move. Its sky is thirty metres away and the
    # rim is the one line that tells the eye where the door is; bending either
    # makes the doorway look rubber. They keep the brightness pulse (applied
    # separately) and lose the displacement.
    far = np.clip((0.62 - lum) / 0.12, 0.0, 1.0)
    # A pixel already at 255 cannot get brighter, so a pulse there can only dim
    # it — the rim would flicker like a broken lamp. Fade the pulse out first.
    near_white = np.clip((0.9 - lum) / 0.15, 0.0, 1.0)
    far = np.asarray(Image.fromarray((far * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255.0
    return mask * far, mask * near_white


def fields(h: int, w: int, t: float) -> tuple[np.ndarray, np.ndarray]:
    """Two travelling harmonics; small, integer-period, seamless at t = 1."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    x = xs / w
    y = ys / h
    amp = w / 1600.0  # keep the same optical speed at any resolution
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


def frame(base: np.ndarray, masks: tuple[np.ndarray, np.ndarray], index: int) -> np.ndarray:
    t = index / FRAMES
    move, pulse = masks
    dx, dy = fields(base.shape[0], base.shape[1], t)
    moved = sample(base, dx, dy)
    m = move[..., None]
    out = base * (1 - m) + moved * m
    # A slow brightness pulse, 3.5 %, wherever the light is — including the sky.
    out = out * (1.0 + 0.035 * math.sin(2 * math.pi * t) * pulse[..., None])
    return np.clip(out, 0, 255)


def render(size: tuple[int, int], out_mp4: str, out_jpg: str, crf: int) -> None:
    source = Image.open(MASTER).convert("RGB")
    # Fill the target aspect from the master instead of stretching it.
    tw, th = size
    scale = max(tw / source.width, th / source.height)
    if scale != 1:
        source = source.resize((round(source.width * scale), round(source.height * scale)), Image.LANCZOS)
    left = (source.width - tw) // 2
    top = (source.height - th) // 2
    still = source.crop((left, top, left + tw, top + th))

    base = np.asarray(still, dtype=np.float32)
    masks = light_mask(base)

    still.save(out_jpg, quality=84, optimize=True, progressive=True)

    first = frame(base, masks, 0)
    Image.fromarray(first.astype(np.uint8)).save(out_jpg.replace(".jpg", "-frame0.png"))

    command = [
        ffmpeg_exe(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{tw}x{th}", "-r", str(FPS), "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
        out_mp4,
    ]
    process = subprocess.Popen(command, stdin=subprocess.PIPE)
    for index in range(FRAMES):
        process.stdin.write(frame(base, masks, index).astype(np.uint8).tobytes())
        if index % 24 == 0:
            print(f"  {out_mp4}: {index}/{FRAMES}", flush=True)
    process.stdin.close()
    if process.wait() != 0:
        raise SystemExit(f"ffmpeg failed for {out_mp4}")


def preview() -> None:
    source = Image.open(MASTER).convert("RGB").resize((800, 450), Image.LANCZOS)
    base = np.asarray(source, dtype=np.float32)
    masks = light_mask(base)
    frames = {i: frame(base, masks, i) for i in (0, FRAMES // 4, FRAMES - 1)}
    step = float(np.abs(frames[0] - frame(base, masks, 1)).mean())
    seam = float(np.abs(frames[FRAMES - 1] - frames[0]).mean())
    print(f"light moves over {(masks[0] > 0.15).mean() * 100:.1f} %, breathes over {(masks[1] > 0.15).mean() * 100:.1f} %")
    print(f"mean |diff| ordinary step {step:.2f} · seam {seam:.2f} (seam must not exceed a step)")
    strip = Image.new("RGB", (800, 450 * 3))
    for row, index in enumerate((0, FRAMES // 4, FRAMES - 1)):
        strip.paste(Image.fromarray(frames[index].astype(np.uint8)), (0, row * 450))
    strip.save("/tmp/out/threshold-preview.jpg", quality=88)
    print("preview: /tmp/out/threshold-preview.jpg")


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    if "--preview" in sys.argv:
        preview()
        return
    if "--no-encode" not in sys.argv:
        print("full")
        render(FULL, f"{OUT}/threshold-full.mp4", f"{OUT}/threshold-full.jpg", 20)
        print("lite")
        render(LITE, f"{OUT}/threshold-lite.mp4", f"{OUT}/threshold-lite.jpg", 23)
    for name in ("threshold-full.mp4", "threshold-lite.mp4", "threshold-full.jpg", "threshold-lite.jpg"):
        path = f"{OUT}/{name}"
        if os.path.exists(path):
            print(f"{path} — {os.path.getsize(path) / 1024:.1f} KB")
    for leftover in (f"{OUT}/threshold-full-frame0.png", f"{OUT}/threshold-lite-frame0.png"):
        if os.path.exists(leftover):
            os.remove(leftover)


if __name__ == "__main__":
    main()
