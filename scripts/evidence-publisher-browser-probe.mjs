// Bounded witness: one real mobile screenshot, synthetic scan summary, and the
// existing publisher's offline plan mode. This is not an accessibility audit.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const [checkout, base, baselinePublisher] = process.argv.slice(2);
if (!checkout || !base || !baselinePublisher || !process.env.CHROME_BIN) {
  throw new Error("Usage: CHROME_BIN=... node scripts/evidence-publisher-browser-probe.mjs CHECKOUT http://127.0.0.1:PORT BASELINE_PUBLISHER");
}
const url = new URL(base);
if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.pathname !== "/" || url.search || url.hash) throw new Error("Only an owned loopback root is allowed");
const root = resolve(checkout);
const { chromium } = createRequire(join(root, "package.json"))("playwright-core");
const dir = mkdtempSync(join(tmpdir(), "dmr-receipt-png-"));
const route = "/films/the-truman-show?spoilers=full";
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, locale: "ru-RU" });
  const response = await page.goto(new URL(route, url).href, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (!response || response.status() !== 200) throw new Error("Expected a 200 article response");
  const image = await page.screenshot({ path: join(dir, "chromium-390-3.png") });
  writeFileSync(join(dir, "chromium-390-3-page.json"), JSON.stringify({ violations: [], incomplete: [] }));
  writeFileSync(join(dir, "summary.json"), JSON.stringify({ revision: "a".repeat(40), failures: [], results: [{ browser: "chromium", width: 390, route, state: "page", file: "chromium-390-3-page.json" }] }));
  const results = [];
  for (const [name, script] of [["baseline", resolve(baselinePublisher)], ["candidate", join(root, "scripts/publish-a11y-evidence.mjs")]]) {
    const result = JSON.parse(execFileSync(process.execPath, [script, dir, "contrast-chromium"], { cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "false" } }));
    const payload = JSON.parse(gunzipSync(Buffer.from(result.chunks.join(""), "base64")));
    const screenshot = payload.screenshots[0];
    results.push({ name, screenshots: payload.screenshots.length, pngSha256: screenshot ? sha(Buffer.from(screenshot.data, "base64")) : null, metadataSha256: screenshot?.sha256 ?? null, compressedBytes: result.manifest.bytes });
  }
  console.log(JSON.stringify({ browser: browser.version(), url: page.url(), status: response.status(), pngBytes: image.length, originalSha256: sha(image), results }, null, 2));
} finally {
  await browser?.close();
  rmSync(dir, { recursive: true, force: true });
}
