# PULSE `5271f06` · independent live-revocation recheck

The reported emblem buffering case is fixed in the controlled Chromium scenario. Exact PULSE `5271f06a1988b65bc8ff9aa4030064592e19d9eb` supplies `0003-site-header-detach-on-revocation.patch` (SHA256 `5a16ca16dd9266bb22dbd60fdeb403197f20600c145b1111c791dc2465f3023f`), clean-applied after 0001+0002 to exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` scratch. [Patch, production build/test logs and browser traces](../baseline/pulse-5271-revocation/); [independent probe](../harness/probes/pulse-5271-revocation-independent.mjs). The series is a portable patch, not an integrated #160 change.

Node 24.23.0, Chromium 158.0.8127.0/Playwright 1.64.1/Linux, separate production builds `H9WWrrKFD25i2g_RoK_sE` (0001+0002) and `OurEdK5VPo74KBYbEEycf` (0001+0002+0003). With API emulation, 12,000 B/s CDP throttle and real pointer hover, toggle Save-Data while the pre-existing emblem request is in flight, 3 fresh contexts per build:

| | 0001+0002 | +0003 |
|---|---|---|
| 700ms after toggle | paused, `src` remains | paused, `src` absent, idle SVG visible |
| post-toggle CDP data on same request | 45,221 bytes, completed 3/3 | 0 bytes, `net::ERR_ABORTED` 3/3 |
| restore `saveData=false`, leave and re-hover | source reattached, playing/readyState 4 3/3 | source reattached, playing/readyState 4 3/3 |

Original independent 0001/0002 probe repeated against 0003: detached and zero post-toggle data 3/3. Separately, a deliberately delayed first `play()` rejection (injected Promise; this prevents that first browser network fetch, so it is **not** a traffic test) is released after revocation: no uncaught page error, revised idle SVG visible with no source, and later re-hover after permission restoration actually plays in 3/3. This exercises one late failure/order, not all pending-play, unmount or browser races. No screenshot/perceptual evaluation is claimed. For compiled regression, 0003 **267/267**; style 104/104. The script's re-hover play-state assertions were added after the run and independently checked against the saved JSON with `jq`.

Synthetic CDP bytes are not carrier billing; no physical device, Safari, full browser-audit, CI or release acceptance. Main has advanced since the original #160 base; apply and retest on the actual reconciled integration head. Does not depend on, block, or resolve the native and WebKit gates.
