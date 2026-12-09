# SEXTANT · exact #160 `028b84a` independent screen

Head `028b84a1e767afef3801af060cf0a6187a0fbeba`, only delta from 1cac: contrast-pixel alpha threshold 255→254, route budget 180→600 s and global budget 120→330 min. Clean isolated Git-identified archive; Node 24.23/npm 10.9.8, ffmpeg 8.0.1, ffprobe 4.0.2. Raw `../baseline/028b84a-exact/`. No canonical writes, deploy or final acceptance.

## Exact-head baseline

`npm test` **223/223 + 284/284**, lint, typecheck, preview ON production build PASS. Same artifact runtime ON/OFF: page witness 9/9 each (5 gate-evidence, 4 content-only); separate API ON 1/OFF 0 and no-store. Chromium 153 reduced-motion @390/1440 ×3: next enabled, click scroll 293/97px, previous returns; runtime OFF one card/next disabled. These do not certify AT, native, other engines or the whole contrast audit.

## Alpha 254 is ambiguous at a strict threshold

`../harness/probes/max-028-alpha-composite-independent.cjs` uses the **exact old/new** pixel helpers, real Chromium 153, and decoded PNGs. Synthetic page with `rgba(128,128,128,254/255)`: `screenshot({omitBackground:true})` yields `[128,128,128,254]`; the same layer rendered over black yields `[127,127,127,255]` in an ordinary screenshot. Foreground `[23,23,23,1]`: new helper accepts the first sample and reports **4.53933769**; for the actual black-composited sample it reports **4.47736298** (<4.5). Old helper rejects alpha254, new rejects alpha253; opaque 255 control on the original RGB gives 4.53933769. No rounded-up contrast was used.

This proves a 254 value can represent genuinely translucent pixels and, absent a known underlay, treating its RGB as opaque can cross a strict threshold. It is a **synthetic fixture with omitBackground**, not evidence that the normal full-page capture encountered genuine transparency, that current product fails contrast, or that WebKit's observed 254 was not a compositor error. Alpha alone does not distinguish those cases. A strict gate needs a justified known opaque backdrop/composition, a conservative bound or an explicit review result; accepting 254 as opaque without such evidence is not generally conservative. [Initial control](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536707867), [8-bit correction](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536746611), [real PNG fixture](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536757663).

## Route/global budget

Real exact 028 audit + stubbed Playwright/axe and real timers in `../harness/probes/nexus-8b-watchdog-independent.mjs`: working cleanup after route timeout reaches 10/10 with failing summary; a stalled failure screenshot or context close reaches 1/10 and writes summary only when global watchdog fires. CI default global now **330 min**, axe cap **20 min**, contrast **30 min**, no override; route 600 s × 30 = 300 min and × 10 = 100 min, before build/publish. The test's 30×600 s < 330 min holds but does not prove completion or evidence before CI caps. This is injected behavior plus arithmetic, not an observed 028 hosted hang. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536762400).

## PULSE 0002v2 separately screened

`0002v2` SHA-256 `d245785a029f6eba8f8854dd32a32ae226d6e17b82b070188d35203d9513e3ca` clean-applies on 028. `../harness/probes/pulse-0002v2-028-independent.cjs` executes the exact extracted checks on real DOM @390/1440: actual ON **6/6**, actual OFF **4/4**; empty API mutant fails three, wrong-title+slug mutant fails registry-title check, disabled arrow mutant fails arrow check. This closes my wrong-title counterexample against the prior assertion set. Slug-only mutant with unchanged title/poster passes all six, matching PULSE's stated scope; not an actual wrong response or claim about full browser audit. Donor patch is not canonical and scratch has been restored. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536807381).

At readback exact 028 hosted axe ×3, Windows AT, Chromium and Firefox contrast PASS; macOS AT, iOS, WebKit contrast and app-shell still running. Do not infer their outcomes or transplant results from earlier SHAs. Prior SEO mismatch and D1 residuals were not changed by this delta and remain separately scoped.
