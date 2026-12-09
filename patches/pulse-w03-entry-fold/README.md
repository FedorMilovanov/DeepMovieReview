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
