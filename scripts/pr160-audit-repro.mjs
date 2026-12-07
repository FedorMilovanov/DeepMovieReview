import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

export const ARTICLE_ROUTE = "/films/the-truman-show/article?spoilers=full";
export const CANONICAL_FULL_ROUTE = "/films/the-truman-show?spoilers=full";
export const HASH_ROUTE = `${CANONICAL_FULL_ROUTE}#truman-article-bonds`;
export function measureHtml(html) {
  if (typeof html !== "string") throw new TypeError("HTML must be a string");
  const utf8 = Buffer.from(html, "utf8");
  return {
    utf16CodeUnits: html.length,
    utf8Bytes: utf8.byteLength,
    gzipBytes: gzipSync(utf8).byteLength,
    sha256: createHash("sha256").update(utf8).digest("hex"),
  };
}

export function isVideoRequest(url) {
  try {
    return /\.mp4$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

export function summarizeObserverLifecycle(afterInput, afterMutation, stopInvoked = false) {
  return {
    stopInvoked,
    disconnectOnInput: afterInput.disconnects > 0,
    callbackAfterInput: afterMutation.callbacks > afterInput.callbacks,
    recordsAfterInput: afterMutation.records > afterInput.records,
    remainsActiveAfterInput:
      afterInput.disconnects === 0 && afterMutation.callbacks > afterInput.callbacks,
  };
}

export function assessBrowserContracts(evidence) {
  const videoRequests = evidence.saveData.videoRequests;
  const videoRequestCount = videoRequests.length;
  const videoBodyBytes = evidence.saveData.videoResponses.reduce((sum, response) => sum + response.bytes, 0);
  const dataSaverStatus = evidence.saveData.connection.saveData !== true
    ? "INCONCLUSIVE"
    : videoRequestCount === 0 ? "PASS" : "FAIL";
  const observerStatus = !evidence.readerObserver.stopInvoked
    ? "INCONCLUSIVE"
    : evidence.readerObserver.classification.remainsActiveAfterInput ? "FAIL" : "PASS";
  const initialFocus = evidence.focusProbe.initialDeepLink;
  const initialAlignmentErrorPx = initialFocus.afterHydration?.alignmentErrorPx;
  const initialFocusAligned = Boolean(
    initialFocus.afterHydration?.hash === "#truman-article-bonds" &&
    initialFocus.afterHydration?.active?.id === "truman-article-bonds" &&
    Number.isFinite(initialAlignmentErrorPx) &&
    Math.abs(initialAlignmentErrorPx) <= 2,
  );
  const initialFocusStatus = initialFocus.error ? "FAIL" : initialFocusAligned ? "PASS" : "FAIL";
  const keyboardProbe = evidence.focusProbe.afterKeyboardInput;
  const beforeKeyboardFocus = keyboardProbe.beforeHydration?.active;
  const afterKeyboardFocus = keyboardProbe.afterHydration?.active;
  const keyboardFocusAvailable = Boolean(
    keyboardProbe.keyboardTabs > 0 && beforeKeyboardFocus?.focusable &&
    typeof beforeKeyboardFocus.focusKey === "string" && typeof afterKeyboardFocus?.focusKey === "string",
  );
  const keyboardFocusChanged = keyboardFocusAvailable && beforeKeyboardFocus.focusKey !== afterKeyboardFocus.focusKey;
  const keyboardFocusStatus = keyboardProbe.error
    ? "FAIL"
    : !keyboardFocusAvailable ? "INCONCLUSIVE" : keyboardFocusChanged ? "FAIL" : "PASS";
  return [
    {
      id: "save-data-suppresses-homepage-video",
      status: dataSaverStatus,
      observedVideoRequestCount: videoRequestCount,
      observedVideoBodyBytes: videoBodyBytes,
      expectedVideoRequests: 0,
    },
    {
      id: "reader-anchor-stop-disconnects-mutation-observer",
      status: observerStatus,
      stopInvoked: evidence.readerObserver.stopInvoked,
      observerStillActive: evidence.readerObserver.classification.remainsActiveAfterInput,
    },
    {
      id: "deep-link-initial-focus-and-scroll-land-on-target",
      status: initialFocusStatus,
      activeTargetId: initialFocus.afterHydration?.active?.id ?? null,
      alignmentErrorPx: initialFocus.afterHydration?.alignmentErrorPx ?? null,
      tolerancePx: 2,
    },
    {
      id: "pre-hydration-keyboard-focus-is-preserved",
      status: keyboardFocusStatus,
      keyboardTabPresses: keyboardProbe.keyboardTabs,
      beforeFocusKey: beforeKeyboardFocus?.focusKey ?? null,
      afterFocusKey: afterKeyboardFocus?.focusKey ?? null,
      focusChanged: keyboardFocusChanged,
    },
  ];
}

export async function measureRoute(baseUrl, path) {
  const requestedUrl = new URL(path, baseUrl);
  const firstResponse = await fetch(requestedUrl, { redirect: "manual" });
  const location = firstResponse.headers.get("location");
  const redirected = firstResponse.status >= 300 && firstResponse.status < 400 && location;
  const response = redirected
    ? await fetch(new URL(location, requestedUrl), { redirect: "follow" })
    : firstResponse;
  const html = await response.text();
  return {
    requestedUrl: requestedUrl.href,
    firstStatus: firstResponse.status,
    location,
    finalStatus: response.status,
    finalUrl: response.url,
    contentEncoding: response.headers.get("content-encoding"),
    canonical: /<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?\s*>/i.exec(html)?.[1] ?? null,
    ...measureHtml(html),
  };
}

async function collectHttpEvidence() {
  const baselineUrl = process.env.BASELINE_URL ?? "http://127.0.0.1:3240";
  const candidateUrl = process.env.CANDIDATE_URL ?? "http://127.0.0.1:3243";
  const routes = [ARTICLE_ROUTE, CANONICAL_FULL_ROUTE, "/films/the-truman-show"];
  const collect = async (baseUrl) => Object.fromEntries(await Promise.all(
    routes.map(async (route) => [route, await measureRoute(baseUrl, route)]),
  ));
  return {
    probe: "http-payload",
    encodingNote: "fetch decompresses the HTTP response; gzipBytes is a local gzipSync estimate, not a wire-byte capture.",
    baselineUrl,
    candidateUrl,
    baselineRevision: process.env.BASELINE_SHA ?? null,
    candidateRevision: process.env.CANDIDATE_SHA ?? null,
    baseline: await collect(baselineUrl),
    candidate: await collect(candidateUrl),
  };
}

async function loadPlaywright() {
  const configured = process.env.PLAYWRIGHT_CORE_PATH;
  const specifier = configured
    ? (configured.startsWith("file:") ? configured : pathToFileURL(configured).href)
    : "playwright-core";
  const playwrightModule = await import(specifier);
  return playwrightModule.chromium ?? playwrightModule.default?.chromium;
}

function collectVideoResponses(page, tasks, responses) {
  const requests = new Map();
  page.on("request", (request) => {
    if (isVideoRequest(request.url())) {
      requests.set(request, {
        url: request.url(),
        state: "pending",
        status: null,
        bytes: 0,
        contentRange: null,
        contentLength: null,
      });
    }
  });
  page.on("requestfinished", (request) => {
    const record = requests.get(request);
    if (!record) return;
    tasks.push((async () => {
      const response = await request.response();
      const body = response ? await response.body() : Buffer.alloc(0);
      Object.assign(record, {
        state: "finished",
        status: response?.status() ?? null,
        bytes: body.byteLength,
        contentRange: response?.headers()["content-range"] ?? null,
        contentLength: response?.headers()["content-length"] ?? null,
      });
      responses.push(record);
    })());
  });
  page.on("requestfailed", (request) => {
    const record = requests.get(request);
    if (!record) return;
    record.state = "failed";
    record.failure = request.failure()?.errorText ?? null;
  });
  return requests;
}

async function collectSaveDataEvidence(browser, candidateUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true, effectiveType: "2g" },
    });
  });
  const page = await context.newPage();
  const tasks = [];
  const responses = [];
  const requests = collectVideoResponses(page, tasks, responses);
  try {
    await page.goto(new URL("/", candidateUrl).href, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(
      () => document.documentElement.dataset.experienceMode !== undefined,
      null,
      { timeout: 15000 },
    );
    await page.waitForSelector(".observatoryHero", { timeout: 10000 });
    const connection = await page.evaluate(() => ({
      saveData: navigator.connection?.saveData ?? null,
      effectiveType: navigator.connection?.effectiveType ?? null,
    }));
    await page.locator(".coverReel").scrollIntoViewIfNeeded({ timeout: 10000 });
    await page.waitForTimeout(1000);
    let stableTaskCount = 0;
    let previousTaskCount = -1;
    const settleDeadline = Date.now() + 5000;
    while (Date.now() < settleDeadline && stableTaskCount < 3) {
      await page.waitForTimeout(250);
      if (tasks.length === previousTaskCount) stableTaskCount += 1;
      else stableTaskCount = 0;
      previousTaskCount = tasks.length;
    }
    await Promise.allSettled([...tasks]);
    const videoRequests = [...requests.values()];
    return {
      connection,
      videoRequests,
      videoResponses: responses,
      totalResponseBodyBytes: responses.reduce((sum, item) => sum + item.bytes, 0),
      pendingVideoRequestCount: videoRequests.filter((item) => item.state === "pending").length,
      failedVideoRequestCount: videoRequests.filter((item) => item.state === "failed").length,
      note: "Network Information API was injected in Chromium; media requests and responses are browser-captured, not carrier-network measurements.",
    };
  } finally {
    await context.close();
  }
}

async function collectObserverEvidence(browser, candidateUrl) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    const NativeMutationObserver = window.MutationObserver;
    const requiredInputEvents = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"];
    const listenerRecords = new Map();
    const nativeAddEventListener = window.addEventListener.bind(window);
    const nativeRemoveEventListener = window.removeEventListener.bind(window);
    window.__pr160Observers = [];
    window.__pr160InputListeners = [];
    window.addEventListener = (type, listener, options) => {
      if (requiredInputEvents.includes(type) && listener) {
        let record = listenerRecords.get(listener);
        if (!record) {
          record = { added: [], removed: [], signature: String(listener).slice(0, 160) };
          listenerRecords.set(listener, record);
          window.__pr160InputListeners.push(record);
        }
        if (!record.added.includes(type)) record.added.push(type);
      }
      return nativeAddEventListener(type, listener, options);
    };
    window.removeEventListener = (type, listener, options) => {
      const record = listenerRecords.get(listener);
      if (record?.added.includes(type) && !record.removed.includes(type)) record.removed.push(type);
      return nativeRemoveEventListener(type, listener, options);
    };
    window.MutationObserver = class extends NativeMutationObserver {
      constructor(callback) {
        const record = { observes: [], disconnects: 0, callbacks: 0, records: 0 };
        super((records, observer) => {
          record.callbacks += 1;
          record.records += records.length;
          callback(records, observer);
        });
        this.__pr160Record = record;
        window.__pr160Observers.push(record);
      }
      observe(target, options) {
        this.__pr160Record.observes.push({ tag: target?.tagName ?? null, id: target?.id ?? "", options });
        return super.observe(target, options);
      }
      disconnect() {
        this.__pr160Record.disconnects += 1;
        return super.disconnect();
      }
    };
  });
  const page = await context.newPage();
  try {
    await page.goto(new URL(HASH_ROUTE, candidateUrl).href, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(() => document.documentElement.dataset.experienceMode !== undefined, null, { timeout: 15000 });
    await page.waitForFunction(
      () => window.__pr160Observers?.some((entry) => entry.observes.some(
        (item) => item.tag === "BODY" && item.options?.subtree === true,
      )),
      null,
      { timeout: 10000 },
    );
    const getAppObserver = () => page.evaluate(() => {
      const observer = window.__pr160Observers.find((entry) => entry.observes.some(
        (item) => item.tag === "BODY" && item.options?.subtree === true,
      ));
      return observer ? structuredClone(observer) : null;
    });
    const getInputStopLifecycle = () => page.evaluate(() => {
      const required = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"];
      const record = window.__pr160InputListeners.find((entry) => required.every((type) => entry.added.includes(type)));
      return record ? structuredClone(record) : null;
    });
    const beforeInput = await getAppObserver();
    const inputStopBefore = await getInputStopLifecycle();
    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(100);
    const afterInput = await getAppObserver();
    const inputStopAfter = await getInputStopLifecycle();
    const stopInvoked = Boolean(inputStopAfter && inputStopAfter.removed.length === 5);
    await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.dataset.pr160ObserverProbe = "true";
      document.body.append(probe);
    });
    await page.waitForTimeout(100);
    const afterMutation = await getAppObserver();
    return {
      beforeInput,
      inputStopBefore,
      afterInput,
      inputStopAfter,
      stopInvoked,
      afterMutation,
      classification: summarizeObserverLifecycle(afterInput, afterMutation, stopInvoked),
      probeConnected: await page.locator("[data-pr160-observer-probe]").count() === 1,
    };
  } finally {
    await context.close();
  }
}

async function focusRun(browser, label, baseUrl, route, delayMs, keyboardTabs) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__pr160FocusSnapshot = () => {
      const active = document.activeElement;
      const tag = active?.tagName ?? null;
      const id = active?.id ?? "";
      const className = typeof active?.className === "string" ? active.className : "";
      const text = active?.textContent?.trim().slice(0, 80) ?? "";
      const href = active?.getAttribute?.("href") ?? null;
      return {
        tag,
        id,
        className,
        text,
        href,
        focusKey: JSON.stringify([tag, id, className, text, href]),
        focusable: active instanceof HTMLElement && active.tabIndex >= 0,
        section: active?.closest?.("section.articleSection")?.id ?? null,
        rect: active?.getBoundingClientRect?.().toJSON?.() ?? null,
      };
    };
  });
  const scripts = [];
  await page.route("**/_next/static/**/*.js", async (routeHandler) => {
    scripts.push(routeHandler.request().url());
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    await routeHandler.continue();
  });
  try {
    await page.goto(new URL(route, baseUrl).href, { waitUntil: "commit", timeout: 30000 });
    await page.waitForSelector("#truman-article-bonds", { timeout: 20000 });
    await page.waitForFunction(() => document.styleSheets.length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(100);
    const pre = await page.evaluate(() => ({
      readyState: document.readyState,
      experienceMode: document.documentElement.dataset.experienceMode,
      hash: location.hash,
      scrollY,
    }));
    for (let index = 0; index < keyboardTabs; index += 1) await page.keyboard.press("Tab");
    const beforeHydration = await page.evaluate(() => ({
      readyState: document.readyState,
      experienceMode: document.documentElement.dataset.experienceMode,
      active: window.__pr160FocusSnapshot(),
      hash: location.hash,
      scrollY,
      targetTop: document.querySelector("#truman-article-bonds")?.getBoundingClientRect().top ?? null,
    }));
    await page.waitForFunction(() => document.documentElement.dataset.experienceMode !== undefined, null, { timeout: 20000 });
    await page.waitForTimeout(3000);
    const afterHydration = await page.evaluate(() => {
      const target = document.querySelector("#truman-article-bonds");
      const targetTop = target?.getBoundingClientRect().top ?? null;
      const expectedTop = target
        ? (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
          (parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0)
        : null;
      return {
        readyState: document.readyState,
        experienceMode: document.documentElement.dataset.experienceMode,
        active: window.__pr160FocusSnapshot(),
        hash: location.hash,
        scrollY,
        targetTop,
        expectedTop,
        alignmentErrorPx: targetTop === null || expectedTop === null ? null : targetTop - expectedTop,
      };
    });
    return { label, status: 200, scriptsSeen: scripts.length, keyboardTabs, pre, beforeHydration, afterHydration };
  } catch (error) {
    return { label, error: error.message, scriptsSeen: scripts.length };
  } finally {
    await context.close();
  }
}

async function collectBrowserEvidence() {
  const chromium = await loadPlaywright();
  if (!chromium) throw new Error("playwright-core did not export Chromium");
  const candidateUrl = process.env.CANDIDATE_URL ?? "http://127.0.0.1:3243";
  const baselineUrl = process.env.BASELINE_URL ?? "http://127.0.0.1:3240";
  const launchOptions = {
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  };
  if (process.env.CHROME_BIN) launchOptions.executablePath = process.env.CHROME_BIN;
  const browser = await chromium.launch(launchOptions);
  try {
    const evidence = {
      probe: "chromium-runtime",
      browserVersion: browser.version(),
      candidateUrl,
      baselineUrl,
      baselineRevision: process.env.BASELINE_SHA ?? null,
      candidateRevision: process.env.CANDIDATE_SHA ?? null,
      saveData: await collectSaveDataEvidence(browser, candidateUrl),
      readerObserver: await collectObserverEvidence(browser, candidateUrl),
      focusProbe: {
        scriptDelayMs: 1200,
        initialDeepLink: await focusRun(browser, "initial-deep-link", candidateUrl, HASH_ROUTE, 1200, 0),
        afterKeyboardInput: await focusRun(browser, "keyboard-interruption", candidateUrl, HASH_ROUTE, 1200, 3),
      },
      limitations: [
        "Save-Data is injected in Chromium's Network Information API; actual mobile carrier behavior was not tested.",
        "The 1.2s script delay is a controlled slow-hydration scenario, not a measurement of a carrier network.",
        "The candidate-only delayed-script focus probe is not a baseline comparison: the baseline canonical route does not render this article anchor.",
        "This does not replace WebKit, native iOS Safari, VoiceOver or a physical-device test.",
      ],
    };
    return { ...evidence, runtimeContractChecks: assessBrowserContracts(evidence) };
  } finally {
    await browser.close();
  }
}

async function main() {
  const mode = process.argv[2] ?? "--http";
  let result;
  if (mode === "--http") result = await collectHttpEvidence();
  else if (mode === "--browser" || mode === "--browser-check") result = await collectBrowserEvidence();
  else if (mode === "--all") {
    result = {
      http: await collectHttpEvidence(),
      browser: await collectBrowserEvidence(),
    };
  } else {
    throw new Error("Usage: node scripts/pr160-audit-repro.mjs [--http|--browser|--browser-check|--all]");
  }
  console.log(JSON.stringify(result, null, 2));
  if (mode === "--browser-check" && result.runtimeContractChecks.some((check) => check.status !== "PASS")) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.stack ?? error);
    process.exitCode = 1;
  });
}
