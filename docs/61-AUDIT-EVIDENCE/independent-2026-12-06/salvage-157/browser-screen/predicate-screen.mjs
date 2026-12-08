// Executes exact audit fragments, not a browser or an actual candidate DOM.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
const refs = { candidate: "34daf42a174e0e5bccaf9e90be41262a026207b6", source: "577108c2418ad8088df4cb356b8bd130f9d48e6c" };
const read = (ref, path) => execFileSync("git", ["show", `${ref}:scripts/${path}`], { encoding: "utf8" });
function between(text, start, end) {
  const a = text.indexOf(start); assert.ok(a >= 0, start);
  const b = text.indexOf(end, a + start.length); assert.ok(b > a, end);
  return text.slice(a + start.length, b);
}
const results = {};
for (const [name, ref] of Object.entries(refs)) {
  const a11y = read(ref, "accessibility-audit.mjs");
  const contrast = between(a11y.slice(a11y.indexOf('report.results.push({ browser: name')), 'if (process.env.A11Y_RENDERED_CONTRAST === "true") {', '// The full film page');
  const contrastRows = [];
  for (const route of ["/", "/films/the-truman-show?spoilers=ENDING", "/films/the-truman-show/article?spoilers=full", "/films/the-truman-show/making"]) {
    for (const state of ["page", "appendix-open"]) for (const present of [false, true]) {
      const outcome = await vm.runInNewContext(`(async () => { ${contrast}\n return comparisonOnly ? 'comparison-only' : 'normal-targets'; })()`, {
        route, state, scope: "document", page: { url: () => route, $: async () => present ? {} : null },
      }, { timeout: 1000 });
      contrastRows.push({ route, state, comparisonPresent: present, outcome: outcome ?? "skipped-after-axe" });
    }
  }
  const browser = read(ref, "browser-audit.mjs");
  const layout = between(browser, 'const layout = JSON.parse(await evaluate(`JSON.stringify((() => {', '})())`));');
  const mediaRows = [];
  for (const media of [false, true]) for (const title of [false, true]) for (const status of [false, true]) {
    const node = cls => ({ className: cls, textContent: cls, getBoundingClientRect: () => ({ left: 100, right: 120, top: 0, bottom: 20 }) });
    const row = { querySelector: selector => ({ '.filmMediaFrameIndex': media ? { getBoundingClientRect: () => ({ left: 0, right: 50, top: 0, bottom: 20 }) } : null,
      '.filmRowTitle': title ? node('title') : null, '.filmRowMeta': status ? node('status') : null })[selector] };
    const result = vm.runInNewContext(`(() => { ${layout} })()`, { document: { querySelectorAll: () => [row] } }, { timeout: 1000 });
    mediaRows.push({ media, title, status, passes: result.rows > 0 && result.failures.length === 0 });
  }
  const mobile = read(ref, "mobile-path-audit.mjs");
  const columns = between(mobile, 'article columns by keyboard`, async () => {', '\n    });');
  let assertions = 0;
  const checks = { equal: (...args) => { assertions++; assert.equal(...args); }, ok: (...args) => { assertions++; assert.ok(...args); } };
  const locator = selector => ({ all: async () => [], count: async () => selector === '#truman-article-corrections' || selector.startsWith('.articleCorrections a') ? 1 : 0,
    locator, focus: async () => {}, getAttribute: async () => "" });
  let zeroTables;
  try {
    await vm.runInNewContext(`(async () => { ${columns} })()`, { assert: checks, base: 'https://fixture.invalid',
      page: { goto: async () => {}, locator, keyboard: { press: async () => {} } }, openReaderCraftWindows: async () => {} }, { timeout: 1000 });
    zeroTables = { passes: true, assertions };
  } catch (error) {
    assert.equal(error.code, 'ERR_ASSERTION');
    assert.match(error.message, /measurement and correction tables must both exist/);
    zeroTables = { passes: false, assertions, rejection: 'measurement and correction tables must both exist' };
  }
  results[name] = { ref, contrastRows, mediaRows, zeroTables };
}
assert.equal(results.candidate.contrastRows.filter(r => r.outcome === 'skipped-after-axe').length, 0);
assert.equal(results.source.contrastRows.filter(r => r.outcome === 'skipped-after-axe').length, 9);
assert.equal(results.candidate.mediaRows.filter(r => r.passes).length, 2);
assert.equal(results.source.mediaRows.filter(r => r.passes).length, 7);
assert.equal(results.candidate.zeroTables.passes, false);
assert.equal(results.source.zeroTables.passes, true);
console.log(JSON.stringify({ results, limits: 'Exact-fragment execution with explicit synthetic page/DOM fixtures. No browser, rendered contrast, input activation, product regression or independent acceptance claim.' }, null, 2));
