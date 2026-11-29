# Running a browser inside the Arena sandbox

The sandbox has no system Chromium and no NSS/GLib stack that a stock browser
expects. The Playwright CDN is outside the allowed egress, so `playwright install`
can only fail — do not retry it. What works is the Chromium build shipped inside
the npm package `@sparticuz/chromium`, paired with Playwright, with its bundled
AlmaLinux 9 shared libraries unpacked next to it.

Verified combination: Node 22.22.3 on Debian 12 / x86_64,
`@sparticuz/chromium@153.0.0` (Chromium 153.0.8010.0), `playwright@1.64.1`.

## 1. Install, outside the repository

```bash
npm install --prefix /tmp/arena-browser --no-audit --no-fund \
  @sparticuz/chromium@153.0.0 playwright@1.64.1
```

Keep this away from the project: it must never appear in `package.json`, and the
repository must not gain a browser dependency.

## 2. Unpack the shared libraries

The package ships `bin/al2023.tar.br` — the AlmaLinux libraries the bundled
binary was linked against. Debian's own library set does not satisfy it.

```bash
cd /tmp/arena-browser
python3 - <<'PY'
import brotli, tarfile, io, os
data = brotli.decompress(open("node_modules/@sparticuz/chromium/bin/al2023.tar.br", "rb").read())
os.makedirs("/tmp/arena-browser/libs", exist_ok=True)
with tarfile.open(fileobj=io.BytesIO(data)) as archive:
    archive.extractall("/tmp/arena-browser/libs")
PY
```

The archive unpacks to `libs/lib`, so the loader path is
`/tmp/arena-browser/libs/lib`. No NSS patching and no `LD_PRELOAD` are needed.

## 3. Smoke test

```bash
cd /tmp/arena-browser
cat > smoke.mjs <<'JS'
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright";

const executablePath = await chromium.executablePath(); // unpacks to /tmp/chromium
const browser = await playwright.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setContent("<h1>ok</h1>");
console.log(await page.evaluate(() => document.body.innerText));
await browser.close();
JS

LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node smoke.mjs
```

If the run needs an existing `LD_LIBRARY_PATH`, append to it instead of
replacing it: `LD_LIBRARY_PATH="/tmp/arena-browser/libs/lib:${LD_LIBRARY_PATH}"`.

## 4. Launch rules

- Pass **only** `--no-sandbox` and `--disable-dev-shm-usage` as arguments.
  `chromium.args` from the package additionally contains `--disable-web-security`
  and a long Tailwind of unrelated switches; copying it wholesale would silently
  disable the same-origin policy and make visual audits meaningless.
- `executablePath()` returns `/tmp/chromium` and unpacks on first call.
- Set `deviceScaleFactor: 2` for retina-crisp screenshots of 1px hairlines.

## 5. Limitations to state in results

- `/tmp` is not persisted. Re-run steps 1–2 at the start of a session that needs
  a browser, and check with the smoke test before trusting a screenshot.
- This is Chromium only. It does not stand in for WebKit or Firefox, nor for a
  physical device.
- External hosts may be unreachable from the sandbox. Substitutions must be
  made deliberately and reported as substitutions in the result.

## 6. Preview-specific notes for this repository

- The preview needs an explicit opt-in, not a guess about the environment:
  start the dev server with `DMR_EMBEDDED_PREVIEW=true`. Only then does
  `next.config.ts` relax `frame-ancestors`, drop `X-Frame-Options`, allow
  `ws:`/`wss:` for HMR, add `'unsafe-eval'` for React's development build and
  accept `*.e2b.app` in `allowedDevOrigins`. Without the flag the policy stays
  closed, and production ignores the flag entirely — so an accident in a deploy
  environment cannot open the app to framing.
- Run it as `DMR_EMBEDDED_PREVIEW=true npx next dev -H 0.0.0.0 -p 3000`. Binding
  to `127.0.0.1` leaves the proxy with nothing to reach.
- Bind the server to `0.0.0.0`, not `127.0.0.1`, or the proxy cannot reach it.
