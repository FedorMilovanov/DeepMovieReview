#!/usr/bin/env python3
"""Print the scroll-relevant events of a Chromium trace in time order.

usage: trace-scroll-extract.py <trace.json> [--from-ms N] [--all-cc]

Works on the raw file written from Playwright's browser.stopTracing() (JSON,
either a list of events or {"traceEvents": [...]}). Times are milliseconds from
the first traced event. `X` is a begin event, `I` an instant event.
ScrollableArea::SetScrollOffset is Blink's main thread; ScrollTree::*,
CollectScrollDeltas and NotifyDidScroll are the compositor.
"""
import json
import sys

path = sys.argv[1]
from_ms = float(sys.argv[sys.argv.index("--from-ms") + 1]) if "--from-ms" in sys.argv else 0.0
all_cc = "--all-cc" in sys.argv

raw = json.load(open(path, "rb"))
events = raw["traceEvents"] if isinstance(raw, dict) else raw
events = [e for e in events if isinstance(e, dict) and isinstance(e.get("ts"), (int, float)) and e["ts"] > 1_000_000_000]
events.sort(key=lambda e: e["ts"])
origin = events[0]["ts"]


def rel(ts):
    return (ts - origin) / 1000.0


print(f"events {len(events)}; origin ts {origin}; span {rel(events[-1]['ts']):.1f} ms")
names = {}
for e in events:
    names[e.get("name")] = names.get(e.get("name"), 0) + 1
for name in ("ScrollableArea::SetScrollOffset", "ScrollTree::OnScrollOffsetAnimated", "CollectScrollDeltas",
             "NotifyDidScroll", "ScrollAnchor::FindAnchor", "Page.captureScreenshot", "EventDispatch"):
    print(f"  {names.get(name, 0):6d} {name}")

watch = {"ScrollableArea::SetScrollOffset", "ScrollTree::SetScrollOffset", "ScrollTree::OnScrollOffsetAnimated",
         "CollectScrollDeltas", "NotifyDidScroll", "PaintLayerScrollableArea::UpdateScrollOffset"}
last_cc = None
for e in events:
    t = rel(e["ts"])
    if t < from_ms:
        continue
    name = e.get("name")
    args = e.get("args", {})
    if name in watch:
        if name == "ScrollTree::SetScrollOffset":
            y = args.get("y")
            if not all_cc and (e.get("ph") != "I" and y == last_cc):
                continue
            last_cc = y
        if name == "ScrollableArea::SetScrollOffset" and args.get("offset") == "[0 0]":
            continue
        print(f"{t:10.2f} {e.get('ph')} {name[:44]:44} {json.dumps(args)[:70]}")
    elif name == "EventDispatch" and args.get("data", {}).get("type") in ("keydown", "keyup", "resize", "scroll", "scrollend", "toggle"):
        data = args["data"]
        print(f"{t:10.2f} {e.get('ph')} event {data['type']:38} {json.dumps({k: v for k, v in data.items() if k != 'type'})[:60]}")
    elif name in ("Page.captureScreenshot", "Screenshot"):
        print(f"{t:10.2f} {e.get('ph')} {name}")
    elif name == "FunctionCall" and str(args.get("data", {}).get("functionName", "")) in ("focus", "scrollIntoView", "scrollTo", "scrollIntoViewIfNeeded"):
        print(f"{t:10.2f} {e.get('ph')} call {args['data']['functionName']}")
