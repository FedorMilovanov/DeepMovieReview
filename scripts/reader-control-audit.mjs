/**
 * Reader control under early input — does `data-reader-anchor="settled"` hide a
 * loss of reader control?
 *
 * `settled` says that the initial anchor stopped holding the landing line. It
 * does not say whether the reader stayed in control: a hold that ran out its
 * deadline after overriding the reader's own scrolling publishes the same end
 * state as one the reader ended, and a landing measured after `settled` is
 * perfect in both cases. The signal therefore cannot be the evidence for
 * reader control. This gate drives the reader's input itself — before
 * hydration, while fonts are blocked, during the hold, after the hold — and
 * checks three things:
 *
 *   1. no page script scrolls the document after the reader's input
 *      (scrollIntoView / scrollTo / scrollBy / scrollTop, on any element);
 *   2. the page does not end back on the fragment line the reader left;
 *   3. when the hold existed at the time of the input, the signal says the
 *      hold was released by that input (`reason="input"`), not by a deadline.
 *
 * Two negative controls keep the detector falsifiable: a hostile scroll owner
 * that snaps the page back after `settled`, and the product's own guards
 * neutralised. Both must be reported as a loss of control. A third control
 * runs the same input on a URL without a fragment, where no anchor exists.
 *
 * The reader's own navigation and history are driven as well. A fragment
 * change during the hold, and one before hydration, must end the hold at once
 * and never bring the page back to the line the reader left; Tab and PageDown
 * during the hold must be answered like any other input. A return by Back or
 * reload is different in kind: the browser restores the position the reader
 * had, and the hold of the fresh document cannot tell that position from a
 * mis-landing. Re-landing the fragment on top of it takes the reader's place
 * away with no input at all, so the restored position is sampled before the
 * hold can act. The same return on a URL without a fragment, with and without
 * a hostile scroll owner, keeps that detector falsifiable.
 *
 * `navigation-font-blocked` is the scenario behind the source-level race
 * hypothesis on the HashLanding candidate (stop() does not disconnect the
 * local observer; the deferred fonts callback writes the shared frame without
 * a generation guard): a second landing begins while the first font promise is
 * still pending, the reader then takes over with the wheel, and only then do
 * the fonts resolve and the stale callbacks run.
 *
 * The gate reads two hold vocabularies and judges both by the same rules. A
 * build that publishes `data-reader-anchor` is held to the full contract
 * (reason, input, aims). A build that publishes no dataset and owns the
 * landing only through the smooth scrolling it suppresses is detected by that
 * inline `scroll-behavior`, and the release reason is reported as unavailable
 * instead of being guessed.
 *
 * This gate is red while the product overrides input that precedes hydration
 * and while it re-lands a fragment over a position the browser restored.
 * That is the honest state: it is not quarantined.
 *
 * Usage: node scripts/reader-control-audit.mjs [BASE_URL]
 *   READER_CONTROL_ROUNDS   rounds per case (default 3)
 *   READER_CONTROL_CASES    comma list of case names (default: all)
 *   READER_CONTROL_REPORT   JSON report path (default browser-audit/reader-control/report.json)
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? process.env.BASE_URL ?? "http://127.0.0.1:3212";
const rounds = Number(process.env.READER_CONTROL_ROUNDS ?? 3);
const only = process.env.READER_CONTROL_CASES ? new Set(process.env.READER_CONTROL_CASES.split(",")) : null;
const reportPath = process.env.READER_CONTROL_REPORT ?? "browser-audit/reader-control/report.json";
const targetId = "truman-article-camera-film";
const deepLink = `${base}/films/the-truman-show?spoilers=full#${targetId}`;
const plainLink = `${base}/films/the-truman-show?spoilers=full`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Runs before any page script: every programmatic scroll and every input is logged. */
const instrument = (targetId) => {
  const log = (window.__rc = { scrolls: [], inputs: [], signal: [], wrapped: [] });
  const describe = element => (element === window || element === document.documentElement || element === document.body || element === document.scrollingElement
    ? "document"
    : `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}`);
  // How far the fragment target is from its landing line at this moment:
  // negative means the reader is past the line.
  const lineDistance = () => {
    const target = document.getElementById(targetId);
    if (!target) return null;
    const expected =
      (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
      (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0);
    return Math.round((target.getBoundingClientRect().top - expected) * 10) / 10;
  };
  const wrap = (owner, name, label) => {
    const original = owner[name];
    if (typeof original !== "function") return;
    owner[name] = function (...args) {
      log.scrolls.push({ now: performance.now(), api: label, target: describe(this), y: window.scrollY, line: lineDistance() });
      return original.apply(this, args);
    };
    log.wrapped.push(label);
  };
  wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
  wrap(Element.prototype, "scrollIntoViewIfNeeded", "scrollIntoViewIfNeeded");
  wrap(Element.prototype, "scrollTo", "element.scrollTo");
  wrap(Element.prototype, "scrollBy", "element.scrollBy");
  // `window.scrollTo` is an own property of the global object in Chromium and
  // is not the function on `Window.prototype`: wrapping the prototype alone
  // misses `window.scrollTo(0, y)`. Measured, not assumed; the negative
  // control `control-history-hostile` scrolls through that path.
  for (const name of ["scrollTo", "scrollBy", "scroll"]) {
    if (Object.getOwnPropertyDescriptor(window, name)?.value) wrap(window, name, `window.${name}`);
    else wrap(Window.prototype, name, `window.${name}`);
  }
  const scrollTop = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
  if (scrollTop?.set) {
    Object.defineProperty(Element.prototype, "scrollTop", {
      configurable: true,
      enumerable: scrollTop.enumerable,
      get: scrollTop.get,
      set(value) {
        log.scrolls.push({ now: performance.now(), api: "scrollTop", target: describe(this), y: window.scrollY, line: lineDistance() });
        return scrollTop.set.call(this, value);
      },
    });
    log.wrapped.push("scrollTop");
  }
  for (const type of ["wheel", "keydown", "touchstart", "pointerdown", "hashchange", "popstate", "pageshow"]) {
    window.addEventListener(type, event => log.inputs.push({
      type, now: performance.now(), trusted: event.isTrusted, deltaY: event.deltaY ?? null, key: event.key ?? null, y: window.scrollY,
      persisted: event.persisted ?? null,
    }), { capture: true, passive: true });
  }
  // Is a landing being held right now?
  //   dataset — this branch: data-reader-anchor="holding" | "settled";
  //   inline  — a build that publishes no dataset and owns the landing only
  //             through the smooth scrolling it suppresses: inline `auto`
  //             while a landing is held, restored when it ends. Without a
  //             fragment that suppression is not a hold.
  // `null` means "no landing has been held yet": it must never be read as a
  // hold that has ended, or a gate would sample the page before the hold
  // mounts and call that the settled state.
  const holdState = () => {
    const data = document.documentElement.dataset;
    if (data.readerAnchor) {
      log.vocabulary = "dataset";
      return data.readerAnchor;
    }
    if (window.location.hash && document.documentElement.style.scrollBehavior === "auto") {
      log.vocabulary = "inline";
      return "holding";
    }
    return log.vocabulary === "inline" ? "settled" : null;
  };
  log.vocabulary = null;
  log.holdState = holdState;
  const record = () => {
    const data = document.documentElement.dataset;
    log.signal.push({ now: performance.now(), state: holdState(), reason: data.readerAnchorReason ?? null, input: data.readerAnchorInput ?? null, aims: data.readerAnchorAims ?? null });
  };
  const observe = () => new MutationObserver(record).observe(document.documentElement, { attributes: true, attributeFilter: ["data-reader-anchor", "data-reader-anchor-reason", "data-reader-anchor-input", "data-reader-anchor-aims", "style"] });
  if (document.documentElement) observe();
  else new MutationObserver((records, observer) => { if (document.documentElement) { observer.disconnect(); observe(); } }).observe(document, { childList: true });
};

/** Negative control: the anchor's guards are passive, non-capturing window listeners. Drop them. */
const neutralizeGuards = () => {
  const types = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"];
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    const capture = typeof options === "boolean" ? options : options?.capture === true;
    const passive = typeof options === "object" && options !== null && options.passive === true;
    if (this === window && types.includes(type) && passive && !capture) {
      (window.__dropped ??= []).push(type);
      return undefined;
    }
    return add.call(this, type, listener, options);
  };
};

const cases = [
  { name: "no-input", phase: "none", input: null, expect: "kept" },
  { name: "wheel-font-blocked", phase: "font-blocked", input: "wheel", expect: "kept" },
  { name: "navigation-font-blocked", phase: "font-blocked", input: "wheel", expect: "kept", navigateTo: "truman-article-camera-show" },
  { name: "wheel-during-hold", phase: "hold", input: "wheel", expect: "kept" },
  { name: "swipe-during-hold", phase: "hold", input: "swipe", expect: "kept", viewport: [390, 844], touch: true },
  { name: "tab-during-hold", phase: "hold", input: "tab", expect: "kept" },
  { name: "pagedown-during-hold", phase: "hold", input: "pagedown", expect: "kept" },
  { name: "hashchange-during-hold", phase: "hold", input: "hashchange", expect: "kept", navigateTo: "truman-article-method" },
  { name: "wheel-before-hydration", phase: "pre-hydration", input: "wheel", expect: "kept" },
  { name: "hashchange-before-hydration", phase: "pre-hydration", input: "hashchange", expect: "kept", navigateTo: "truman-article-method" },
  { name: "pagedown-before-hydration", phase: "pre-hydration", input: "pagedown", expect: "kept" },
  { name: "tab-before-hydration", phase: "pre-hydration", input: "tab", expect: "kept" },
  { name: "swipe-before-hydration", phase: "pre-hydration", input: "swipe", expect: "kept", viewport: [390, 844], touch: true },
  { name: "control-no-fragment", phase: "plain", input: "wheel", expect: "kept", url: plainLink },
  { name: "control-hostile-rollback", phase: "settled", input: "wheel", expect: "lost", hostile: true },
  { name: "control-guards-neutralized", phase: "font-blocked", input: "wheel", expect: "lost", neutralize: true },
  // History: the reader leaves the landing line, leaves the document, and returns.
  { name: "history-back", phase: "history", input: null, expect: "kept", leaveTo: `${base}/films` },
  { name: "reload", phase: "history", input: null, expect: "kept", reload: true },
  { name: "history-back-same-document", phase: "history-same-document", input: null, expect: "kept", navigateTo: "truman-article-method" },
  { name: "control-history-no-anchor", phase: "history", input: null, expect: "kept", url: plainLink, leaveTo: `${base}/films` },
  { name: "control-history-hostile", phase: "history", input: null, expect: "lost", url: plainLink, leaveTo: `${base}/films`, hostile: true },
];

const snapshot = (page, id = targetId, other = null) => page.evaluate(([primary, secondary]) => {
  const measure = elementId => {
    const target = elementId ? document.getElementById(elementId) : null;
    const top = target ? target.getBoundingClientRect().top : null;
    const expected = target
      ? (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0)
      : null;
    return {
      top: top === null ? null : Math.round(top * 10) / 10,
      expected: expected === null ? null : Math.round(expected * 10) / 10,
      offset: top === null ? null : Math.round((top + window.scrollY) * 10) / 10,
    };
  };
  const active = document.activeElement;
  const data = document.documentElement.dataset;
  // The reading column is `max-width: 72ch`. When a probe forces a layout while it
  // holds the web fonts, Chromium can leave that length at 72 x half the font
  // size (564.48px at 1280) instead of 72 x Inter's zero (720px): the column
  // narrows and the final scroll position moves with it, the landing does not.
  // Recording it keeps a final scroll position readable.
  const readingColumn = document.querySelector(".articleBody");
  return {
    now: performance.now(),
    nav: performance.getEntriesByType("navigation")[0]?.type ?? null,
    y: Math.round(window.scrollY * 10) / 10,
    readingMeasure: readingColumn ? getComputedStyle(readingColumn).maxWidth : null,
    ...measure(primary),
    other: secondary ? measure(secondary) : null,
    signal: {
      state: window.__rc.holdState(), reason: data.readerAnchorReason ?? null, input: data.readerAnchorInput ?? null,
      aims: Number(data.readerAnchorAims ?? 0), vocabulary: window.__rc.vocabulary,
      behavior: document.documentElement.style.scrollBehavior,
    },
    active: active ? `${active.tagName.toLowerCase()}${active.id ? `#${active.id}` : ""}.${String(active.className).slice(0, 40)}` : null,
    activeText: active ? (active.textContent || "").trim().slice(0, 40) : null,
    scrolls: window.__rc.scrolls,
    inputs: window.__rc.inputs,
    signalLog: window.__rc.signal,
    wrapped: window.__rc.wrapped,
    dropped: window.__dropped ?? [],
  };
}, [id, other]);

async function swipe(cdp, x, from, to) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let step = 1; step <= 8; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + ((to - from) * step) / 8 }] });
    await sleep(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function runCase(browser, spec) {
  const [width, height] = spec.viewport ?? [1280, 800];
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", ...(spec.touch ? { hasTouch: true, isMobile: true } : {}) });
  await context.addInitScript(instrument, targetId);
  if (spec.neutralize) await context.addInitScript(neutralizeGuards);
  let releaseJs, releaseFonts;
  let history = null;
  const jsGate = new Promise(resolve => { releaseJs = resolve; });
  const fontGate = new Promise(resolve => { releaseFonts = resolve; });
  let heldJs = 0, heldFonts = 0;
  if (spec.phase === "pre-hydration") {
    await context.route("**/_next/static/**/*.js*", async route => { heldJs++; await jsGate; try { await route.continue(); } catch {} });
  }
  if (["font-blocked", "hold", "settled", "history", "history-same-document"].includes(spec.phase)) {
    await context.route("**/*.woff2", async route => { heldFonts++; await fontGate; try { await route.continue(); } catch {} });
  }
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const cdp = spec.touch ? await context.newCDPSession(page) : null;
  try {
    const url = spec.url ?? deepLink;
    await page.goto(url, { waitUntil: spec.phase === "pre-hydration" ? "commit" : "domcontentloaded" });
    if (spec.phase === "pre-hydration") {
      await page.waitForSelector(`#${targetId}`, { state: "attached", timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      await sleep(1000);
      assert.ok(heldJs > 0, "no deferred script requests: the page was never pre-hydration");
    } else if (spec.phase === "plain") {
      await page.waitForLoadState("load");
      await page.evaluate(() => document.fonts.ready);
      await sleep(1500);
    } else if (spec.phase === "none") {
      // Nothing is held: the hold runs its ordinary course.
    } else if (spec.phase === "font-blocked") {
      await page.waitForFunction(() => window.__rc.holdState() === "holding", null, { timeout: 20000 });
      await page.waitForFunction(() => document.fonts.status === "loading", null, { timeout: 10000 });
      assert.ok(heldFonts > 0, "no deferred font requests");
    } else if (spec.phase === "hold" || spec.phase === "settled") {
      await page.waitForFunction(() => window.__rc.holdState() === "holding", null, { timeout: 20000 });
      await page.waitForFunction(() => document.fonts.status === "loading", null, { timeout: 10000 });
      assert.ok(heldFonts > 0, "no deferred font requests");
      releaseFonts();
      await page.evaluate(() => document.fonts.ready);
      await sleep(spec.phase === "settled" ? 3200 : 350);
      if (spec.phase === "settled") {
        await page.waitForFunction(() => window.__rc.holdState() === "settled", null, { timeout: 15000 });
      }
    } else if (spec.phase.startsWith("history")) {
      if (spec.url) {
        // No fragment: there is no hold to wait for.
        releaseFonts();
        await page.waitForLoadState("load");
        await page.evaluate(() => document.fonts.ready);
        await sleep(1500);
      } else {
        await page.waitForFunction(() => window.__rc.holdState() === "holding", null, { timeout: 20000 });
        await page.waitForFunction(() => document.fonts.status === "loading", null, { timeout: 10000 });
        assert.ok(heldFonts > 0, "no deferred font requests");
        releaseFonts();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => window.__rc.holdState() === "settled", null, { timeout: 15000 });
        await sleep(600);
      }
      // The reader leaves the landing line and the document, then returns.
      await page.mouse.move(Math.floor(width / 2), Math.floor(height / 2));
      await page.mouse.wheel(0, 600);
      await sleep(700);
      history = { left: await snapshot(page, targetId), samples: [], navigation: "" };
      if (spec.phase === "history-same-document") {
        await page.evaluate(id => { window.location.hash = id; }, spec.navigateTo);
        await sleep(600);
        await page.goBack();
        history.navigation = "Back to the previous fragment";
      } else if (spec.reload) {
        await page.reload({ waitUntil: "domcontentloaded" });
        history.navigation = "a reload";
      } else {
        await page.goto(spec.leaveTo, { waitUntil: "load" });
        await sleep(300);
        await page.goBack({ waitUntil: "domcontentloaded" });
        history.navigation = `Back from ${spec.leaveTo}`;
      }
      // Did the browser put the reader back where they were? Sample before
      // the hold of the fresh document can act.
      for (let poll = 0; poll < 40; poll++) {
        const sample = await page.evaluate(([id]) => {
          const target = document.getElementById(id);
          const expected = target
            ? (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0)
            : null;
          return {
            now: performance.now(), y: window.scrollY,
            max: document.documentElement.scrollHeight - window.innerHeight,
            line: target ? Math.round((target.getBoundingClientRect().top - expected) * 10) / 10 : null,
          };
        }, [targetId]);
        history.samples.push(sample);
        if (Math.abs(sample.y - history.left.y) <= 2) break;
        await sleep(50);
      }
      if (!spec.url) {
        await page.waitForFunction(() => window.__rc.holdState() === "settled", null, { timeout: 15000 }).catch(() => {});
      }
      await sleep(600);
    }

    let lineId = targetId;
    const otherLineId = spec.navigateTo && !spec.phase.startsWith("history") ? targetId : null;
    if (spec.navigateTo && spec.input !== "hashchange" && !spec.phase.startsWith("history")) {
      // A second landing while the first font promise is still pending. This
      // is a same-document navigation, not a trusted click: no in-page link is
      // in view at the landing line, and both builds route a fragment change
      // through the same `hashchange` owner.
      await page.evaluate(id => { window.location.hash = id; }, spec.navigateTo);
      await page.waitForFunction(id => window.location.hash === `#${id}`, spec.navigateTo, { timeout: 5000 });
      // Let the navigation's own scroll finish before the reader's input.
      let last = null;
      let stable = 0;
      for (let poll = 0; poll < 30 && stable < 3; poll++) {
        await sleep(100);
        const y = await page.evaluate(() => window.scrollY);
        stable = y === last ? stable + 1 : 0;
        last = y;
      }
      lineId = spec.navigateTo;
    } else if (spec.input === "hashchange") {
      // The fragment change is the reader's input; the line it leads to is
      // the reader's line, and the one the hold was for is the line left.
      lineId = spec.navigateTo;
    }
    const before = await snapshot(page, lineId, otherLineId);
    let afterInput = null;
    let inputAt = null;
    let holdExistedAtInput = before.signal.state === "holding";
    if (spec.input) {
      if (spec.input === "wheel") {
        await page.mouse.move(Math.floor(width / 2), Math.floor(height / 2));
        await page.mouse.wheel(0, 600);
      } else if (spec.input === "pagedown") {
        await page.keyboard.press("PageDown");
      } else if (spec.input === "tab") {
        for (let press = 0; press < 12; press++) await page.keyboard.press("Tab");
      } else if (spec.input === "swipe") {
        await swipe(cdp, Math.floor(width / 2), Math.floor(height * 0.7), Math.floor(height * 0.3));
      } else if (spec.input === "hashchange") {
        // A same-document fragment change. No in-page link to another section
        // is in view at the landing line; both builds route a fragment change
        // through the same `hashchange` owner.
        await page.evaluate(id => { window.location.hash = id; }, spec.navigateTo);
      }
      await sleep(450);
      afterInput = await snapshot(page, lineId, otherLineId);
      const relevant = spec.input === "hashchange" ? ["hashchange"] : ["wheel", "keydown", "touchstart", "pointerdown"];
      const trusted = afterInput.inputs.filter(event => event.trusted && relevant.includes(event.type));
      inputAt = trusted.length ? trusted.at(-1).now : null;
      assert.ok(trusted.length > 0, `no trusted ${spec.input} event reached the page`);
    }

    if (spec.phase === "pre-hydration") {
      releaseJs();
      await page.waitForLoadState("load");
    } else if (spec.phase === "font-blocked") {
      releaseFonts();
      await page.evaluate(() => document.fonts.ready);
    }
    if (!["plain", "history", "history-same-document"].includes(spec.phase)) {
      await page.waitForFunction(() => window.__rc.holdState() === "settled", null, { timeout: 15000 }).catch(() => {});
      await sleep(600);
    }
    if (spec.hostile) {
      if (history) {
        // A scroll owner that moves the reader after the browser restored them.
        await page.evaluate(y => window.scrollTo(0, y), history.left.y - 300);
      } else {
        // A scroll owner that ignores the reader: it lands the fragment again
        // after the signal has already published `settled`.
        await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: "start", behavior: "instant" }), targetId);
      }
      await sleep(600);
    }
    const final = await snapshot(page, lineId, otherLineId);

    const problems = [];
    const notes = [];
    if (history) {
      const left = history.left;
      const leftDistance = left.top === null ? null : Math.abs(left.top - left.expected);
      const pageshow = spec.phase === "history" ? final.inputs.find(event => event.type === "pageshow") : null;
      // The position the reader had is restored when the document is seen at
      // it: sampled, or read from a script scroll that started from it. Same
      // offset, or the same place relative to the fragment line when the two
      // documents do not share a layout (measured 28.5px apart in runs where
      // the first document had the narrowed reading column). A document that
      // cannot reach the reader's offset restores its bottom.
      const evidence = [];
      const leftLine = left.top === null ? null : left.top - left.expected;
      const max = history.samples.at(-1)?.max ?? null;
      const atReader = (y, line) =>
        Math.abs(y - left.y) <= 2 ||
        (line !== null && line !== undefined && leftLine !== null && Math.abs(line - leftLine) <= 50) ||
        (max !== null && left.y > max - 2 && y >= max - 2);
      for (const sample of history.samples) if (atReader(sample.y, sample.line)) evidence.push({ now: sample.now });
      for (const entry of final.scrolls) if (atReader(entry.y, entry.line)) evidence.push({ now: entry.now });
      if (evidence.length === 0 && atReader(final.y, final.top === null ? null : final.top - final.expected)) evidence.push({ now: final.now });
      const restored = evidence.length > 0;
      const restoredAt = restored ? Math.min(...evidence.map(item => item.now)) : null;
      const backAt = spec.phase === "history-same-document" ? final.inputs.filter(event => event.type === "popstate").at(-1)?.now ?? null : null;
      const scriptScrolls = spec.phase === "history-same-document"
        ? final.scrolls.filter(entry => backAt !== null && entry.now > backAt)
        : restored ? final.scrolls.filter(entry => entry.now >= restoredAt) : [];
      if (restored) {
        notes.push(`the browser restored the reader's position (${left.y}px) after ${history.navigation}`);
        if (scriptScrolls.length > 0) {
          problems.push(`page script scrolled after the browser restored the reader: ${scriptScrolls.map(entry => `${entry.api}(${entry.target})`).join(", ")}`);
        }
        const onLine = final.top !== null && Math.abs(final.top - final.expected) <= 2;
        if (onLine && leftDistance !== null && leftDistance > 50) {
          problems.push(`the page ended back on the fragment line (${final.top}px) the reader had left (${Math.round(leftDistance)}px away)`);
        }
      } else {
        notes.push(`the browser did not restore the reader's position (${left.y}px) after ${history.navigation}: the document is at ${final.y}px`);
        if (scriptScrolls.length > 0) {
          problems.push(`page script scrolled after ${history.navigation}: ${scriptScrolls.map(entry => `${entry.api}(${entry.target})`).join(", ")}`);
        }
      }
      notes.push(`scrollY ${left.y} -> ${final.y}; target ${final.top}px (line ${final.expected}px); reading measure ${final.readingMeasure}`);
      notes.push(`signal ${final.signal.state}/${final.signal.reason}, aims ${final.signal.aims}; navigation type ${final.nav ?? "same-document"}${pageshow ? `; pageshow persisted=${pageshow.persisted}` : ""}`);
      if (final.signal.vocabulary !== "dataset") notes.push(`${final.signal.vocabulary ?? "no"} vocabulary: root scroll-behavior is "${final.signal.behavior}" after the run`);
    } else if (!spec.input) {
      const drift = final.top - final.expected;
      if (Math.abs(drift) > 3) problems.push(`landing drift ${Math.round(drift)}px`);
      if (final.signal.vocabulary === "dataset") {
        if (final.signal.reason !== "deadline") problems.push(`the hold ended as ${final.signal.reason}, not on its deadline`);
      } else {
        notes.push("this build publishes no release reason: the deadline cannot be read from its signal");
      }
      notes.push(`landing ${final.top}px vs ${final.expected}px, aims ${final.signal.aims}; reading measure ${final.readingMeasure}`);
    } else {
      const moved = Math.abs(afterInput.y - before.y);
      if (moved < 50 && spec.input !== "tab") problems.push(`the input moved the document only ${Math.round(moved)}px: the measurement is invalid`);
      const afterInputScrolls = final.scrolls.filter(entry => entry.now > inputAt);
      // A fragment change is itself a scroll to a line the reader chose: the
      // hold may re-aim at that line, and at nothing else.
      const foreignScrolls = spec.input === "hashchange"
        ? afterInputScrolls.filter(entry => !(entry.api === "scrollIntoView" && entry.target.endsWith(`#${spec.navigateTo}`)))
        : afterInputScrolls;
      if (foreignScrolls.length > 0) {
        problems.push(`page script scrolled after the input: ${foreignScrolls.map(entry => `${entry.api}(${entry.target})`).join(", ")}`);
      }
      if (foreignScrolls.length < afterInputScrolls.length) {
        notes.push(`the hold re-aimed at the line the reader navigated to (${afterInputScrolls.length - foreignScrolls.length} corrective aim(s))`);
      }
      const lines = spec.input === "hashchange"
        ? (afterInput.other && final.other ? [{ id: otherLineId, after: afterInput.other, final: final.other }] : [])
        : [{ id: lineId, after: afterInput, final }, ...(otherLineId && afterInput.other && final.other ? [{ id: otherLineId, after: afterInput.other, final: final.other }] : [])];
      for (const line of lines) {
        const leftLine = line.after.top === null ? null : Math.abs(line.after.top - line.after.expected);
        const backOnLine = line.final.top !== null && Math.abs(line.final.top - line.final.expected) <= 2;
        if (backOnLine && leftLine !== null && leftLine > 50) {
          problems.push(`the page ended back on the fragment line of ${line.id} (${line.final.top}px) after the reader left it (${Math.round(leftLine)}px away)`);
        }
      }
      if (holdExistedAtInput) {
        if (final.signal.vocabulary === "dataset") {
          const expectedReason = spec.input === "hashchange" ? "hashchange" : "input";
          if (final.signal.reason !== expectedReason) {
            problems.push(`the hold ended as ${final.signal.reason}, not as ${expectedReason === "input" ? "reader input" : "the reader's navigation"}`);
          } else if (expectedReason === "input") {
            const names = { wheel: ["wheel"], pagedown: ["keydown"], tab: ["keydown"], swipe: ["touchstart", "pointerdown"] }[spec.input] ?? [spec.input];
            if (!names.includes(final.signal.input)) problems.push(`the hold names ${final.signal.input} as the input, not ${spec.input}`);
          }
        }
        const settled = inputAt === null ? null : final.signalLog.filter(entry => entry.state === "settled" && entry.now > inputAt).at(0);
        if (settled) {
          const lag = Math.round(settled.now - inputAt);
          notes.push(`settled ${lag}ms after the input`);
          if (lag > 100) problems.push(`the hold released ${lag}ms after the input, not with it`);
        } else if (final.signal.state === "holding") {
          problems.push("the hold never released after the input");
        }
      }
      if (spec.input === "tab") {
        if (final.active !== afterInput.active) problems.push(`focus moved from ${afterInput.active} to ${final.active}`);
        else notes.push(`focus stayed on ${final.active} "${afterInput.activeText}"`);
      }
      notes.push(`scrollY ${before.y} -> ${afterInput.y} -> ${final.y}; target ${afterInput.top}px -> ${final.top}px (line ${final.expected}px); reading measure ${final.readingMeasure}`);
      notes.push(`signal ${final.signal.state}/${final.signal.reason}${final.signal.input ? `/${final.signal.input}` : ""}, aims ${final.signal.aims}`);
      if (final.signal.vocabulary !== "dataset") notes.push(`${final.signal.vocabulary ?? "no"} vocabulary: root scroll-behavior is "${final.signal.behavior}" after the run`);
      if (spec.neutralize) notes.push(`guards dropped: ${final.dropped.join(", ") || "none"}`);
    }
    const verdict = problems.length > 0 ? "lost" : "kept";
    const detail = history ? {
      left: { y: history.left.y, line: history.left.top === null ? null : Math.round((history.left.top - history.left.expected) * 10) / 10, readingMeasure: history.left.readingMeasure },
      samples: history.samples,
      scrolls: final.scrolls.map(entry => ({ now: Math.round(entry.now), api: entry.api, target: entry.target, y: entry.y, line: entry.line })),
      pageshow: final.inputs.find(event => event.type === "pageshow") ?? null,
    } : undefined;
    return { case: spec.name, phase: spec.phase, input: spec.input, width, height, expect: spec.expect, verdict, passed: verdict === spec.expect, vocabulary: final.signal.vocabulary, problems, notes, pageErrors, heldJs, heldFonts, wrapped: final.wrapped, detail };
  } finally {
    releaseJs();
    releaseFonts();
    await context.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--no-sandbox"] });
const results = [];
const errors = [];
try {
  for (const spec of cases) {
    if (only && !only.has(spec.name)) continue;
    for (let round = 1; round <= rounds; round++) {
      try {
        results.push(await runCase(browser, spec));
      } catch (error) {
        errors.push({ case: spec.name, round, error: error.message });
      }
    }
  }
} finally {
  await browser.close();
}

mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, JSON.stringify({ base, rounds, results, errors }, null, 2));

for (const spec of cases) {
  const rows = results.filter(row => row.case === spec.name);
  if (rows.length === 0) continue;
  const passed = rows.filter(row => row.passed).length;
  const verdict = rows.every(row => row.verdict === rows[0].verdict) ? rows[0].verdict : "mixed";
  console.log(`${spec.name.padEnd(28)} ${verdict.padEnd(5)} (expected ${spec.expect.padEnd(4)}) ${passed}/${rows.length} rounds as expected`);
  for (const row of rows.slice(0, 1)) {
    for (const note of row.notes) console.log(`    ${note}`);
    for (const problem of row.problems) console.log(`    ! ${problem}`);
  }
}
const failed = results.filter(row => !row.passed);
const pageErrorRows = results.filter(row => row.pageErrors.length > 0);
if (results.length > 0) console.log(`Scroll APIs logged: ${results[0].wrapped.join(", ")}`);
console.log(`\nReader control: ${results.length} runs, ${failed.length} not as expected, ${errors.length} harness errors, ${pageErrorRows.length} runs with page errors. Report: ${reportPath}`);
if (errors.length > 0) for (const error of errors) console.log(`  harness ${error.case} round ${error.round}: ${error.error}`);
if (failed.length > 0 || errors.length > 0 || pageErrorRows.length > 0) process.exitCode = 1;
