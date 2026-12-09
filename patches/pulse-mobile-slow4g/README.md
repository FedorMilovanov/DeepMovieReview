# PULSE — Truman reader on a phone profile (Slow 4G, CPU ×4), main `8abd563`

Profile: Chromium 158 headless, 390×844 @3x, CDP `Network.emulateNetworkConditions` latency 150 ms /
1.6 Mbps down / 750 kbps up, `Emulation.setCPUThrottlingRate` 4. Cold context per run, median of 3.
Probe: `scripts/pulse-slow4g-probe.mjs` (copy into a worktree `scripts/`, server on :3411).

| route | build | FCP | DOMContentLoaded | `load` | last JS byte | network idle | JS transfer |
|---|---|---|---|---|---|---|---|
| `/films/the-truman-show` (default) | main | 1.05 s | 1.29 s | **5.80 s** | 6.45 s | **6.95 s** | 671 KB |
| same | + `pulse-verdict-optics-lazy` | 1.00 s | 1.16 s | **3.46 s** | 3.97 s | **4.47 s** | 220 KB |
| `?spoilers=full` | main | 1.33 s | 5.89 s | 7.14 s | 7.09 s | 7.62 s | 667 KB |
| same | + patch | 1.09 s | 5.07 s | 5.08 s | 4.03 s | 5.37 s | 217 KB |
| `/` | main = patched | 1.25 s | 1.25 s | 3.67 s | 3.50 s | **14.0 s** | 201 KB |

Document sizes (same server): default film HTML 241 KB / 42 KB gz; **`full` HTML 2 330 KB / 293 KB gz**; `/` 39 KB / 9 KB gz.

Observations (not decisions):
1. First paint of the Truman page is fine on this profile (~1 s). What the patch removes is the 2.3 s tail of the
   WebGL chunk after paint (`load` 5.8 → 3.5 s), i.e. the window where the phone is still busy downloading/parsing
   while the reader starts reading.
2. On `full` the long pole is the **HTML itself** (2.3 MB raw, 293 KB gz → DOMContentLoaded ≈ 5 s). That is the
   full-text mode the pilot redesign will replace anyway; worth keeping in mind for the new reader: the whole article
   as one document is a ~5 s DCL on Slow 4G regardless of JS.
3. `/` network-idle 14 s comes from `/covers/kling-hypnotic-motion.mp4` — **1 717 KB, 1280×720**, fetched on a
   390 px phone (`scripts/pulse-home-resources-probe.mjs`). It is deliberate ambient media (Save-Data, 2g,
   reduced-motion and Lite already stop it; `3g`/slow-4g do not). It does not block paint (FCP 1.25 s). Reported as a
   fact for the owner; an artistic choice, not changed by PULSE.
