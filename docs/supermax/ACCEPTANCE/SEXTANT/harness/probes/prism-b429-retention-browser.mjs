// Controlled PNG injection into the real renderedContrast screenshot boundary.
// Synthetic HTML/frames in Chromium, not WebKit, CI or product evidence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.env.REPO_ROOT), out = resolve(process.env.OUTPUT_DIR);
const chromiumPackage = resolve(process.env.SPARTICUZ_ROOT);
const chromium = (await import(pathToFileURL(join(chromiumPackage, 'build/index.js')))).default;
const { chromium: playwright } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')));
const { PNG } = createRequire(join(root, 'package.json'))('pngjs');
const { renderedContrast } = await import(pathToFileURL(join(root, 'scripts/lib/rendered-contrast.mjs')));
mkdirSync(out, { recursive: true });
const browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const results = [];
try {
  for (const mode of ['unmodified', 'opaque-leak', 'defective-leak', 'two-box-defect-and-leak', 'recovery-unavailable', 'mixed-recovery-unavailable']) {
    const dir = join(out, mode); mkdirSync(dir, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 240 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const two = ['two-box-defect-and-leak', 'mixed-recovery-unavailable'].includes(mode);
    await page.setContent(`<html><body style="margin:0;background:black;color:white;font:20px/30px sans-serif"><p id="a" style="margin:0">White text first line</p>${two ? '<p id="b" style="margin:0">White text second line</p>' : ''}</body></html>`);
    const range = await page.locator('#a').evaluate(el => { const r = document.createRange(); r.selectNodeContents(el.firstChild); return r.getBoundingClientRect().toJSON(); });
    const injectedPoint = { x: Math.floor(range.x + range.width / 2), y: Math.floor(range.y + range.height / 2) };
    const nativeScreenshot = page.screenshot.bind(page), events = [];
    page.screenshot = async (...args) => {
      const n = events.length + 1;
      if (n === 3 && mode.endsWith('recovery-unavailable')) { events.push({ n, error: 'synthetic recovery screenshot failure' }); throw new Error('synthetic recovery screenshot failure'); }
      const real = await nativeScreenshot(...args);
      let bytes = real;
      if (n === 2 && mode !== 'unmodified') {
        const image = PNG.sync.read(real);
        for (let i = 0; i < image.width * image.height; i++) { image.data[i*4] = 255; image.data[i*4+1] = 255; image.data[i*4+2] = 255; image.data[i*4+3] = 255; }
        if (!['opaque-leak', 'recovery-unavailable'].includes(mode)) image.data[(injectedPoint.y * image.width + injectedPoint.x) * 4 + 3] = 254;
        bytes = PNG.sync.write(image);
      }
      const file = `driver-capture-${n}.png`; writeFileSync(join(dir, file), bytes);
      events.push({ n, file, sha256: createHash('sha256').update(bytes).digest('hex'), synthetic: n === 2 && mode !== 'unmodified', injectedAlpha: n === 2 && mode !== 'unmodified' && !['opaque-leak', 'recovery-unavailable'].includes(mode) ? 254 : null });
      return bytes;
    };
    let assessment = null, error = null;
    try { assessment = await renderedContrast(page, (two ? ['#a','#b'] : ['#a']).map(x => ({ target: [x] })), dir, 'trial', { restrictToTargetBounds: true, warmupFirstCapture: false }); }
    catch (e) { error = { name: e.name, message: e.message }; }
    const files = readdirSync(dir).filter(f => f.startsWith('trial-')).sort();
    let retainedBackground = null;
    if (files.includes('trial-0-background.png')) {
      const im = PNG.sync.read(readFileSync(join(dir, 'trial-0-background.png')));
      retainedBackground = { sha256: createHash('sha256').update(readFileSync(join(dir, 'trial-0-background.png'))).digest('hex'), alphaAtInjectedPoint: im.data[(injectedPoint.y*im.width + injectedPoint.x)*4+3], rgbAtInjectedPoint: [...im.data.subarray((injectedPoint.y*im.width + injectedPoint.x)*4,(injectedPoint.y*im.width + injectedPoint.x)*4+3)] };
    }
    results.push({ mode, browser: browser.version(), injectedPoint, range, events, error, files, retainedBackground, assessment: assessment && { pass: assessment.pass, ranges: assessment.ranges, missing: assessment.missing, maskEscalations: assessment.maskEscalations, captureTrace: assessment.captureTrace, anomalousFrames: assessment.anomalousFrames, frames: assessment.frames } });
    await context.close();
  }
} finally { await browser.close(); }
writeFileSync(join(out, 'results.json'), JSON.stringify({ root, node: process.version, results }, null, 2));
for (const r of results) console.log(JSON.stringify({ mode: r.mode, screenshots: r.events.length, pass: r.assessment?.pass, error: r.error?.message, escalations: r.assessment?.maskEscalations?.length, trace: r.assessment?.captureTrace, retainedBackground: r.retainedBackground, files: r.files }));
assert.equal(results.find(x => x.mode === 'unmodified').assessment?.pass, true);
assert.equal(results.find(x => x.mode === 'opaque-leak').assessment?.pass, true);
assert.ok(results.find(x => x.mode === 'opaque-leak').events.length >= 3);
const defective = results.find(x => x.mode === 'defective-leak');
const mixed = results.find(x => x.mode === 'two-box-defect-and-leak');
const failures = results.filter(x => x.mode.endsWith('recovery-unavailable'));
for (const failedRecovery of failures) {
  if (failedRecovery.mode === 'mixed-recovery-unavailable' && ['no', 'spectrum'].includes(process.env.EXPECT_PORT)) {
    assert.match(failedRecovery.error?.message ?? '', /Background PNG must be opaque/);
    assert.equal(failedRecovery.events.length, 2, 'baseline aborts on alpha before recapture');
  } else {
    assert.match(failedRecovery.error?.message ?? '', /synthetic recovery screenshot failure/);
    assert.equal(failedRecovery.events.length, 3);
  }
  if (process.env.EXPECT_PORT !== 'spectrum') assert.equal(failedRecovery.files.length, 0, 'no product PNG was written before failed recapture');
}
assert.match(defective.error?.message ?? '', /Background PNG must be opaque/);
assert.equal(defective.events.length, 2, 'one defective leaking sample did not cause a retry');
if (['yes', 'old'].includes(process.env.EXPECT_PORT)) {
  assert.equal(defective.retainedBackground?.alphaAtInjectedPoint, 254);
  assert.equal(defective.retainedBackground?.sha256, defective.events[1].sha256);
  assert.equal(mixed.events.length, 3);
  assert.equal(mixed.assessment?.pass, true);
  assert.deepEqual(mixed.assessment?.captureTrace.find(x => x.phase === 'background')?.alphaDefectiveBoxes, [0]);
  assert.equal(mixed.retainedBackground?.sha256, mixed.events[2].sha256);
  assert.notEqual(mixed.retainedBackground?.sha256, mixed.events[1].sha256);
  assert.equal(mixed.retainedBackground?.alphaAtInjectedPoint, 255);
  if (process.env.EXPECT_PORT === 'yes') {
  const retention = mixed.assessment.anomalousFrames;
  assert.equal(retention.length, 1);
  assert.deepEqual(retention[0].alphaDefectiveBoxes, [0]);
  assert.equal(retention[0].phase, 'before-hard-mask');
  assert.equal(retention[0].sha256, mixed.events[1].sha256);
  const retained = readFileSync(join(out, mixed.mode, retention[0].file));
  assert.equal(createHash('sha256').update(retained).digest('hex'), mixed.events[1].sha256);
  const decoded = PNG.sync.read(retained);
  assert.equal(decoded.data[(mixed.injectedPoint.y*decoded.width + mixed.injectedPoint.x)*4+3], 254);
  const leak = results.find(x => x.mode === 'opaque-leak');
  assert.equal(leak.assessment.anomalousFrames[0].sha256, leak.events[1].sha256);
  } else {
    assert.ok(!mixed.files.includes('trial-0-anomaly-before-hard-mask.png'));
  }
} else if (process.env.EXPECT_PORT === 'no') {
  assert.equal(defective.retainedBackground, null);
  assert.match(mixed.error?.message ?? '', /Background PNG must be opaque/);
  assert.equal(mixed.events.length, 2);
  assert.equal(mixed.retainedBackground, null);
} else if (process.env.EXPECT_PORT === 'spectrum') {
  assert.equal(defective.retainedBackground?.alphaAtInjectedPoint, 254);
  assert.match(mixed.error?.message ?? '', /Background PNG must be opaque/);
  assert.equal(mixed.events.length, 2);
  const failure = failures.find(x => x.mode === 'recovery-unavailable');
  assert.equal(failure.retainedBackground?.sha256, failure.events[1].sha256);
  assert.ok(failure.files.includes('trial-0-capture.json'));
} else throw new Error('Set EXPECT_PORT=yes, old, no or spectrum');
