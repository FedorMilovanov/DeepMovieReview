// Independent synthetic screenshot injection into actual renderedContrast.
// Runs Chromium on minimal HTML, not the product, WebKit, or an Actions job.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = resolve(process.env.REPO_ROOT), out = resolve(process.env.OUTPUT_DIR);
const newer = process.env.EXPECT_NEW === 'yes';
const chromium = (await import(pathToFileURL(join(resolve(process.env.SPARTICUZ_ROOT), 'build/index.js')))).default;
const { chromium: playwright } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')));
const { PNG } = createRequire(join(root, 'package.json'))('pngjs');
const { renderedContrast } = await import(pathToFileURL(join(root, 'scripts/lib/rendered-contrast.mjs')));
const cli = join(root, 'scripts/inspect-rendered-contrast-capture.mjs');
const hash = b => createHash('sha256').update(b).digest('hex');
mkdirSync(out, { recursive: true });
const browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const results = [];
try {
  for (const mode of ['clean', 'opaque-leak', 'alpha-first', 'mixed-alpha-leak', 'verification-alpha', 'verification-unavailable']) {
    const work = join(out, mode), artifact = join(work, 'artifact'), driver = join(work, 'driver');
    mkdirSync(artifact, { recursive: true }); mkdirSync(driver, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 240 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.setContent(`<html><body style="margin:0;background:black;color:white;font:20px/30px sans-serif"><p id="a" style="margin:0">White text first line</p>${mode === 'mixed-alpha-leak' ? '<p id="b" style="margin:0">White text second line</p>' : ''}</body></html>`);
    const rect = await page.locator('#a').evaluate(el => { const r = document.createRange(); r.selectNodeContents(el.firstChild); return r.getBoundingClientRect().toJSON(); });
    const point = { x: Math.floor(rect.x + rect.width / 2), y: Math.floor(rect.y + rect.height / 2) };
    const actual = page.screenshot.bind(page), captures = []; let count = 0;
    page.screenshot = async (...args) => {
      const n = ++count;
      if (n === 4 && mode === 'verification-unavailable') { captures.push({ n, thrown: 'synthetic screenshot failure' }); throw new Error('synthetic screenshot failure'); }
      let bytes = await actual(...args), kind = 'real';
      if (n === 2 && mode !== 'clean') {
        const image = PNG.sync.read(bytes), value = mode.startsWith('verification-') ? 210 : 255;
        for (let i = 0; i < image.width * image.height; i++) image.data.set([value, value, value, 255], i*4);
        if (mode === 'alpha-first' || mode === 'mixed-alpha-leak') image.data[(point.y*image.width + point.x)*4+3] = 254;
        bytes = PNG.sync.write(image); kind = 'synthetic-background';
      } else if (n === 3 && mode === 'verification-alpha') {
        const image = PNG.sync.read(bytes);
        image.data[(point.y*image.width + point.x)*4+3] = 254;
        bytes = PNG.sync.write(image); kind = 'synthetic-verification-alpha';
      }
      writeFileSync(join(driver, `${n}.png`), bytes); captures.push({ n, kind, sha256: hash(bytes) }); return bytes;
    };
    let assessment = null, error = null;
    try { assessment = await renderedContrast(page, [{ target: ['#a'] }, ...(mode === 'mixed-alpha-leak' ? [{ target: ['#b'] }] : [])], artifact, 'trial', { restrictToTargetBounds: true, warmupFirstCapture: false }); }
    catch (e) { error = { name: e.name, message: e.message }; }
    const files = readdirSync(artifact).sort();
    const manifests = files.filter(f => f.endsWith('-capture.json')).map(f => ({ file: f, value: JSON.parse(readFileSync(join(artifact, f), 'utf8')) }));
    const inspect = spawnSync(process.execPath, [cli, artifact], { encoding: 'utf8', timeout: 30000 });
    writeFileSync(join(work, 'inspection.stdout.json'), inspect.stdout); writeFileSync(join(work, 'inspection.stderr.txt'), inspect.stderr);
    let inspection = null; try { inspection = JSON.parse(inspect.stdout); } catch {}
    results.push({ mode, browser: browser.version(), point, captures, error, pass: assessment?.pass ?? null, files, manifests, inspectExit: inspect.status, inspection });
    await context.close();
  }
} finally { await browser.close(); }
writeFileSync(join(out, 'results.json'), JSON.stringify({ root, node: process.version, results }, null, 2));
for (const r of results) console.log(JSON.stringify({ mode: r.mode, screenshots: r.captures.length, error: r.error?.message, pass: r.pass, inspectExit: r.inspectExit, files: r.files, summaries: r.manifests.map(m => ({ file: m.file, phase: m.value.phase, status: m.value.status, unavailable: m.value.captureUnavailable, attempts: m.value.captureAttempts?.length, verification: m.value.verificationFrames?.length })) }));
const get = name => results.find(r => r.mode === name);
assert.equal(get('clean').pass, true); assert.equal(get('clean').inspectExit, 0);
assert.equal(get('opaque-leak').pass, true); assert.equal(get('opaque-leak').captures.length, 3); assert.equal(get('opaque-leak').inspectExit, 0);
for (const name of ['alpha-first', 'mixed-alpha-leak']) {
  assert.match(get(name).error?.message ?? '', /Background PNG must be opaque/);
  assert.equal(get(name).inspectExit, 1); assert.equal(get(name).captures.length, 2);
}
assert.match(get('verification-alpha').error?.message ?? '', /Background PNG must be opaque/);
assert.match(get('verification-unavailable').error?.message ?? '', /synthetic screenshot failure/);
if (newer) {
  const leak = get('opaque-leak'), primary = leak.manifests.find(m => m.file === 'trial-0-capture.json').value;
  assert.equal(primary.captureAttempts.length, 1);
  assert.equal(hash(readFileSync(join(out, 'opaque-leak/artifact', primary.captureAttempts[0].file))), leak.captures[1].sha256);
  for (const name of ['verification-alpha', 'verification-unavailable']) {
    const r = get(name); assert.equal(r.inspectExit, 1); assert.ok(r.manifests.some(m => m.value.status === 'background-validation-error'));
    assert.ok(r.files.includes('trial-0-0-verified.png'));
  }
  const alpha = get('verification-alpha'), unavailable = get('verification-unavailable');
  assert.ok(alpha.files.includes('trial-0-1-verified.png'));
  assert.equal(hash(readFileSync(join(out, 'verification-alpha/artifact/trial-0-0-verified.png'))), alpha.captures[2].sha256);
  assert.equal(hash(readFileSync(join(out, 'verification-alpha/artifact/trial-0-1-verified.png'))), alpha.captures[3].sha256);
  const alphaSidecar = alpha.manifests.find(m => m.value.status === 'background-validation-error').value;
  assert.equal(hash(readFileSync(join(out, 'verification-alpha/artifact', alphaSidecar.background.file))), alpha.captures[2].sha256);
  const unavailableSidecar = unavailable.manifests.find(m => m.value.status === 'background-validation-error').value;
  assert.equal(unavailableSidecar.captureUnavailable, true);
  assert.equal(hash(readFileSync(join(out, 'verification-unavailable/artifact', unavailableSidecar.background.file))), unavailable.captures[2].sha256, 'fallback is the previous available verification, not the missing fourth screenshot');
} else {
  assert.equal(get('opaque-leak').manifests[0].value.captureAttempts, undefined);
  for (const name of ['verification-alpha', 'verification-unavailable']) assert.equal(get(name).inspectExit, 0);
}
