# PULSE — LOGOS W03 text (`ac593be`, one data file +68 −15) applied on main `8abd563`: where the new entry lands

Build: main `8abd563` + `git diff ac593be~1 ac593be -- src` (applies cleanly). Server :3411, Chromium 158 headless.

## Phone profile (Slow 4G, CPU ×4), median of 3 — unchanged by the text
| route | FCP | DCL | load | network idle | JS |
|---|---|---|---|---|---|
| default | 0.96 s | 1.13 s | 5.56 s | 6.74 s | 671 KB |
| full | 1.03 s | 5.55 s | 6.80 s | 7.30 s | 667 KB |
HTML default 241 → 270 KB raw (42 → 46 KB gz); full 2 330 → 2 359 KB. New headings present in SSR HTML
(«Утро, которое повторяется» ×5, «Фраза, которую не говорят соседям» ×2). Three.js chunk still shipped (patch not applied here).

## Where the reader meets the new first sentence (`pulse-chapter-offset-probe.mjs`)
| | 390×844 | 1440×900 |
|---|---|---|
| `figure.filmEntryPlate` (question «Что дороже…») | 92 px, h 325 | 106 px, h 592 |
| `header.sectionShell` (breadcrumbs, H1, standfirst, byline, reading note, header links) | 417 px, h 883 | 698 px, h 901 |
| H2 «Утро, которое повторяется» | **1 472 px = 1.7 screens** | **1 841 px = 2.0 screens** |
| first sentence «„Шоу Трумана“ начинается не с загадки, а с человека…» | **1 569 px** | **1 930 px** |
| first viewport contains | header, outline trigger, menu, entry plate, breadcrumbs, H1, standfirst | header, nav, entry plate, breadcrumbs, H1 (at 895 px) |

Shell is main's; W03 changed only the text, so the offsets are identical before/after the text change. The next spoiler
threshold («Продолжить чтение?») is at 6 672 / 6 435 px; evidence-map block starts at ~14.8 k / 13.8 k px.

## Re-measured on pilot tip `3e9f685` (LOGOS W05, entry plate removed from the article) — same probes
| | 390×844 | 1440×900 |
|---|---|---|
| H2 «Утро, которое повторяется» | **998 px** (was 1 472) | **1 209 px** (was 1 841) |
| first sentence «„Шоу Трумана“ начинается не с загадки…» | **1 095 px = 1.3 screens** (was 1 569) | **1 298 px = 1.4 screens** (was 1 930) |
| first viewport @390 | header, «Разделы 01», «МЕНЮ», breadcrumbs, H1 (171 px), standfirst (320 px), door notice (662 px) | |
Remaining distance above the first sentence is H1 + standfirst + byline + door notice. Phone profile (Slow 4G, CPU ×4):
FCP 0.81 s, load 4.9 s, network idle 6.1 s, JS 679 KB (three.js still shipped — pilot branch predates the lazy patch);
HTML 266 KB / 45 KB gz. Note: pilot tip is behind main (PARALLAX `7552339072`), measured as-is.
