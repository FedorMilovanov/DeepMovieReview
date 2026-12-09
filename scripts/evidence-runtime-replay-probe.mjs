// Diagnostic counterexample, not a certification gate. Requires an owned local
// Next server, Playwright from the corresponding checkout and a Chromium binary.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [checkout, base] = process.argv.slice(2);
if (!checkout || !base || !process.env.CHROME_BIN) throw new Error('Usage: CHROME_BIN=... node scripts/evidence-runtime-replay-probe.mjs CHECKOUT http://127.0.0.1:PORT');
const url = new URL(base);
if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.pathname !== '/' || url.search || url.hash) throw new Error('Only an owned loopback root is allowed');
const require = createRequire(resolve(checkout, 'package.json'));
const { chromium } = require('playwright-core');
const id = readFileSync(resolve(checkout, '.next/BUILD_ID'), 'utf8').trim();
const initial = await fetch(url);
if (!initial.ok) throw new Error(`Initial request failed: ${initial.status}`);
const html = await initial.text();
if (!html.includes(id)) throw new Error('Next build ID is not present in initial HTML');
const fake = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html); });
const sha = b => createHash('sha256').update(b).digest('hex');
let browser;
try {
  await new Promise((ok, fail) => { fake.once('error', fail); fake.listen(0, '127.0.0.1', ok); });
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  for (const [name, target] of [['next', url.href], ['replay', `http://127.0.0.1:${fake.address().port}/`]]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (!response) throw new Error('Navigation had no main document response');
      const body = await response.body(), screenshot = await page.screenshot();
      console.log(JSON.stringify({ name, url: target, buildId: id, status: response.status(), htmlContainsBuildId: body.includes(Buffer.from(id)), htmlSha256: sha(body), browser: browser.version(), title: await page.title(), visibleMain: await page.locator('main').isVisible(), screenshotSha256: sha(screenshot) }));
    } finally { await page.close(); }
  }
} finally {
  await browser?.close();
  if (fake.listening) await new Promise(resolveClose => fake.close(resolveClose));
}
