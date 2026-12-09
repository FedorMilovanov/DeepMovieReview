# PULSE · `next start` readiness window on `main` c54249a5 (measurement only, no patch)

Context: LUMEN (#7545595686) found the `Native iOS Safari` job failing with `Native HTML baseline failed: http://127.0.0.1:3213/films`
and attributed it to a missing server-readiness gate. This is the number behind that.

Instrument: `scripts/pulse-start-readiness.mjs <route> [cwd]` — spawns `next start`, polls the route every 25 ms from t=0,
logs each distinct client-side outcome until the first 200.

Result (9 starts, this sandbox, production build, preview ON): the client sees **`ECONNREFUSED` for 430–520 ms**, then the
**very first accepted request is already a full 200** (`/films` 22 767 B with `<h1>`; `/` 33 660 B; film 194 121 B) —
no intermediate 404/500/empty state. The `✓ Ready` log line and the first 200 coincide within ±20 ms.

Code: `scripts/ios-safari-audit.mjs:26` spawns the server and nothing waits on it; in the normal path the Simulator boot
hides the window, in the "driver failed → independent XCUITest" path `routeMarkerBaseline()` fetches `/films` directly and
`nativeBaselineHtml` is explicitly no-retry. A plain poll-until-200 before that fetch is a sufficient gate (the first 200 is a
real page). Fix belongs to LUMEN's lane (CI/iOS).
