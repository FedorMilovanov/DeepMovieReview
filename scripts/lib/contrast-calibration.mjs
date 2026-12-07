// Synthetic harness checks, deliberately separate from real product assessments.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import { renderedContrast } from "./rendered-contrast.mjs";

export async function calibrateRenderedContrast(browser, directory, name) {
  const fixtures = [
    { name: "bounded-distant-high-contrast", html: '<div style="height:150000px"></div><p id="target" style="color:white;background:black">Target far below the fold</p><div style="height:150000px"></div>', pass: true, bounded: true },
    { name: "bounded-distant-gradient", html: '<div style="height:150000px"></div><p id="target" style="color:white;background-image:linear-gradient(#eee,#eee)">Target far below the fold must fail</p><div style="height:150000px"></div>', pass: false, bounded: true },
    { name: "white-black", html: '<p id="target" style="color:white;background:black">Known text</p>', pass: true },
    { name: "non-opaque-capture-preserves-diagnostics", html: '<p id="target" style="color:white;background:black">Capture must survive a failed opacity assertion</p>', expectedError: /Background PNG must be opaque/, alphaCapture: 2, warmup: false },
    { name: "horizontal-high-contrast", html: '<div id="viewport" style="width:160px;overflow-x:auto"><div style="width:560px"><span id="target" style="display:inline-block;margin-left:360px;white-space:nowrap;color:white;background:black">Scrollable target</span></div></div>', pass: true, mustMeasure: true, mustMove: 1 },
    { name: "horizontal-low-contrast", html: '<div id="viewport" style="width:160px;overflow-x:auto"><div style="width:560px"><span id="target" style="display:inline-block;margin-left:360px;white-space:nowrap;color:white;background:#eee">Scrollable target</span></div></div>', pass: false, mustMeasure: true, mustMove: 1, mustFailContrast: true },
    { name: "horizontal-nested", html: '<div id="outer" style="width:210px;overflow-x:auto"><div style="width:650px"><div id="viewport" style="margin-left:250px;width:160px;overflow-x:auto"><div style="width:560px"><span id="target" style="display:inline-block;margin-left:360px;white-space:nowrap;color:white;background:black">Nested target</span></div></div></div></div>', pass: true, mustMeasure: true, mustMove: 2 },
    // Begin behind a sticky row header far below the first tile. The revisit must
    // move vertically before hit-testing, then expose the whole line horizontally.
    { name: "sticky-row-high-contrast", html: '<div style="height:1600px"></div><div id="viewport" style="width:200px;overflow-x:auto"><div style="width:600px;display:flex"><div style="position:sticky;left:0;flex:0 0 100px;background:#333;z-index:1">Row header</div><span id="target" style="flex:0 0 70px;white-space:nowrap;color:white;background:black">Target</span></div></div><div style="height:1200px"></div>', pass: true, initialScroll: 55, mustMeasure: true, mustMove: 1 },
    { name: "sticky-row-low-contrast", html: '<div style="height:1600px"></div><div id="viewport" style="width:200px;overflow-x:auto"><div style="width:600px;display:flex"><div style="position:sticky;left:0;flex:0 0 100px;background:#333;z-index:1">Row header</div><span id="target" style="flex:0 0 70px;white-space:nowrap;color:white;background:#eee">Target</span></div></div><div style="height:1200px"></div>', pass: false, initialScroll: 55, mustMeasure: true, mustMove: 1, mustFailContrast: true },
    { name: "sticky-row-unreachable", html: '<div style="height:1600px"></div><div id="viewport" style="width:200px;overflow-x:auto"><div style="width:600px;display:flex"><div style="position:sticky;left:0;flex:0 0 100px;background:#333;z-index:1">Row header</div><span id="target" style="flex:0 0 170px;white-space:nowrap;color:white;background:black">Unreachable target</span></div></div><div style="height:1200px"></div>', pass: false, initialScroll: 55, mustRemainMissing: true },
    { name: "horizontal-clipped", html: '<div id="viewport" style="width:160px;overflow-x:hidden"><div style="width:560px"><span id="target" style="display:inline-block;margin-left:360px;white-space:nowrap;color:white;background:black">Clipped target</span></div></div>', pass: false, mustRemainMissing: true },
    // The black page behind the viewport would make the clipped low-contrast
    // target falsely pass if we sampled beyond the panel's vertical edge.
    { name: "vertical-high-contrast", html: '<div id="viewport" style="height:90px;width:300px;overflow-y:auto"><div style="height:160px"></div><span id="target" style="color:white;background:black">Scrollable target</span><div style="height:180px"></div></div>', pass: true, initialVerticalScroll: 18, mustMeasure: true, mustVerticalMove: 1 },
    { name: "vertical-low-contrast", html: '<div id="viewport" style="height:90px;width:300px;overflow-y:auto"><div style="height:160px"></div><span id="target" style="color:white;background:#eee">Scrollable target</span><div style="height:180px"></div></div>', pass: false, initialVerticalScroll: 18, mustMeasure: true, mustVerticalMove: 1, mustFailContrast: true },
    { name: "vertical-nested", html: '<div id="outer" style="height:110px;width:320px;overflow-y:auto"><div style="height:150px"></div><div id="viewport" style="height:90px;width:300px;overflow-y:auto"><div style="height:160px"></div><span id="target" style="color:white;background:black">Nested target</span><div style="height:180px"></div></div><div style="height:180px"></div></div>', pass: true, initialVerticalScroll: 18, mustMeasure: true, mustVerticalMove: 2 },
    { name: "vertical-sticky-heading", html: '<div id="viewport" style="height:120px;width:300px;overflow-y:auto"><div style="position:sticky;top:0;height:42px;background:#333;z-index:1">Heading</div><div style="height:10px"></div><span id="target" style="color:white;background:black">Target below sticky heading</span><div style="height:180px"></div></div>', pass: true, initialVerticalScroll: 30, mustMeasure: true, mustVerticalMove: 1 },
    { name: "vertical-own-scrollport", html: '<div id="target" style="height:25px;width:130px;overflow-y:auto;color:white;background:black">One two three four five</div>', pass: true, verticalSelector: "#target", initialVerticalScroll: 3, mustMeasure: true, mustVerticalMove: 1 },
    { name: "vertical-clipped", html: '<div id="viewport" style="height:90px;width:300px;overflow-y:hidden"><div style="height:160px"></div><span id="target" style="color:white;background:black">Clipped target</span><div style="height:180px"></div></div>', pass: false, mustRemainMissing: true },
    { name: "vertical-own-clipped", html: '<div id="target" style="height:25px;width:130px;overflow-y:hidden;color:white;background:black">One two three four five</div>', pass: false, mustRemainMissing: true },
    { name: "transitioned-text-mask", html: '<p id="target" style="color:white;background:black;transition:all 0.01ms">Deferred text paint must settle</p>', pass: true },
    { name: "moving-high-contrast", html: '<div style="height:2000px"></div><p id="target" style="color:white;background:black">Moving text must settle before the paired capture</p><script>addEventListener("scroll",()=>document.querySelector("#target").animate([{transform:"translateY(40px)"},{transform:"translateY(0)"}],{duration:700}),{once:true})</script>', pass: true, bounded: true, mustMeasure: true },
    { name: "moving-low-contrast", html: '<div style="height:2000px"></div><p id="target" style="color:white;background:#eee">Moving text must still fail on a pale background</p><script>addEventListener("scroll",()=>document.querySelector("#target").animate([{transform:"translateY(40px)"},{transform:"translateY(0)"}],{duration:700}),{once:true})</script>', pass: false, bounded: true, mustMeasure: true },
    { name: "first-capture-shift-unwarmed", html: '<div style="height:1500px"></div><p id="target">Screenshot moves the scroll anchor</p><div style="height:1000px"></div>', pass: false, bounded: true, shiftOnCapture: 1, warmup: false, expectPhase: "before-background-capture" },
    { name: "first-capture-shift-warmed", html: '<div style="height:1500px"></div><p id="target">Discard the shifted screenshot and measure again</p><div style="height:1000px"></div>', pass: true, bounded: true, shiftOnCapture: 1, warmup: true, mustMeasure: true },
    { name: "background-capture-shift", html: '<div style="height:1500px"></div><p id="target">A moved background cannot cover the original text</p><div style="height:1000px"></div>', pass: false, bounded: true, shiftOnCapture: 2, warmup: false, expectPhase: "after-background-capture" },
    { name: "permanently-moving-text", html: '<p id="target" style="color:white;background:black">Unsettled geometry must not pass</p><script>let i=0;setInterval(()=>document.querySelector("#target").style.transform=`translateX(${i++%31}px)`,17)</script>', pass: false },
    { name: "blocked-text-mask", html: '<style>#target{-webkit-text-fill-color:white!important}</style><p id="target" style="color:white;background:black">An unremovable foreground must not pass as a background</p>', pass: false },
    { name: "white-own-gray", html: '<p id="target" style="color:white;background:#eee">White on pale gray must fail</p>', pass: false },
    { name: "white-own-gray-gradient", html: '<p id="target" style="color:white;background-image:linear-gradient(#eee,#eee)">White on pale gray must fail</p>', pass: false },
    { name: "white-own-white-gradient", html: '<p id="target" style="color:white;background-image:linear-gradient(white,white)">White on white must fail</p>', pass: false },
    { name: "white-parent-gradient", html: '<div style="background-image:linear-gradient(#eee,#eee)"><p id="target" style="color:white">White on pale gray must fail</p></div>', pass: false },
    { name: "white-pseudo-background", html: '<style>#target{position:relative;isolation:isolate}#target::before{content:"";position:absolute;inset:0;background:#eee;z-index:-1}</style><p id="target" style="color:white">A painted pseudo-element must not disappear</p>', pass: false },
    { name: "currentColor-background", html: '<p id="target" style="color:white;background:currentColor">Invisible text must fail</p>', pass: false },
    { name: "ancestor-decoration", html: '<div style="text-decoration:line-through red"><span id="target">Foreground decoration is not background</span></div>', pass: true },
    { name: "sticky-occlusion", html: '<header style="position:fixed;inset:0 0 auto;height:100px;background:white;z-index:10"></header><p id="target" style="margin:750px 0 500px;width:200px">' + "Known text under an overlay while scrolling. ".repeat(20) + "</p>", pass: true },
    { name: "font-range-descent", html: '<div id="target" style="padding-top:100px"><h1 style="font:80px/60px sans-serif;margin:0">TITLE</h1><p style="margin:0">Ordinary adjacent line box</p></div>', pass: true },
    { name: "permanent-opacity", html: '<p id="target" style="opacity:0.8">Unsupported ancestor opacity must not pass</p>', pass: false },
    { name: "entrance-filter", html: '<style>@keyframes entrance {from{filter:brightness(0.4)}to{filter:none}}</style><p id="target" style="animation:entrance 800ms backwards">Wait for actual filter settling</p>', pass: true },
    { name: "permanent-filter", html: '<p id="target" style="filter:brightness(0.8)">Unsupported permanent filter must fail</p>', pass: false },
    { name: "live-text-update", html: '<p id="target">Original text</p><div style="height:1800px"></div><script>addEventListener("scroll",()=>{document.querySelector("#target").firstChild.nodeValue="Updated live text"},{once:true})</script>', pass: true },
    { name: "disconnected-target", html: '<p id="target">Measured before removal</p><div style="height:1800px"></div><script>addEventListener("scroll",()=>document.querySelector("#target")?.remove(),{once:true})</script>', pass: false },
  ];
  const receipt = { violations: [], incomplete: [], actions: [] };
  const file = `${directory}/${name}-calibration.json`;
  writeFileSync(file, JSON.stringify(receipt, null, 2));
  for (const fixture of fixtures) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    try {
      await page.setContent(`<html><body style="margin:0;background:black;color:white;font:16px/22px sans-serif">${fixture.html}</body></html>`);
      if (fixture.initialScroll) await page.locator("#viewport").evaluate((element, offset) => { element.scrollLeft = offset; }, fixture.initialScroll);
      if (fixture.initialVerticalScroll) await page.locator(fixture.verticalSelector ?? "#viewport").evaluate((element, offset) => { element.scrollTop = offset; }, fixture.initialVerticalScroll);
      if (fixture.shiftOnCapture || fixture.alphaCapture) {
        // Synthetic driver behaviour: mutate a captured frame to exercise the
        // diagnostic/error path, not any real browser's implementation.
        const capture = page.screenshot.bind(page);
        let count = 0;
        page.screenshot = async (...args) => {
          const bytes = await capture(...args);
          count++;
          if (count === fixture.shiftOnCapture) await page.evaluate(() => scrollTo({ top: scrollY - 34, behavior: "instant" }));
          if (count === fixture.alphaCapture) {
            const image = PNG.sync.read(bytes);
            for (let offset = 3; offset < image.data.length; offset += 4) image.data[offset] = 254;
            return PNG.sync.write(image);
          }
          return bytes;
        };
      }
      const auditDirectory = `${directory}/calibration-pairs`;
      const scanId = `${name}-${fixture.name}`;
      const options = {
        restrictToTargetBounds: fixture.bounded,
        ...(fixture.warmup === undefined ? {} : { warmupFirstCapture: fixture.warmup }),
      };
      if (fixture.expectedError) {
        let error;
        try { await renderedContrast(page, [{ target: ["#target"] }], auditDirectory, scanId, options); }
        catch (caught) { error = caught; }
        assert.ok(error, `${name}: ${fixture.name} must reject the injected capture`);
        assert.match(error.message, fixture.expectedError);
        const pairName = `${scanId}-0`;
        const capture = JSON.parse(readFileSync(`${auditDirectory}/${pairName}-capture.json`, "utf8"));
        assert.equal(capture.status, "background-validation-error");
        assert.equal(capture.phase, "foreground-mask");
        assert.equal(capture.error.name, "AssertionError");
        assert.ok(capture.boxes.some(box => box.sample?.width > 0 && box.sample?.height > 0), "the failed pixels need coordinates");
        assert.equal(PNG.sync.read(readFileSync(`${auditDirectory}/${pairName}-background.png`)).data[3], 254,
          "the exact non-opaque frame must survive the assertion");
        assert.ok(readFileSync(`${auditDirectory}/${pairName}-original.png`).length > 0, "the paired original frame must survive too");
        receipt.actions.push({ label: `Synthetic harness only: ${fixture.name}`, expectedError: String(fixture.expectedError),
          error: { name: error.name, message: error.message }, capture });
        writeFileSync(file, JSON.stringify(receipt, null, 2));
        continue;
      }
      const assessment = await renderedContrast(page, [{ target: ["#target"] }], auditDirectory, scanId, options);
      receipt.actions.push({ label: `Synthetic harness only: ${fixture.name}`, expectedPass: fixture.pass, assessment });
      writeFileSync(file, JSON.stringify(receipt, null, 2));
      assert.equal(assessment.pass, fixture.pass, `${name}: calibration ${fixture.name}`);
      if (fixture.mustMeasure) assert.ok(assessment.ranges.some(range => Number.isFinite(range.minimum) && !range.issues.length),
        `${name}: ${fixture.name} must actually measure the settled background`);
      if (fixture.mustMove) {
        assert.ok(assessment.horizontalRevisits.some(revisit => revisit.moves.length >= fixture.mustMove),
          `${name}: ${fixture.name} must expose its clipped line through the reader's scroll viewport`);
        assert.equal(await page.locator("#viewport").evaluate(element => element.scrollLeft), fixture.initialScroll ?? 0,
          `${name}: ${fixture.name} must restore the initial horizontal position`);
        if (fixture.mustMove > 1) assert.equal(await page.locator("#outer").evaluate(element => element.scrollLeft), 0,
          `${name}: ${fixture.name} must restore the outer viewport`);
      }
      if (fixture.mustVerticalMove) {
        assert.ok(assessment.verticalRevisits.some(revisit => revisit.moves.length >= fixture.mustVerticalMove),
          `${name}: ${fixture.name} must expose its clipped line through the reader's scroll viewport`);
        assert.equal(await page.locator(fixture.verticalSelector ?? "#viewport").evaluate(element => element.scrollTop), fixture.initialVerticalScroll ?? 0,
          `${name}: ${fixture.name} must restore the initial vertical position`);
        if (fixture.mustVerticalMove > 1) assert.equal(await page.locator("#outer").evaluate(element => element.scrollTop), 0,
          `${name}: ${fixture.name} must restore the outer vertical viewport`);
      }
      if (fixture.mustFailContrast) assert.ok(assessment.ranges.some(range => !range.pass) && !assessment.missing.length,
        `${name}: ${fixture.name} must measure and reject low contrast, not merely miss the target`);
      if (fixture.mustRemainMissing) assert.ok(assessment.missing.length && !assessment.horizontalRevisits.length && !assessment.verticalRevisits.length,
        `${name}: ${fixture.name} must not manufacture visibility inside a clipped viewport`);
      if (fixture.expectPhase) assert.ok(assessment.maskValidation.some(item => item.phase === fixture.expectPhase && item.moved.length),
        `${name}: ${fixture.name} must identify which capture moved`);
      if (fixture.shiftOnCapture && fixture.warmup) assert.ok(assessment.screenshotWarmups.some(item => item.before - item.after === 34),
        `${name}: warm-up must record the simulated scroll change`);
      if (fixture.bounded) assert.ok(assessment.frames.length <= 8 && !assessment.tileLimit, `${name}: scoped sweep traversed unrelated page space`);
    } finally { await page.close(); }
  }
}
