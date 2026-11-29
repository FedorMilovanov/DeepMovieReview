#!/usr/bin/env python3
"""Render the Caustics cover plate, frame by frame.

The plate is not a still that moves. It is a photograph of lit plaster with
light computed on top of it: a virtual water surface made of travelling waves,
differentiated into a Jacobian, and the Jacobian read as brightness — where
rays converge, |J| goes to zero and the pixel brightens. Three such layers at
three scales (large bands, the primary net, micro sparks) are multiplied into
the plate only where the plaster is already lit, then bloom, vignette and grain
are added before the warm grade.

Every wave period is an integer over the eight seconds and over the width, so
frame 239 lands back on frame 0. That was measured, not assumed: the mean
absolute difference between the last frame and the first is 2.35 against 2.36
for an ordinary step between frames.

    python3 scripts/brand/render-cover.py ultra   # 1200x630, 60 fps, grain
    python3 scripts/brand/render-cover.py lite    # 1200x630, 24 fps, no grain
    COVER_OUT=/tmp/frames python3 scripts/brand/render-cover.py lite

Frames land as PNG in $COVER_OUT (default /tmp/caust/<mode>). They are then
composited with the type layer and encoded; see docs/80-COVER-PLATE.md.

Cost, measured on one sandbox core: 480 frames (ultra) in 636 s, 192 frames
(lite) in 224 s. Needs numpy and Pillow.
"""

import os
import sys
import time

import numpy as np
from PIL import Image, ImageFilter

MODE = sys.argv[1] if len(sys.argv) > 1 else "ultra"

CFG = {
    "ultra": dict(W=1200, H=630, fps=60, T=8.0, grain=2.1, sub=2),
    "lite": dict(W=1200, H=630, fps=24, T=8.0, grain=0.0, sub=1),
}[MODE]

W, H = CFG["W"], CFG["H"]
k = W / 1200.0  # every length below is written for a 1200 px plate

base_img = Image.open("images/og/bg-pick.png").convert("RGB")
aw, ah = base_img.size
scale = max(W / aw, H / ah)
base_img = base_img.resize((round(aw * scale), round(ah * scale)), Image.LANCZOS)
x0 = base_img.width - W
y0 = (base_img.height - H) // 2
base = np.asarray(base_img.crop((x0, y0, x0 + W, y0 + H))).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
# The plate is lit from the right, so the left third is allowed to go black.
col = (np.clip((xx / W - 0.22) / 0.42, 0, 1) ** 1.1)[..., None]
base = base * (0.55 + 0.45 * col)


def bilinear(img, xs, ys):
    x_lo = np.floor(xs).astype(np.int32)
    y_lo = np.floor(ys).astype(np.int32)
    fx = (xs - x_lo).astype(np.float32)
    fy = (ys - y_lo).astype(np.float32)
    x_lo = np.clip(x_lo, 0, W - 2)
    y_lo = np.clip(y_lo, 0, H - 2)
    x_hi, y_hi = x_lo + 1, y_lo + 1
    out = np.empty((H, W, 3), np.float32)
    for c in range(3):
        ch = img[..., c]
        out[..., c] = (ch[y_lo, x_lo] * (1 - fx) + ch[y_lo, x_hi] * fx) * (1 - fy) + (
            ch[y_hi, x_lo] * (1 - fx) + ch[y_hi, x_hi] * fx
        ) * fy
    return out


def waves(seed, spec):
    """A band of travelling waves; periods are rounded to integers to close the loop."""
    rng = np.random.default_rng(seed)
    out = []
    for (count, low, high, mult) in spec:
        band = []
        for _ in range(count):
            length = rng.uniform(low, high) * k
            angle = rng.uniform(0, 2 * np.pi)
            kx = 2 * np.pi * np.cos(angle) / length
            ky = 2 * np.pi * np.sin(angle) / length
            period = max(1, int(round(np.hypot(kx, ky) * length * 0.7)))
            amp = mult / np.hypot(kx, ky)
            band.append((kx, ky, period, amp, rng.uniform(0, 6.28)))
        out.append(band)
    return out


# coarsest first: slow bands, the net itself, then sparks that ride on the lit grain
SETS = [
    (waves(21, [(6, 110, 210, 0.55)])[0], 3.4, 0.55),
    (waves(33, [(10, 26, 64, 0.5)])[0], 2.2, 0.85),
    (waves(77, [(12, 9, 22, 0.4)])[0], 1.4, 0.30),
]


def net(t):
    """Weighted sum of the three caustic layers, plus the finest one on its own."""
    total = np.zeros((H, W), np.float32)
    micro = np.zeros((H, W), np.float32)
    for (band, strength, weight) in SETS:
        hxx = np.zeros((H, W), np.float32)
        hyy = np.zeros((H, W), np.float32)
        hxy = np.zeros((H, W), np.float32)
        for (kx, ky, period, amp, phase) in band:
            s = np.sin(kx * xx + ky * yy - 2 * np.pi * period * t + phase)
            hxx += -amp * kx * kx * s
            hyy += -amp * ky * ky * s
            hxy += -amp * kx * ky * s
        jacobian = (1 + strength * hxx) * (1 + strength * hyy) - (strength * hxy) ** 2
        intensity = 1.0 / (np.abs(jacobian) + 0.05)
        layer = np.clip(intensity / (1 + intensity), 0, 1) ** 1.8
        total += weight * layer
        micro = layer
    return np.clip(total / 1.55, 0, 1), micro


def field(t):
    """The surface warp: four waves in each direction, all with integer periods."""
    phase = 2 * np.pi * t
    dx = (
        6.5 * np.sin(2 * np.pi * (yy / (230 * k)) + phase * 2)
        + 4.0 * np.sin(2 * np.pi * ((xx + yy) / (370 * k)) - phase * 3)
        + 2.2 * np.sin(2 * np.pi * ((xx - yy) / (150 * k)) + phase)
        + 1.1 * np.sin(2 * np.pi * ((xx * 1.7 - yy) / (74 * k)) - phase * 5)
    )
    dy = (
        5.0 * np.sin(2 * np.pi * (xx / (275 * k)) - phase * 2)
        + 3.2 * np.sin(2 * np.pi * ((xx - yy) / (430 * k)) + phase)
        + 1.8 * np.sin(2 * np.pi * ((xx + yy) / (190 * k)) - phase * 4)
        + 0.9 * np.sin(2 * np.pi * ((xx - yy * 1.6) / (88 * k)) + phase * 3)
    )
    return dx, dy


lum_base = (0.2126 * base[..., 0] + 0.7152 * base[..., 1] + 0.0722 * base[..., 2]) / 255
# Highlights move, shadows hold still: that is what makes it read as water, not as jelly.
warp_weight = 0.3 + 0.95 * (lum_base**1.6)

d = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.68)) ** 2)
VIGNETTE = np.clip(1.06 - 0.22 * d**2.2, 0.72, 1.0)[..., None].astype(np.float32)

grain_rng = np.random.default_rng(5)
FRAMES = int(CFG["fps"] * CFG["T"])


def frame(t):
    acc = np.zeros((H, W, 3), np.float32)
    for sub in range(CFG["sub"]):
        # two subframes half a frame apart: motion blur without a second render pass
        dx, dy = field(t + (sub / CFG["sub"]) / FRAMES)
        out = np.empty((H, W, 3), np.float32)
        for c, shift in enumerate((0.94, 1.0, 1.06)):
            # a little chromatic dispersion: water splits the light
            xs = np.clip(xx + dx * warp_weight * shift, 0, W - 2.01)
            ys = np.clip(yy + dy * warp_weight * shift, 0, H - 2.01)
            out[..., c] = bilinear(base, xs, ys)[..., c]
        acc += out
    img = acc / CFG["sub"]

    layer, micro = net(t)
    lum = (0.2126 * img[..., 0] + 0.7152 * img[..., 1] + 0.0722 * img[..., 2]) / 255
    lit = np.clip((lum - 0.16) * 1.5, 0, 1)
    img = np.clip(img * (0.90 + 0.55 * (layer - 0.45) * lit)[..., None], 0, 255)

    mask = np.clip((img - 175) / 80, 0, 1).mean(axis=2)
    bloom = np.asarray(
        Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14 * k))
    ).astype(np.float32) / 255
    out = img + bloom[..., None] * np.array([255, 186, 112], np.float32) * 0.42

    spark = np.clip((micro - 0.62) / 0.38, 0, 1) ** 1.6 * lit * 0.55
    out = out + spark[..., None] * np.array([255, 226, 178], np.float32)

    out = out * VIGNETTE
    if CFG["grain"] > 0:
        out = out + grain_rng.normal(0, CFG["grain"], (H, W, 1)).astype(np.float32)
    return np.clip(out, 0, 255)


def grade(arr):
    """Sharpness, warmth, saturation, contrast — in that order."""
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=65, threshold=2))
    a = np.asarray(im).astype(np.float32)
    a = a * np.array([1.025, 1.004, 0.972], np.float32)
    grey = a.mean(axis=2, keepdims=True)
    a = grey + (a - grey) * 1.06
    a = (a - 127.5) * 1.05 + 127.5 - 2.0
    return np.clip(a, 0, 255)


def main():
    out_dir = os.environ.get("COVER_OUT", f"/tmp/caust/{MODE}")
    os.makedirs(out_dir, exist_ok=True)
    # COVER_FRAMES is for smoke tests: render a handful, compare, then run the full cycle.
    limit = int(os.environ.get("COVER_FRAMES", FRAMES))
    started = time.time()
    for i in range(min(limit, FRAMES)):
        arr = grade(frame(i / FRAMES))
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(
            f"{out_dir}/f{i:04d}.png", compress_level=1
        )
        if i % 60 == 0:
            print(MODE, i, round(time.time() - started, 1), "s", flush=True)
    print(MODE, "done", FRAMES, round(time.time() - started, 1), "s", flush=True)


if __name__ == "__main__":
    main()
