#!/usr/bin/env python3
"""Turn an image-to-video clip into a cover-ready loop.

An external model (Kling, Veo, Runway, Sora, Dreamina) gives motion this project
cannot compute — real fluid, drifting dust, organic shimmer — and charges for it
in megabytes and in one thing it will not give: a loop. Its last frame is never
its first, because it was asked for a shot, not a cycle.

So the clip is not shipped as it arrives. It is cropped to the band, optionally
graded with the same numbers the procedural plates use, and made into a
palindrome: forward, then backward, with the turning frames not doubled. The
last frame is then literally the first one, and the seam is a step, not a jump.
The price is named in the report: a camera that moves now moves both ways.

    python3 scripts/brand/loop-from-video.py --in=/tmp/dreamina.mp4 --name=cover-arch-ai
    python3 scripts/brand/loop-from-video.py --in=clip.mp4 --name=x --grade=warm --seconds=6

Outputs land in public/brand/motion:
    <name>-full.mp4   1200×630, source fps, CRF 22
    <name>-lite.mp4   1200×630, 24 fps,   CRF 28
    <name>-full.jpg   poster from the first frame

The report is the point of the script: weight of both cuts, the ordinary step
between frames, the seam at the loop, how much of the frame moves, and whether
the area under the copy breathes (a plate that brightens under white text by 3×
is a design change, not an encoding detail).
"""
import argparse
import os
import subprocess

import numpy as np
from PIL import Image

OUT = "public/brand/motion"
WIDTH, HEIGHT = 1200, 630
GRADE_WARM = (0.55, 0.72, 0.35, 1.03)  # the numbers the `cover` preset uses
FFMPEG = None


def ffmpeg() -> str:
    global FFMPEG
    if FFMPEG is None:
        try:
            from imageio_ffmpeg import get_ffmpeg_exe

            FFMPEG = get_ffmpeg_exe()
        except ImportError:  # pragma: no cover - a system ffmpeg will do
            FFMPEG = "ffmpeg"
    return FFMPEG


def probe(path: str) -> tuple[float, int]:
    out = subprocess.run(
        [ffmpeg(), "-hide_banner", "-i", path], capture_output=True, text=True
    ).stderr
    fps = 24.0
    for line in out.splitlines():
        if "Video:" in line and "fps" in line:
            for part in line.split(","):
                part = part.strip()
                if part.endswith("fps"):
                    try:
                        fps = float(part.split()[0])
                    except ValueError:
                        pass
    return fps, 0


# Where the crop sits when the clip is not the band's shape. A 16:9 clip loses
# 45 px of height at 1200 wide, and the choice of which 45 matters: a ring whose
# crown already touches the top of the source cannot afford another crop there,
# while a clip with its subject low in frame cannot afford one at the bottom.
FOCUS_EXPR = {"top": "0", "center": "(ih-{h})/2", "bottom": "ih-{h}"}


def decode(path: str, fps: float, seconds: float, focus: str = "center") -> tuple[np.ndarray, np.ndarray]:
    """Crop to the band — where `focus` says — and hand back the first `seconds`."""
    # Scale so both sides at least cover the band, then crop from the chosen edge.
    y = FOCUS_EXPR[focus].format(h=HEIGHT)
    vf = (
        f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
        f"crop={WIDTH}:{HEIGHT}:0:{y},setsar=1"
    )
    raw = subprocess.run(
        [ffmpeg(), "-v", "error", "-i", path, "-vf", vf, "-frames:v", str(int(seconds * fps)),
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True,
    ).stdout
    frames = np.frombuffer(raw, dtype=np.uint8)
    count = len(frames) // (WIDTH * HEIGHT * 3)
    return frames[: count * WIDTH * HEIGHT * 3].reshape(count, HEIGHT, WIDTH, 3), np.array([])


def grade(frames: np.ndarray, settings: tuple[float, float, float, float] | None) -> np.ndarray:
    if not settings:
        return frames
    blue, green, desat, gain = settings
    weights = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    out = np.empty_like(frames)
    # Frame by frame: a full clip as float32 is two gigabytes for nothing.
    for index, frame in enumerate(frames):
        rgb = frame.astype(np.float32)
        lum = ((rgb @ weights) / 255.0)[..., None]
        moved = rgb.copy()
        moved[..., 2:3] = rgb[..., 2:3] * (blue + (1 - blue) * lum)
        moved[..., 1:2] = rgb[..., 1:2] * (green + (1 - green) * lum)
        luma = (moved @ weights)[..., None]
        moved = moved * (1 - desat * (1 - lum)) + luma * (desat * (1 - lum))
        out[index] = np.clip(moved * gain, 0, 255).astype(np.uint8)
    return out


def palindrome(frames: np.ndarray) -> np.ndarray:
    """Forward, then backward, with the turning frames not played twice."""
    order = list(range(len(frames))) + list(range(len(frames) - 2, -1, -1))
    return frames[order]


def encode(frames: np.ndarray, path: str, fps: float, crf: int) -> int:
    process = subprocess.Popen(
        [ffmpeg(), "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{WIDTH}x{HEIGHT}", "-r", str(fps), "-i", "-", "-an",
         "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
         "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", path],
        stdin=subprocess.PIPE,
    )
    for frame in frames:
        process.stdin.write(frame.tobytes())
    process.stdin.close()
    if process.wait() != 0:
        raise SystemExit(f"ffmpeg failed for {path}")
    return os.path.getsize(path)


def measure(path: str) -> dict:
    """Step, seam, how much moves, and what happens under the copy."""
    weights = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    size = WIDTH * HEIGHT * 3
    process = subprocess.Popen(
        [ffmpeg(), "-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    first = previous = None
    steps: list[float] = []
    zones: list[float] = []
    sample_first = sample_late = None
    count = 0
    early: list = []
    while True:
        buffer = process.stdout.read(size)
        if len(buffer) < size:
            break
        frame = np.frombuffer(buffer, dtype=np.uint8).reshape(HEIGHT, WIDTH, 3).astype(np.int16)
        if first is None:
            first = frame
            sample_first = frame
        if previous is not None:
            steps.append(float(np.abs(frame - previous).mean()))
        zone = frame[int(0.52 * HEIGHT) : int(0.92 * HEIGHT), : int(0.50 * WIDTH)].astype(np.float32)
        zones.append(float((zone @ weights).mean()))
        if count in (0, 60):
            early.append(frame)
        previous = frame
        count += 1
    steps_array = np.array(steps) if steps else np.array([0.0])
    # "Alive" measured the way the film index is: how much of the frame changes
    # by more than 3 levels across 2.5 seconds at 24 fps.
    moved = (
        float((np.abs(early[1] - early[0]).max(axis=2) > 3).mean() * 100)
        if len(early) == 2
        else 0.0
    )
    return {
        "frames": count,
        "step": float(np.median(steps_array)),
        "seam": float(np.abs(previous - first).mean()) if previous is not None else 0.0,
        "moved": moved,
        "zone_low": min(zones) if zones else 0.0,
        "zone_high": max(zones) if zones else 0.0,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--in", dest="source", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--seconds", type=float, default=4.0,
                        help="seconds to take from the clip before it turns back (default 4)")
    parser.add_argument("--fps", type=float, default=None)
    parser.add_argument("--grade", choices=("none", "warm"), default="warm")
    parser.add_argument("--focus", choices=("top", "center", "bottom"), default="center",
                        help="which part of a taller clip to keep (default center)")
    parser.add_argument("--crf", type=int, default=26, help="full cut (22 looks better, costs ~1 MB)")
    parser.add_argument("--lite-crf", type=int, default=30)
    args = parser.parse_args()

    source_fps, _ = probe(args.source)
    fps = args.fps or (30.0 if source_fps >= 28 else 24.0)
    frames, _ = decode(args.source, source_fps, args.seconds, args.focus)
    if len(frames) < 8:
        raise SystemExit(f"only {len(frames)} frames came out of {args.source}")
    print(f"source: {len(frames)} frames at {source_fps:g} fps → {len(frames) / source_fps:.2f} s")

    frames = grade(frames, GRADE_WARM if args.grade == "warm" else None)
    loop = palindrome(frames)
    print(f"loop:   {len(loop)} frames at {fps:g} fps → {len(loop) / fps:.2f} s (palindrome)")

    os.makedirs(OUT, exist_ok=True)
    full_path = f"{OUT}/{args.name}-full.mp4"
    lite_path = f"{OUT}/{args.name}-lite.mp4"
    poster_path = f"{OUT}/{args.name}-full.jpg"

    # 24 fps light cut: drop every other frame when the source is 30, or resample.
    stride = max(1, round(fps / 24))
    lite = loop[::stride]

    encode(loop, full_path, fps, args.crf)
    encode(lite, lite_path, fps / stride, args.lite_crf)
    Image.fromarray(loop[0]).save(poster_path, quality=84, optimize=True, progressive=True)

    budgets = {full_path: 1536, lite_path: 512, poster_path: 250}
    for path in (full_path, lite_path, poster_path):
        kb = os.path.getsize(path) / 1024
        print(f"{path} — {kb:.1f} KB")
        if kb > budgets[path]:
            print(f"  ! over the cover budget ({budgets[path]} KB): raise the CRF or shorten the clip")

    for path in (full_path, lite_path):
        result = measure(path)
        print(
            f"{os.path.basename(path)}: {result['frames']} frames · step {result['step']:.2f} · "
            f"seam {result['seam']:.2f} · moves over {result['moved']:.1f}% · "
            f"copy zone {result['zone_low']:.1f}…{result['zone_high']:.1f}"
        )
        if result["seam"] > max(result["step"] * 3, 1.5):
            print("  ! seam is far above a step: the loop will show a jump")


if __name__ == "__main__":
    main()
