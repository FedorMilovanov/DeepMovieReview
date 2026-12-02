#!/usr/bin/env python3
"""Optical seal — independently authored corner ornament for CAUSTICS.

Provenance: this geometry is constructed here from scratch (circular arc +
radial index ticks, deterministic seed). No bytes, paths or coordinates are
taken from DMR-art-pool-v1, whose per-asset rights are UNVERIFIED — INTERNAL
SOURCE ONLY (art-library/PROVENANCE.md, PR #158). The pack was used only as
visual direction: an oversized measurement arc that runs past the corner.

Output: a single standalone SVG, viewBox 0 0 440 440, centre at the top-right
corner so the arc is cut by the top and right edges and reads as continuing
beyond the frame.
"""
import math
import random

R = 380.0          # arc radius
CX, CY = 440.0, 0.0  # centre sits exactly on the top-right corner
GOLD = "216,192,157"

rng = random.Random(10909)  # seed = the study's day number, reproducible


def pt(angle_deg, radius):
    a = math.radians(angle_deg)
    return CX + radius * math.cos(a), CY + radius * math.sin(a)


# Arc from 96deg (near the right edge) to 176deg (near the top edge).
a0, a1 = 96.0, 176.0
x0, y0 = pt(a0, R)
x1, y1 = pt(a1, R)
parts = [
    f'<path d="M{x0:.2f} {y0:.2f} A{R:.0f} {R:.0f} 0 0 0 {x1:.2f} {y1:.2f}" '
    f'fill="none" stroke="rgba({GOLD},.62)" stroke-width="1.1"/>'
]

# Index ticks: short radial marks inward from the arc, a few long index marks.
# Density eases out toward the top so the mark stays quiet where text sits.
n = 88
for i in range(n):
    t = i / (n - 1)
    ang = a0 + (a1 - a0) * t
    if rng.random() > 0.82 - 0.30 * t:
        continue
    major = i % 11 == 0
    length = (26 + 16 * rng.random()) if major else (5 + 15 * rng.random() ** 2)
    opacity = (0.55 if major else 0.18 + 0.26 * rng.random()) * (1.0 - 0.45 * t)
    ax, ay = pt(ang, R)
    bx, by = pt(ang, R - length)
    parts.append(
        f'<path d="M{ax:.2f} {ay:.2f} L{bx:.2f} {by:.2f}" fill="none" '
        f'stroke="rgba({GOLD},{opacity:.3f})" stroke-width="{1.0 if major else 0.8:.1f}"/>'
    )

# A single filled index dot where the scale starts.
dx, dy = pt(a0 + 1.5, R)
parts.append(f'<circle cx="{dx:.2f}" cy="{dy:.2f}" r="1.8" fill="rgba({GOLD},.7)"/>')

svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 440" '
    'width="440" height="440" role="presentation" focusable="false">'
    + "".join(parts)
    + "</svg>\n"
)
open("public/art/optical-seal.svg", "w").write(svg)
print(f"optical-seal.svg written: {len(svg)} bytes, {len(parts)} shapes")
