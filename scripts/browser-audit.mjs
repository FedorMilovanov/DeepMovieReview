import { assertOwnedDevToolsVersion, parseDevToolsActivePort } from "./lib/audit-devtools.mjs";
import { hiddenInteractiveNodes } from "./lib/hidden-interactive.mjs";
import { expectedDocument404Log } from "./lib/browser-audit-exceptions.mjs";
import { failureMessage, workflowError } from "./lib/audit-report.mjs";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const outDir = resolve(process.env.BROWSER_AUDIT_DIR ?? "browser-audit");
const chromeBinary = findChrome();
const profileRoot = resolve(process.env.BROWSER_AUDIT_PROFILE_DIR ?? tmpdir());
mkdirSync(profileRoot, { recursive: true });
const profileDir = mkdtempSync(join(profileRoot, "dmr-chrome-profile-"));
let ownedEndpoint;

mkdirSync(outDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function findChrome() {
  const configured = process.env.CHROME_BIN?.trim();
  if (configured) {
    if (!existsSync(configured)) throw new Error("CHROME_BIN does not exist: " + configured);
    return configured;
  }

  const binaryNames = process.platform === "win32"
    ? ["chrome.exe", "msedge.exe", "chromium.exe"]
    : ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
  const lookupCommand = process.platform === "win32" ? "where.exe" : "which";

  for (const binary of binaryNames) {
    const lookup = spawnSync(lookupCommand, [binary], { encoding: "utf8" });
    const firstMatch = lookup.stdout?.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
    if (lookup.status === 0 && firstMatch) return firstMatch;
  }

  if (process.platform === "win32") {
    const candidates = [
      process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
      process.env["PROGRAMFILES(X86)"] && join(process.env["PROGRAMFILES(X86)"], "Microsoft", "Edge", "Application", "msedge.exe"),
      process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
    ].filter(Boolean);
    const fallback = candidates.find((candidate) => existsSync(candidate));
    if (fallback) return fallback;
  }

  throw new Error("No Chrome/Chromium binary is available on this runner.");
}

async function waitForOwnedEndpoint() {
  const deadline = Date.now() + 40000;
  let lastError;
  while (Date.now() < deadline) {
    if (chromeSpawnError) throw chromeSpawnError;
    if (chrome.exitCode !== null || chrome.signalCode !== null) {
      throw new Error(`Owned Chrome exited before debugger readiness: ${chrome.exitCode}/${chrome.signalCode}; ${chromeStderr}`);
    }
    try {
      const endpoint = parseDevToolsActivePort(readFileSync(join(profileDir, "DevToolsActivePort"), "utf8"));
      const response = await fetch(endpoint.base + "/json/version", { signal: AbortSignal.timeout(1500) });
      if (!response.ok) throw new Error(`Chrome version status ${response.status}`);
      assertOwnedDevToolsVersion(await response.json(), endpoint);
      return endpoint;
    } catch (error) { lastError = error; }
    await sleep(250);
  }
  throw new Error(`Owned Chrome DevTools did not become ready: ${lastError?.message}`);
}

const chrome = spawn(
  chromeBinary,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profileDir,
    "--window-size=1440,1000",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

let chromeStderr = "", chromeSpawnError;
chrome.on("error", error => { chromeSpawnError = error; });
chrome.stderr.on("data", (chunk) => {
  chromeStderr = (chromeStderr + String(chunk)).slice(-12000);
});

const checks = [];
// Every optional-video (.mp4) request the page makes, tagged with the Save-Data
// scenario that was active when it was sent. Ambient media is a courtesy: a
// reader who asked to save data must get posters and zero media requests.
const ambientMediaRequests = [];
let ambientMediaScenario = "untagged";
const browserErrors = [];
const networkErrors = [];
const expectedNetworkErrors = [];
const expectedBrowserErrors = [];
const livingFrameMeasurements = {};
let socket;

function record(name, passed, details = undefined) {
  checks.push({ name, passed, details });
}

function assertCheck(name, condition, details = undefined) {
  record(name, Boolean(condition), details);
}

try {
  ownedEndpoint = await waitForOwnedEndpoint();
  const debuggingBase = ownedEndpoint.base;
  const targetResponse = await fetch(debuggingBase + "/json/new?about:blank", { method: "PUT" });
  if (!targetResponse.ok) throw new Error("Could not create a browser target.");
  const target = await targetResponse.json();

  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, rejectPromise) => {
    socket.addEventListener("open", resolvePromise, { once: true });
    socket.addEventListener("error", rejectPromise, { once: true });
  });

  let nextId = 1;
  const pending = new Map();

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id && pending.has(message.id)) {
      const { resolve: resolvePending, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message ?? "CDP command failed"));
      else resolvePending(message.result ?? {});
      return;
    }

    if (message.method === "Network.requestWillBeSent" && /\.mp4(\?|$)/.test(message.params?.request?.url ?? "")) {
      ambientMediaRequests.push({ url: message.params.request.url, scenario: ambientMediaScenario });
    }
    if (message.method === "Network.responseReceived" && message.params?.response?.status >= 400) {
      networkErrors.push({
        status: message.params.response.status,
        url: message.params.response.url,
        type: message.params.type,
        requestId: message.params.requestId,
      });
    }

    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params?.exceptionDetails;
      browserErrors.push({
        type: "exception",
        text: details?.exception?.description ?? details?.text ?? "Runtime exception",
        url: details?.url,
        lineNumber: details?.lineNumber,
        columnNumber: details?.columnNumber,
        stack: details?.stackTrace?.callFrames?.map((frame) => ({
          functionName: frame.functionName,
          url: frame.url,
          lineNumber: frame.lineNumber,
          columnNumber: frame.columnNumber,
        })),
      });
    }
    if (message.method === "Log.entryAdded" && message.params?.entry?.level === "error") {
      browserErrors.push({
        type: "log",
        text: message.params.entry.text ?? "Browser log error",
        source: message.params.entry.source,
        url: message.params.entry.url,
        requestId: message.params.entry.networkRequestId,
      });
    }
    if (message.method === "Runtime.consoleAPICalled" && message.params?.type === "error") {
      browserErrors.push({
        type: "console",
        text: (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? "").join(" "),
      });
    }
  });

  function send(method, params = {}) {
    const id = nextId;
    nextId += 1;
    return new Promise((resolvePending, reject) => {
      pending.set(id, { resolve: resolvePending, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function pressTab(shift = false) {
    const keyEvent = { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9, modifiers: shift ? 8 : 0 };
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...keyEvent });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...keyEvent });
  }

  async function pressEnter() {
    const keyEvent = {
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    };
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...keyEvent });
    await send("Input.dispatchKeyEvent", {
      type: "char",
      text: "\r",
      unmodifiedText: "\r",
      ...keyEvent,
    });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...keyEvent });
  }

  async function typeAscii(text) {
    for (const character of text) {
      const upper = character.toUpperCase();
      const virtualKeyCode = upper.codePointAt(0);
      const keyEvent = {
        key: character,
        code: `Key${upper}`,
        windowsVirtualKeyCode: virtualKeyCode,
        nativeVirtualKeyCode: virtualKeyCode,
      };
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...keyEvent });
      await send("Input.dispatchKeyEvent", {
        type: "char",
        text: character,
        unmodifiedText: character,
        ...keyEvent,
      });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...keyEvent });
    }
  }

  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        "Runtime.evaluate failed"
      );
    }
    return result.result?.value;
  }

  async function waitForDocumentReady() {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const ready = await evaluate("document.readyState === 'complete'");
      if (ready) {
        await sleep(500);
        return;
      }
      await sleep(100);
    }
    throw new Error("Document did not reach readyState=complete.");
  }

  async function waitForPath(pathname) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const currentPath = await evaluate("window.location.pathname");
      if (currentPath === pathname) {
        await sleep(250);
        return;
      }
      await sleep(50);
    }
    throw new Error("Navigation did not reach " + pathname + ".");
  }

  async function waitForSelector(selector, attempts = 100) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const found = await evaluate("Boolean(document.querySelector(" + JSON.stringify(selector) + "))");
      if (found) {
        await sleep(120);
        return;
      }
      await sleep(50);
    }
    throw new Error("Selector did not become ready: " + selector);
  }

  async function waitForExpression(expression, attempts = 120, delayMs = 50) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const value = await evaluate(expression);
      if (value) return value;
      await sleep(delayMs);
    }
    throw new Error("Expression did not become truthy: " + expression);
  }

  async function navigate(
    pathname,
    width,
    height,
    reducedMotion = false,
    forcedColors = false,
    deviceScaleFactor = 1,
  ) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor,
      mobile: width < 600,
    });
    await send("Emulation.setEmulatedMedia", {
      features: [
        {
          name: "prefers-reduced-motion",
          value: reducedMotion ? "reduce" : "no-preference",
        },
        {
          name: "forced-colors",
          value: forcedColors ? "active" : "none",
        },
      ],
    });
    await send("Page.navigate", { url: baseUrl + pathname });
    await waitForDocumentReady();
  }

  async function capture(name, fullPage = false) {
    let params = { format: "png", fromSurface: true };
    if (fullPage) {
      const metrics = await send("Page.getLayoutMetrics");
      const size = metrics.cssContentSize ?? metrics.contentSize;
      if (size?.width && size?.height) {
        params = {
          ...params,
          captureBeyondViewport: true,
          clip: {
            x: 0,
            y: 0,
            width: Math.min(size.width, 1800),
            height: Math.min(size.height, 14000),
            scale: 1,
          },
        };
      }
    }
    const screenshot = await send("Page.captureScreenshot", params);
    writeFileSync(resolve(outDir, name + ".png"), Buffer.from(screenshot.data, "base64"));
  }

  async function inspectNoHorizontalOverflow(label) {
    const geometry = JSON.parse(await evaluate(
      "JSON.stringify({" +
        "scrollWidth: document.documentElement.scrollWidth," +
        "clientWidth: document.documentElement.clientWidth" +
      "})"
    ));
    assertCheck(
      label + ": no horizontal overflow",
      geometry.scrollWidth <= geometry.clientWidth + 1,
      geometry,
    );
  }

  async function inspectMinimumTargetSize(label, selector, minimum = 24) {
    const result = JSON.parse(await evaluate(
      "JSON.stringify((() => {" +
        "const minimum=" + JSON.stringify(minimum) + ";" +
        "const nodes=[...document.querySelectorAll(" + JSON.stringify(selector) + ")];" +
        "const visible=nodes.filter((node) => { const s=getComputedStyle(node); const r=node.getBoundingClientRect(); return s.display!=='none' && s.visibility!=='hidden' && r.width>0 && r.height>0; });" +
        "const undersized=visible.map((node) => { const r=node.getBoundingClientRect(); return {text:(node.textContent||'').trim().slice(0,80),width:r.width,height:r.height}; }).filter((r) => r.width < minimum || r.height < minimum);" +
        "return {count: visible.length, undersized};" +
      "})())"
    ));
    assertCheck(label + ": controls meet 24px minimum target size", result.count > 0 && result.undersized.length === 0, result);
  }

  async function inspectBasic(label) {
    const summary = JSON.parse(await evaluate(
      "JSON.stringify({" +
        "title: document.title," +
        "lang: document.documentElement.lang," +
        "bodyLength: document.body.innerText.trim().length," +
        "h1Count: document.querySelectorAll('h1').length," +
        "duplicateIds: (() => { const ids=[...document.querySelectorAll('[id]')].map(n=>n.id); return ids.filter((id,i)=>ids.indexOf(id)!==i); })()," +
        "hiddenInteractive: (" + hiddenInteractiveNodes.toString() + ")(document).length," +
        "errorOverlay: Boolean(document.querySelector('[data-nextjs-dialog], nextjs-portal [data-nextjs-dialog]'))" +
      "})"
    ));

    assertCheck(label + ": meaningful content", summary.bodyLength > 300, summary.bodyLength);
    assertCheck(label + ": exactly one H1", summary.h1Count === 1, summary.h1Count);
    assertCheck(label + ": html lang", summary.lang === "ru", summary.lang);
    assertCheck(label + ": no duplicate IDs", summary.duplicateIds.length === 0, summary.duplicateIds);
    assertCheck(label + ": no interactive descendants hidden from AT", summary.hiddenInteractive === 0, summary.hiddenInteractive);
    assertCheck(label + ": no Next error overlay", !summary.errorOverlay, summary.errorOverlay);

    const ax = await send("Accessibility.getFullAXTree");
    const roles = (ax.nodes ?? []).map((node) => node.role?.value).filter(Boolean);
    assertCheck(label + ": accessibility tree root", roles.includes("RootWebArea"));
    assertCheck(label + ": accessibility headings", roles.includes("heading"));
    assertCheck(label + ": accessibility links", roles.includes("link"));
    return { summary, roles };
  }

  async function inspectNoindex(label) {
    const robots = await evaluate("document.querySelector('meta[name=\\\"robots\\\"]')?.content ?? ''");
    const directives = String(robots)
      .toLowerCase()
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    assertCheck(label + ": robots noindex", directives.includes("noindex"), robots);
  }

  async function inspectNotFound(pathname, width, height, label, deviceScaleFactor = 1) {
    const networkStart = networkErrors.length;
    const browserErrorStart = browserErrors.length;

    await navigate(pathname, width, height, false, false, deviceScaleFactor);
    await inspectBasic(label);
    await inspectNoindex(label);
    await inspectNoHorizontalOverflow(label);
    await inspectMinimumTargetSize(label, ".heroActions a");

    const state = JSON.parse(await evaluate(
      "JSON.stringify({" +
        "marker: document.querySelector('.sectionIndex')?.textContent?.trim()," +
        "home: Boolean(document.querySelector('.heroActions a[href=\\\"/\\\"]'))," +
        "films: Boolean(document.querySelector('.heroActions a[href=\\\"/films\\\"]'))," +
        "filmMedia: document.querySelectorAll('[data-film-transition-media]').length," +
        "filmRows: document.querySelectorAll('.filmRow').length" +
      "})"
    ));
    assertCheck(
      label + ": canonical 404 marker is visible",
      state.marker?.toLocaleLowerCase("ru-RU") === "404 / не найдено",
      state,
    );
    assertCheck(label + ": recovery links target home and film index", state.home && state.films, state);
    assertCheck(label + ": no film content leaks through the boundary", state.filmMedia === 0 && state.filmRows === 0, state);

    const networkDelta = networkErrors.slice(networkStart);
    const expectedPath = new URL(pathname, baseUrl).pathname;
    const onlyExpectedDocument404 =
      networkDelta.length === 0 ||
      networkDelta.every((entry) => {
        try {
          return entry.status === 404 &&
            entry.type === "Document" &&
            new URL(entry.url).pathname === expectedPath;
        } catch {
          return false;
        }
      });
    assertCheck(label + ": only the expected 404 document may fail HTTP", onlyExpectedDocument404, networkDelta);
    if (onlyExpectedDocument404 && networkDelta.length > 0) {
      expectedNetworkErrors.push(...networkDelta);
      networkErrors.splice(networkStart, networkDelta.length);
    }
    const browserDelta = browserErrors.slice(browserErrorStart);
    const expectedLogs = onlyExpectedDocument404
      ? browserDelta.filter((entry) => expectedDocument404Log(entry, networkDelta, expectedPath)) : [];
    const unexpected = browserDelta.filter((entry) => !expectedLogs.includes(entry));
    expectedBrowserErrors.push(...expectedLogs);
    browserErrors.splice(browserErrorStart, browserDelta.length, ...unexpected);
    assertCheck(label + ": no console/runtime errors", unexpected.length === 0, unexpected);
  }

  await send("Page.enable");
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Accessibility.enable");

  await navigate("/", 1440, 1000);
  await inspectBasic("home desktop");

  const finePointerAvailable = await evaluate(
    "matchMedia('(hover: hover) and (pointer: fine)').matches"
  );
  if (finePointerAvailable) {
    await evaluate(
      "(() => { const n=document.querySelector('.heroCopy'); if(!n) return false; const r=n.getBoundingClientRect(); n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+20,clientY:r.top+20})); return true; })()"
    );
    await sleep(100);
    const plainCursorState = JSON.parse(await evaluate(
      "JSON.stringify((() => { const n=document.querySelector('.heroCopy'); const lens=document.querySelector('[data-moral-lens-cursor]'); return {cursor:n?getComputedStyle(n).cursor:null,lensVisible:lens?.dataset.visible??null,lensState:lens?.dataset.state??null}; })())"
    ));
    assertCheck(
      "home moral lens: ordinary copy keeps the native cursor",
      plainCursorState.cursor !== "none" && plainCursorState.lensVisible !== "true" && plainCursorState.lensState === "default",
      plainCursorState,
    );

    await evaluate(
      "(() => { const n=document.querySelector('[data-lens-cursor=\"examine\"]'); if(!n) return false; const r=n.getBoundingClientRect(); n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+r.width/2,clientY:r.top+r.height/2})); return true; })()"
    );
    await sleep(100);
    const instrumentCursorState = JSON.parse(await evaluate(
      "JSON.stringify((() => { const n=document.querySelector('[data-lens-cursor=\"examine\"]'); const lens=document.querySelector('[data-moral-lens-cursor]'); return {cursor:n?getComputedStyle(n).cursor:null,lensVisible:lens?.dataset.visible??null,lensState:lens?.dataset.state??null}; })())"
    ));
    assertCheck(
      "home moral lens: instrument surface owns the custom cursor",
      instrumentCursorState.cursor === "none" && instrumentCursorState.lensVisible === "true" && instrumentCursorState.lensState === "examine",
      instrumentCursorState,
    );

    await evaluate(
      "(() => { const n=document.querySelector('.heroCopy'); if(!n) return false; const r=n.getBoundingClientRect(); n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:r.left+20,clientY:r.top+20})); return true; })()"
    );
    await sleep(100);
    const restoredCursorState = JSON.parse(await evaluate(
      "JSON.stringify((() => { const n=document.querySelector('.heroCopy'); const lens=document.querySelector('[data-moral-lens-cursor]'); return {cursor:n?getComputedStyle(n).cursor:null,lensVisible:lens?.dataset.visible??null,lensState:lens?.dataset.state??null}; })())"
    ));
    assertCheck(
      "home moral lens: leaving an instrument restores native cursor behavior",
      restoredCursorState.cursor !== "none" && restoredCursorState.lensVisible !== "true" && restoredCursorState.lensState === "default",
      restoredCursorState,
    );
  } else {
    record("home moral lens: fine pointer unavailable in audit browser", true);
  }

  const workbenchState = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const root=document.querySelector('[data-analysis-workbench]');" +
      "const tabs=root?[...root.querySelectorAll('[role=tab]')]:[];" +
      "return {exists:Boolean(root),tabs:tabs.length,selected:tabs.filter(t=>t.getAttribute('aria-selected')==='true').length,panel:Boolean(root?.querySelector('[role=tabpanel]')),mode:root?.querySelector('[data-workbench-mode]')?.dataset.workbenchMode};" +
    "})())"
  ));
  // The analysis workbench belongs to the prelaunch platform surface. Once the
  // featured film is published the homepage renders the film hero instead, so the
  // audit states which homepage it is looking at and checks that one: asserting a
  // component that is not on the page is how a real regression hides behind six
  // vacuous failures.
  if (workbenchState.exists) {
    assertCheck("home workbench: production demo exists", workbenchState.exists, workbenchState);
    assertCheck("home workbench: three semantic tabs", workbenchState.tabs === 3, workbenchState);
    assertCheck("home workbench: exactly one selected tab", workbenchState.selected === 1, workbenchState);
    assertCheck("home workbench: labelled tabpanel exists", workbenchState.panel, workbenchState);
    assertCheck("home workbench: autopsy is the initial mode", workbenchState.mode === "autopsy", workbenchState);
    await inspectMinimumTargetSize("home workbench tabs", "[data-analysis-workbench] [role=tab]");
    await inspectMinimumTargetSize("home workbench evidence anchors", "[data-analysis-workbench] [aria-label='Точки доказательств'] button");

    await evaluate("document.querySelector('[data-analysis-workbench] [role=tab]')?.focus()");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight" });
    await sleep(120);
    const workbenchKeyboard = JSON.parse(await evaluate(
      "JSON.stringify((() => {" +
        "const root=document.querySelector('[data-analysis-workbench]');" +
        "const tabs=[...root.querySelectorAll('[role=tab]')];" +
        "return {selected:tabs[1]?.getAttribute('aria-selected'),focused:document.activeElement===tabs[1],mode:root.querySelector('[data-workbench-mode]')?.dataset.workbenchMode};" +
      "})())"
    ));
    assertCheck("home workbench: ArrowRight activates relationship mode", workbenchKeyboard.selected === "true" && workbenchKeyboard.focused && workbenchKeyboard.mode === "relationship", workbenchKeyboard);

    await evaluate("document.querySelectorAll('[data-analysis-workbench] [role=tab]')[2]?.click()");
    await waitForExpression("Boolean(document.querySelector('[data-analysis-workbench] [data-workbench-mode=decision]'))");
    const revealBefore = await evaluate("document.querySelector('[data-analysis-workbench] button[aria-expanded]')?.getAttribute('aria-expanded')");
    assertCheck("home workbench: later knowledge starts concealed", revealBefore === "false", revealBefore);
    await evaluate("document.querySelector('[data-analysis-workbench] button[aria-expanded]')?.click()");
    await waitForExpression("document.querySelector('[data-analysis-workbench] button[aria-expanded]')?.getAttribute('aria-expanded') === 'true'");
    await waitForExpression("Boolean(document.querySelector('[data-analysis-workbench] [data-state=later]'))");
    const revealAfter = JSON.parse(await evaluate(
      "JSON.stringify((() => { const root=document.querySelector('[data-analysis-workbench]'); const b=root.querySelector('button[aria-expanded]'); return {expanded:b?.getAttribute('aria-expanded'),later:Boolean(root.querySelector('[data-state=later]'))}; })())"
    ));
    assertCheck("home workbench: Knowledge Fog reveal exposes later facts", revealAfter.expanded === "true" && revealAfter.later, revealAfter);
    await capture("home-workbench", true);
  } else {
    // #152 replaced the intermediate film-hero home with the observatory: the
    // hero states the journal's thesis, sends the reader to the journal, and the
    // analysed material (six lenses) follows it.
    const publishedHome = JSON.parse(await evaluate(
      "JSON.stringify((() => {" +
        "const hero=document.querySelector('.observatoryHero');" +
        "const title=document.querySelector('#hero-title')?.textContent?.trim() ?? '';" +
        "const cta=document.querySelector('.observatoryCta');" +
        "const journal=document.querySelector('#films');" +
        "const card=document.querySelector('#films a.filmRow[href^=\"/films/\"]');" +
        "const lenses=document.querySelector('.sixLenses');" +
        "return {hero:Boolean(hero),title,cta:cta?.getAttribute('href') ?? null,journal:Boolean(journal)," +
        "cardHref:card?.getAttribute('href') ?? null,cardCopy:card?.innerText?.trim() ?? '',lenses:Boolean(lenses)," +
        "lensesAfterHero:Boolean(hero&&lenses&&(hero.compareDocumentPosition(lenses)&Node.DOCUMENT_POSITION_FOLLOWING))};" +
      "})())"
    ));
    assertCheck("published home: the observatory hero replaces the prelaunch workbench", publishedHome.hero && !workbenchState.exists, publishedHome);
    assertCheck("published home: the hero states the journal thesis", publishedHome.title.length > 0, publishedHome);
    assertCheck("published home: the hero sends the reader to the journal", publishedHome.cta === "#films" && publishedHome.journal, publishedHome);
    assertCheck(
      "published home: the journal opens the film page",
      /^\/films\/[a-z0-9-]+$/.test(publishedHome.cardHref ?? "") && /опубликовано/i.test(publishedHome.cardCopy),
      publishedHome,
    );
    assertCheck("published home: the analysed material follows the hero", publishedHome.lensesAfterHero, publishedHome);
  }

  // The lens stage that snapped with display:none is gone: the home renders the
  // six lenses as static cards, so every one must be laid out and readable.
  const lensBoard = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const cards=[...document.querySelectorAll('.sixLenses .sixLensCard')];" +
      "return {count:cards.length," +
      "titled:cards.filter(card=>card.querySelector('.sixLensTitle')?.textContent?.trim() && card.querySelector('.sixLensQuestion')?.textContent?.trim()).length," +
      "laidOut:cards.filter(card=>{const rect=card.getBoundingClientRect();return rect.width>0&&rect.height>0;}).length};" +
    "})())"
  ));
  assertCheck("home lenses: six static lens cards, each with a title and a question", lensBoard.count === 6 && lensBoard.titled === 6 && lensBoard.laidOut === 6, lensBoard);
  if (workbenchState.exists) await capture("home-workbench", true);
  await capture("home-desktop", true);

  await navigate("/", 390, 844);
  await inspectBasic("home mobile");
  await inspectNoHorizontalOverflow("home mobile");

  await evaluate("document.querySelector('.menuButton')?.click()");
  await waitForExpression("document.querySelector('.menuButton')?.getAttribute('aria-expanded') === 'true'");
  const mobileMenuOpened = JSON.parse(await evaluate(
    "JSON.stringify((() => { const button=document.querySelector('.menuButton'); const menu=document.querySelector('#site-menu'); return {expanded:button?.getAttribute('aria-expanded'),inert:menu?.inert??null,open:menu?.dataset.open??null}; })())"
  ));
  assertCheck(
    "home mobile menu: disclosure opens and becomes interactive",
    mobileMenuOpened.expanded === "true" && mobileMenuOpened.inert === false && mobileMenuOpened.open === "true",
    mobileMenuOpened,
  );
  // The menu's in-page destination is the journal anchor (/#films); the old
  // #lenses shortcut disappeared with the lens-stage home.
  await evaluate("document.querySelector('#site-menu a[href=\"/#films\"]')?.click()");
  await waitForExpression("window.location.hash === '#films'");
  await waitForExpression("document.querySelector('.menuButton')?.getAttribute('aria-expanded') === 'false'");
  await waitForExpression("document.activeElement === document.getElementById('films')");
  const mobileMenuAfterHashNavigation = JSON.parse(await evaluate(
    "JSON.stringify((() => { const button=document.querySelector('.menuButton'); const menu=document.querySelector('#site-menu'); return {hash:location.hash,expanded:button?.getAttribute('aria-expanded'),inert:menu?.inert??null,open:menu?.dataset.open??null,focusAtTarget:document.activeElement===document.getElementById('films')}; })())"
  ));
  assertCheck(
    "home mobile menu: same-route hash navigation closes the disclosure and focuses the target",
    mobileMenuAfterHashNavigation.hash === "#films" &&
      mobileMenuAfterHashNavigation.expanded === "false" &&
      mobileMenuAfterHashNavigation.inert === true &&
      mobileMenuAfterHashNavigation.open === null &&
      mobileMenuAfterHashNavigation.focusAtTarget === true,
    mobileMenuAfterHashNavigation,
  );
  if (workbenchState.exists) {
    await inspectMinimumTargetSize("home mobile workbench tabs", "[data-analysis-workbench] [role=tab]");
    await inspectMinimumTargetSize("home mobile workbench evidence controls", "[data-analysis-workbench] [aria-label='Точки доказательств'] button");
  }
  const autopsyDefinitionOverlap = await evaluate(
    "[...document.querySelectorAll('.autopsyGrid > div')].some((row) => {" +
      "const term=row.querySelector('dt'); const value=row.querySelector('dd');" +
      "if(!term||!value) return false;" +
      "const a=term.getBoundingClientRect(); const b=value.getBoundingClientRect();" +
      "return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;" +
    "})"
  );
  // The autopsy grid belongs to the workbench; without it the check has nothing to
  // measure, and a vacuous pass is worse than saying so.
  if (workbenchState.exists) {
    assertCheck("home mobile: autopsy labels do not overlap values", !autopsyDefinitionOverlap);
  }
  await capture("home-mobile", true);

  await navigate("/", 1280, 900, false, true);
  await inspectBasic("home forced colors");
  const forcedColorsActive = await evaluate("matchMedia('(forced-colors: active)').matches");
  assertCheck("forced colors: browser media emulation active", forcedColorsActive);
  await capture("home-forced-colors", false);

  // A 1440px-wide display at 200% browser zoom exposes roughly a 720 CSS-pixel
  // layout viewport while device pixels double. This catches zoom/reflow failures
  // without relying on browser UI automation outside the DevTools protocol.
  await navigate("/", 720, 500, false, false, 2);
  await inspectBasic("home zoom 200");
  await inspectNoHorizontalOverflow("home zoom 200");
  await capture("home-zoom-200", true);

  await navigate("/", 1280, 900, true);
  await inspectBasic("home reduced motion");
  // The runtime applies the OS preference after hydration; read the settled
  // attribute instead of the provider's initial false.
  await waitForExpression("document.documentElement.dataset.reducedMotion === 'true'");
  const homeReducedSettled = JSON.parse(await evaluate(
    "JSON.stringify((() => { const media=matchMedia('(prefers-reduced-motion: reduce)').matches;" +
      "const lens=document.querySelector('.sixLenses .sixLensCard');" +
      "const durations=lens?getComputedStyle(lens).transitionDuration.split(',').map((value)=>parseFloat(value)||0):[];" +
      "return {media,dataset:document.documentElement.dataset.reducedMotion,lensDurations:durations};})())"
  ));
  assertCheck("home reduced motion: media preference is active", homeReducedSettled.media && homeReducedSettled.dataset === "true", homeReducedSettled);
  // The lens stage became six static cards; their hover transitions must still
  // collapse to nothing when the OS asks for reduced motion.
  assertCheck("home reduced motion: lens card transitions are disabled", homeReducedSettled.lensDurations.length > 0 && homeReducedSettled.lensDurations.every((value) => value <= 0.00001), homeReducedSettled);
  if (workbenchState.exists) {
    await evaluate("document.querySelectorAll('[data-analysis-workbench] [role=tab]')[2]?.click()");
    await waitForExpression("Boolean(document.querySelector('[data-analysis-workbench] [data-knowledge-veil]'))");
    const veilDurations = JSON.parse(await evaluate(
      "JSON.stringify(getComputedStyle(document.querySelector('[data-analysis-workbench] [data-knowledge-veil]')).transitionDuration.split(',').map((value)=>parseFloat(value)||0))"
    ));
    assertCheck("home reduced motion: Knowledge Fog transition is disabled", veilDurations.length > 0 && veilDurations.every((value) => value <= 0.00001), veilDurations);
  }
  await capture("home-reduced-motion", false);

  // Save-Data: the experience provider owns one decision for every ambient
  // loop (hero depth video, cover reel, brand emblem). With the Network
  // Information API reporting saveData the homepage must attach no video
  // source and send no .mp4 request, even with the reel scrolled into view;
  // the same page without the flag is the positive control, so a silently
  // broken loop cannot pass as "saved data".
  const saveDataScript = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: "Object.defineProperty(navigator,'connection',{configurable:true,value:Object.assign(new EventTarget(),{saveData:true,effectiveType:'4g',downlink:10,rtt:50})});",
  });
  ambientMediaScenario = "save-data";
  await navigate("/", 1280, 900);
  // Settle without throwing: an older build never writes the attribute, and
  // that must surface as failed checks below, not as an aborted audit.
  const saveDataSettled = await waitForExpression("document.documentElement.dataset.dataSaver === 'true'", 60).catch(() => false);
  await evaluate("document.getElementById('films')?.scrollIntoView({block:'start',behavior:'instant'})");
  await sleep(1500);
  const saveDataHome = JSON.parse(await evaluate(
    "JSON.stringify((() => ({dataSaver:document.documentElement.dataset.dataSaver,heroMotion:document.querySelector('.observatoryHero')?.getAttribute('data-motion') ?? null," +
      "videos:document.querySelectorAll('video').length,videosWithSource:[...document.querySelectorAll('video')].filter((video)=>video.getAttribute('src')).length," +
      "posters:document.querySelectorAll('.observatoryPicture img, .coverReelPoster img').length}))())"
  ));
  const saveDataRequests = ambientMediaRequests.filter((entry) => entry.scenario === "save-data");
  assertCheck("home save-data: the provider reads the connection and reports data saver", Boolean(saveDataSettled) && saveDataHome.dataSaver === "true", saveDataHome);
  assertCheck("home save-data: no video element carries a source", saveDataHome.videos > 0 && saveDataHome.videosWithSource === 0, saveDataHome);
  assertCheck("home save-data: the hero stays on its still plate", saveDataHome.heroMotion === "off" && saveDataHome.posters > 0, saveDataHome);
  assertCheck("home save-data: zero .mp4 requests with the reel in view", saveDataRequests.length === 0, saveDataRequests);
  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: saveDataScript.identifier });

  // Hydrated draft layer (shape-(1) preview fix): the reel's nav edges must be
  // recomputed when cards arrive after hydration. With two cards on a 1280px
  // track the reel overflows, so "next" must be enabled without any resize or
  // scroll event; a disabled arrow over an overflowing track is the regression.
  const reelEdges = JSON.parse(await evaluate(
    "JSON.stringify((() => {const t=document.querySelector('.coverReelTrack');const n=document.querySelector('.coverReelNav button[aria-label=\"Следующая обложка\"]');" +
      "return {cards:t?t.querySelectorAll('li').length:0,clientWidth:t?.clientWidth,scrollWidth:t?.scrollWidth,nextDisabled:n?n.disabled:null};})())"
  ));
  const reelOverflows = reelEdges.cards >= 2 && reelEdges.scrollWidth > reelEdges.clientWidth + 4;
  assertCheck("home cover reel: next arrow is enabled once the hydrated track overflows", !reelOverflows || reelEdges.nextDisabled === false, reelEdges);

  // Positive control: the same homepage without Save-Data still attaches the
  // hero loop, otherwise the zero above would also hold for a dead feature.
  ambientMediaScenario = "full-data";
  await navigate("/", 1280, 900);
  // The control deliberately does not read the data-saver attribute: it must
  // pass on any build whose hero loop works, so that the four checks above
  // are the only ones that distinguish a fixed build from a leaking one.
  const fullDataSettled = await waitForExpression(
    "[...document.querySelectorAll('video.heroDepthVideo')].some((video)=>video.getAttribute('src'))", 80,
  ).catch(() => false);
  const fullDataHome = JSON.parse(await evaluate(
    "JSON.stringify((() => ({dataSaver:document.documentElement.dataset.dataSaver,heroMotion:document.querySelector('.observatoryHero')?.getAttribute('data-motion') ?? null," +
      "heroWithSource:[...document.querySelectorAll('video.heroDepthVideo')].filter((video)=>video.getAttribute('src')).length}))())"
  ));
  const fullDataRequests = ambientMediaRequests.filter((entry) => entry.scenario === "full-data");
  assertCheck("home full data (control): the hero loop attaches its source and requests media", Boolean(fullDataSettled) && fullDataHome.heroMotion === "on" && fullDataHome.heroWithSource > 0 && fullDataRequests.length > 0, { ...fullDataHome, requests: fullDataRequests.length });
  ambientMediaScenario = "untagged";

  await navigate("/labs/living-frame", 1280, 900);
  await inspectBasic("living frame desktop");
  await inspectNoindex("living frame desktop");
  const livingVariantCount = await evaluate("document.querySelectorAll('[data-living-frame-variant]').length");
  assertCheck("living frame: three comparison variants exist", livingVariantCount === 3, livingVariantCount);
  const livingDefaultVariant = await evaluate("document.querySelector('[data-living-frame-rd]')?.dataset.effectiveVariant");
  assertCheck("living frame: segmented planes are the default comparison path", livingDefaultVariant === "B", livingDefaultVariant);

  await evaluate("document.querySelector('[data-living-frame-rd] [data-variant]')?.scrollIntoView({block:'center'})");
  await sleep(200);
  const livingFrameBounds = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const r=document.querySelector('[data-living-frame-rd] [data-variant]')?.getBoundingClientRect();" +
      "return r ? {left:r.left,top:r.top,width:r.width,height:r.height} : null;" +
    "})())"
  ));
  assertCheck("living frame: comparison frame has measurable geometry", Boolean(livingFrameBounds?.width && livingFrameBounds?.height), livingFrameBounds);

  if (livingFrameBounds) {
    for (let index = 0; index < 8; index += 1) {
      const x = livingFrameBounds.left + livingFrameBounds.width * (0.25 + (index % 4) * 0.16);
      const y = livingFrameBounds.top + livingFrameBounds.height * (0.34 + (index % 3) * 0.12);
      await evaluate(
        "(() => {" +
          "const n=document.querySelector('[data-living-frame-rd] [data-variant]');" +
          "if(!n) return false;" +
          "n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:" + x + ",clientY:" + y + "}));" +
          "return true;" +
        "})()"
      );
      await sleep(35);
    }
  }

  await evaluate("document.querySelector('[data-run-living-frame-benchmark]')?.click()");
  await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === true");
  await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === false", 180, 100);
  const livingB = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-metric=\"B\"]'); return n ? {" +
      "frameP95:n.dataset.frameP95===''?null:Number(n.dataset.frameP95),frameSamples:Number(n.dataset.frameSamples)," +
      "pointerP95:n.dataset.pointerP95===''?null:Number(n.dataset.pointerP95),textureBytes:Number(n.dataset.textureBytes)" +
    "} : null; })())"
  ));
  livingFrameMeasurements.B = livingB;
  assertCheck("living frame B: active benchmark produced frame samples", livingB?.frameP95 > 0 && livingB?.frameSamples > 0, livingB);
  assertCheck("living frame B: pointer-to-render latency was measured", livingB?.pointerP95 > 0, livingB);
  assertCheck("living frame B: segmented planes require no GPU texture working set", livingB?.textureBytes === 0, livingB);
  await evaluate("document.querySelector('[data-run-living-frame-benchmark]')?.click()");
  await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === true");
  const repeatPending = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-metric=\"B\"]'); return n ? {" +
      "frameP95:n.dataset.frameP95,frameSamples:Number(n.dataset.frameSamples)" +
    "} : null; })())"
  ));
  assertCheck("living frame B: a new run clears the previous frame measurement", repeatPending?.frameP95 === "" && repeatPending?.frameSamples === 0, repeatPending);
  await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === false", 180, 100);
  const repeatFinished = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-metric=\"B\"]'); return n ? {" +
      "frameP95:Number(n.dataset.frameP95),frameSamples:Number(n.dataset.frameSamples)" +
    "} : null; })())"
  ));
  assertCheck("living frame B: a new run records its own frame samples", repeatFinished?.frameP95 > 0 && repeatFinished?.frameSamples > 0, repeatFinished);
  await capture("living-frame-b-planes", true);

  await evaluate("document.querySelector('[data-living-frame-variant=\"A\"]')?.click()");
  await waitForExpression("document.querySelector('[data-living-frame-rd]')?.dataset.effectiveVariant === 'A'");
  await waitForExpression("document.querySelector('[data-gpu-status]')?.dataset.gpuStatus !== 'detecting'", 160, 100);
  const livingGpuStatus = await evaluate("document.querySelector('[data-gpu-status]')?.dataset.gpuStatus");
  assertCheck("living frame A: GPU depth-mesh path initializes in audit Chrome", livingGpuStatus === "active", livingGpuStatus);

  await evaluate("document.querySelector('[data-gpu-status]')?.scrollIntoView({block:'center'})");
  await sleep(200);
  const gpuFrameBounds = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const r=document.querySelector('[data-gpu-status]')?.getBoundingClientRect();" +
      "return r ? {left:r.left,top:r.top,width:r.width,height:r.height} : null;" +
    "})())"
  ));
  if (gpuFrameBounds && livingGpuStatus === "active") {
    for (let index = 0; index < 8; index += 1) {
      const x = gpuFrameBounds.left + gpuFrameBounds.width * (0.28 + (index % 4) * 0.14);
      const y = gpuFrameBounds.top + gpuFrameBounds.height * (0.36 + (index % 3) * 0.1);
      await evaluate(
        "(() => {" +
          "const n=document.querySelector('[data-gpu-status]');" +
          "if(!n) return false;" +
          "n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:" + x + ",clientY:" + y + "}));" +
          "return true;" +
        "})()"
      );
      await sleep(45);
    }

    await evaluate("document.querySelector('[data-run-living-frame-benchmark]')?.click()");
    await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === true");
    await waitForExpression("document.querySelector('[data-run-living-frame-benchmark]')?.disabled === false", 180, 100);
  }

  const livingA = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-metric=\"A\"]'); return n ? {" +
      "frameP95:n.dataset.frameP95===''?null:Number(n.dataset.frameP95),frameSamples:Number(n.dataset.frameSamples)," +
      "pointerP95:n.dataset.pointerP95===''?null:Number(n.dataset.pointerP95)," +
      "textureBytes:Number(n.dataset.textureBytes)" +
    "} : null; })())"
  ));
  livingFrameMeasurements.A = livingA;
  assertCheck("living frame A: active benchmark produced frame samples", livingA?.frameP95 > 0 && livingA?.frameSamples > 0, livingA);
  assertCheck("living frame A: pointer-to-render latency was measured", livingA?.pointerP95 > 0, livingA);
  assertCheck("living frame A: modeled procedural texture working set is bounded", livingA?.textureBytes === 465664, livingA);

  await capture("living-frame-a-normal", true);
  await evaluate("document.querySelector('[aria-pressed=\"false\"]." + "depthToggle" + "')");
  const depthButtonClicked = await evaluate(
    "(() => { const buttons=[...document.querySelectorAll('button')]; const b=buttons.find(x=>x.textContent?.includes('Inspect depth')); if(!b) return false; b.click(); return true; })()"
  );
  assertCheck("living frame A: depth inspection control is available", depthButtonClicked);
  await sleep(300);
  await capture("living-frame-a-depth-mesh", true);

  await evaluate("document.querySelector('[data-living-frame-variant=\"C\"]')?.click()");
  await waitForExpression("document.querySelector('[data-living-frame-rd]')?.dataset.effectiveVariant === 'C'");
  const liteHasCanvas = await evaluate("Boolean(document.querySelector('[data-living-frame-rd] canvas'))");
  assertCheck("living frame C: Lite path has no canvas", !liteHasCanvas);
  await evaluate("document.querySelector('[data-run-living-frame-benchmark]')?.click()");
  await sleep(100);
  const livingC = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-metric=\"C\"]'); return n ? {" +
      "frameP95:Number(n.dataset.frameP95),pointerP95:Number(n.dataset.pointerP95),textureBytes:Number(n.dataset.textureBytes)" +
    "} : null; })())"
  ));
  livingFrameMeasurements.C = livingC;
  assertCheck("living frame C: static path reports zero animation frame cost", livingC?.frameP95 === 0, livingC);
  assertCheck("living frame C: static path reports zero pointer animation latency", livingC?.pointerP95 === 0, livingC);
  await capture("living-frame-c-lite", true);

  await navigate("/labs/living-frame", 390, 844);
  await inspectBasic("living frame mobile");
  const livingMobileOverflow = await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth");
  assertCheck("living frame mobile: no horizontal overflow", livingMobileOverflow);
  const livingMobileGeometry = JSON.parse(await evaluate(
    "JSON.stringify((() => { const r=document.querySelector('[data-living-frame-rd] [data-variant]')?.getBoundingClientRect(); return r ? {width:r.width,height:r.height} : null; })())"
  ));
  assertCheck("living frame mobile: frame recomposes taller than desktop cinema ratio", livingMobileGeometry?.height / livingMobileGeometry?.width > 0.6, livingMobileGeometry);
  await capture("living-frame-mobile", true);

  await navigate("/labs/living-frame", 1280, 900, true);
  await evaluate("document.querySelector('[data-living-frame-variant=\"A\"]')?.click()");
  await sleep(250);
  const reducedLivingState = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-living-frame-rd]'); return n ? {" +
      "selected:n.dataset.selectedVariant,effective:n.dataset.effectiveVariant,reduced:n.dataset.reducedMotion,canvas:Boolean(n.querySelector('canvas'))" +
    "} : null; })())"
  ));
  assertCheck("living frame reduced motion: A may remain selected but effective path is C", reducedLivingState?.selected === "A" && reducedLivingState?.effective === "C", reducedLivingState);
  assertCheck("living frame reduced motion: no GPU canvas remains active", reducedLivingState?.canvas === false, reducedLivingState);
  await capture("living-frame-reduced-motion", false);

  async function inspectIndexMediaSeparation(label) {
    const layout = JSON.parse(await evaluate(`JSON.stringify((() => {
      const rows = [...document.querySelectorAll('.filmRow')];
      const overlaps = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 &&
        a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const failures = rows.flatMap(row => {
        const media = row.querySelector('.filmMediaFrameIndex');
        const texts = [row.querySelector('.filmRowTitle'), row.querySelector('.filmRowMeta')];
        // A film without cover art renders no media frame; nothing to separate.
        if (!media) return texts.some(node => !node) ? ['missing title/status'] : [];
        if (texts.some(node => !node)) return ['missing title/status'];
        const box = media.getBoundingClientRect();
        return texts.filter(node => overlaps(box, node.getBoundingClientRect()))
          .map(node => ({title: row.querySelector('.filmRowTitle').textContent, part: node.className,
            mediaWidth: box.width, textLeft: node.getBoundingClientRect().left, mediaRight: box.right}));
      });
      return {rows: rows.length, failures};
    })())`));
    assertCheck(label + ": cover never overlaps title or status", layout.rows > 0 && layout.failures.length === 0, layout);
  }

  await navigate("/films", 1280, 900);
  await inspectBasic("film index desktop");
  await inspectNoHorizontalOverflow("film index desktop");
  await inspectIndexMediaSeparation("film index desktop");

  const filmIndexInitial = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "input: Boolean(document.querySelector('#film-filter[type=search]'))," +
      "label: document.querySelector('label[for=\\\"film-filter\\\"]')?.textContent?.trim()," +
      "live: document.querySelector('.filmFilterCount')?.getAttribute('aria-live')," +
      "count: document.querySelectorAll('.filmRow').length" +
    "})"
  ));
  assertCheck("film index filter: labelled search control exists", filmIndexInitial.input && filmIndexInitial.label === "Поиск по индексу", filmIndexInitial);
  assertCheck("film index filter: result count is a polite live region", filmIndexInitial.live === "polite", filmIndexInitial);
  assertCheck("film index filter: initial SSR list is populated", filmIndexInitial.count > 1, filmIndexInitial);

  await evaluate("document.querySelector('#film-filter')?.focus()");
  await typeAscii("truman");
  await sleep(120);
  const filmIndexTypedState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "value: document.querySelector('#film-filter')?.value," +
      "activeId: document.activeElement?.id," +
      "rows: document.querySelectorAll('.filmRow').length" +
    "})"
  ));
  assertCheck("film index filter: keyboard input reaches the search control", filmIndexTypedState.value === "truman", filmIndexTypedState);
  await waitForExpression("document.querySelectorAll('.filmRow').length === 1");
  const filmIndexFiltered = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "value: document.querySelector('#film-filter')?.value," +
      "focused: document.activeElement?.id === 'film-filter'," +
      "rows: document.querySelectorAll('.filmRow').length," +
      "title: document.querySelector('.filmRowTitle strong')?.textContent?.trim()," +
      "href: document.querySelector('.filmRow')?.getAttribute('href')," +
      "count: document.querySelector('.filmFilterCount')?.textContent?.trim()" +
    "})"
  ));
  assertCheck(
    "film index filter: typing narrows the rendered list without losing focus",
    filmIndexFiltered.value === "truman" &&
      filmIndexFiltered.focused &&
      filmIndexFiltered.rows === 1 &&
      filmIndexFiltered.title === "Шоу Трумана" &&
      filmIndexFiltered.href === "/films/the-truman-show" &&
      filmIndexFiltered.count === `Показано 1 из ${filmIndexInitial.count}`,
    filmIndexFiltered,
  );

  await evaluate("document.querySelector('#film-filter')?.select()");
  await typeAscii("zzzzzz");
  await waitForExpression("document.querySelectorAll('.filmRow').length === 0");
  const filmIndexEmpty = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "rows: document.querySelectorAll('.filmRow').length," +
      "empty: document.querySelector('.filmList + .fixtureNotice')?.textContent?.trim()," +
      "count: document.querySelector('.filmFilterCount')?.textContent?.trim()" +
    "})"
  ));
  assertCheck(
    "film index filter: unmatched query exposes the empty state and zero count",
    filmIndexEmpty.rows === 0 &&
      filmIndexEmpty.empty === "Ничего не найдено. Попробуйте другое название." &&
      filmIndexEmpty.count === `Показано 0 из ${filmIndexInitial.count}`,
    filmIndexEmpty,
  );

  await evaluate("document.querySelector('#film-filter')?.select()");
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  await waitForExpression(`document.querySelectorAll('.filmRow').length === ${filmIndexInitial.count}`);
  const filmIndexRestored = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "value: document.querySelector('#film-filter')?.value," +
      "rows: document.querySelectorAll('.filmRow').length," +
      "empty: Boolean(document.querySelector('.filmList + .fixtureNotice'))" +
    "})"
  ));
  assertCheck(
    "film index filter: clearing the query restores the complete list",
    filmIndexRestored.value === "" &&
      filmIndexRestored.rows === filmIndexInitial.count &&
      filmIndexRestored.empty === false,
    filmIndexRestored,
  );
  await capture("film-index-desktop", true);

  await navigate("/films", 390, 844);
  await inspectBasic("film index mobile");
  await inspectNoHorizontalOverflow("film index mobile");
  await inspectIndexMediaSeparation("film index mobile");
  await capture("film-index-mobile", true);

  await navigate("/films", 640, 450, false, false, 2);
  await inspectBasic("film index zoom 200");
  await inspectNoHorizontalOverflow("film index zoom 200");
  await inspectIndexMediaSeparation("film index zoom 200");
  await capture("film-index-zoom-200", true);

  // docs/90: FilmIndexFilter navigates with a plain Next Link, so the shared
  // media key lives on the film hero only and no route transition lifecycle
  // runs from the index. The audit asserts what the product does, not the
  // removed wiring: the row is a real link and the hero carries the key.
  await navigate("/films", 1280, 900);
  const indexRow = JSON.parse(await evaluate(
    "JSON.stringify((() => { const row=document.querySelector('.filmRow');" +
    "return {href:row?.getAttribute('href') ?? null,tag:row?.tagName ?? null," +
    "transitionKey:Boolean(row?.querySelector('[data-film-transition-media]'))};})())"
  ));
  assertCheck(
    "film navigation: the index row is a plain link to its film page",
    /^\/films\/[a-z0-9-]+$/.test(indexRow.href ?? "") && indexRow.transitionKey === false,
    indexRow,
  );
  await evaluate("document.querySelector('.filmRow')?.click()");
  await waitForPath("/films/pilot-film");
  await waitForSelector('[data-film-transition-media="pilot-film"].filmMediaFrameHero');
  const transitionTarget = await evaluate("Boolean(document.querySelector('[data-film-transition-media=\"pilot-film\"].filmMediaFrameHero'))");
  assertCheck("film navigation: the film hero carries the shared media key", transitionTarget);
  await inspectBasic("film shared media target");
  await capture("film-shared-transition-target", false);

  await navigate("/films", 1280, 900, true);
  await sleep(300);
  const reducedIndexState = await evaluate("document.documentElement.dataset.reducedMotion");
  assertCheck("film navigation reduced motion: system preference is active", reducedIndexState === "true", reducedIndexState);
  await evaluate("document.querySelector('.filmRow')?.click()");
  await sleep(80);
  const reducedTransitionActive = await evaluate("document.documentElement.dataset.routeTransition === 'active'");
  assertCheck("film navigation reduced motion: shared transition is bypassed", !reducedTransitionActive);
  await waitForPath("/films/pilot-film");
  await waitForSelector('[data-film-transition-media="pilot-film"].filmMediaFrameHero');

  await navigate("/methodology", 1280, 900);
  await inspectBasic("methodology desktop");
  await inspectNoHorizontalOverflow("methodology desktop");
  await capture("methodology-desktop", true);

  await navigate("/methodology", 390, 844);
  await inspectBasic("methodology mobile");
  await inspectNoHorizontalOverflow("methodology mobile");
  await capture("methodology-mobile", true);

  await navigate("/methodology", 640, 450, false, false, 2);
  await inspectBasic("methodology zoom 200");
  await inspectNoHorizontalOverflow("methodology zoom 200");
  await capture("methodology-zoom-200", true);

  await navigate("/labs/moral-lens", 1280, 900);
  await inspectBasic("moral lens lab desktop");
  await inspectNoindex("moral lens lab desktop");
  await inspectNoHorizontalOverflow("moral lens lab desktop");
  const moralLensState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "targets: document.querySelectorAll('[data-lens-mode]').length," +
      "pressed: document.querySelectorAll('[data-lens-mode][aria-pressed=\\\"true\\\"]').length," +
      "selected: document.querySelector('[data-lens-mode][aria-pressed=\\\"true\\\"]')?.dataset.lensMode" +
    "})"
  ));
  assertCheck("moral lens lab: four semantic targets", moralLensState.targets === 4, moralLensState);
  assertCheck("moral lens lab: exactly one selected target", moralLensState.pressed === 1 && moralLensState.selected === "EXAMINE", moralLensState);
  await inspectMinimumTargetSize("moral lens lab", "[data-lens-mode]");
  await evaluate("document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]')?.click()");
  await sleep(120);
  const moralLensSelection = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "pressed: document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]')?.getAttribute('aria-pressed')," +
      "header: document.body.innerText.includes('SELECTED / WEIGH')" +
    "})"
  ));
  assertCheck("moral lens lab: click updates selected semantic mode", moralLensSelection.pressed === "true" && moralLensSelection.header, moralLensSelection);
  await evaluate("document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]')?.scrollIntoView({block:'center'})");
  await sleep(120);
  const moralLensTargetBounds = JSON.parse(await evaluate(
    "JSON.stringify((() => { const n=document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]'); const r=n?.getBoundingClientRect(); return r ? {x:r.left+r.width/2,y:r.top+r.height/2} : null; })())"
  ));
  assertCheck("moral lens lab: WEIGH target has measurable geometry", Boolean(moralLensTargetBounds), moralLensTargetBounds);
  if (moralLensTargetBounds) {
    await evaluate(
      "(() => { const n=document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]'); if(!n) return false; n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:" +
        moralLensTargetBounds.x +
        ",clientY:" +
        moralLensTargetBounds.y +
        "})); return true; })()"
    );
  }
  await sleep(100);
  const moralLensPointer = JSON.parse(await evaluate(
    "JSON.stringify((() => { const label=document.querySelector('span[data-lens-label]'); const cursor=label?.parentElement; return {visible:cursor?.dataset.visible,mode:cursor?.dataset.mode,label:label?.textContent}; })())"
  ));
  assertCheck("moral lens lab: pointer handler exposes WEIGH instrument state", moralLensPointer.visible === "true" && moralLensPointer.mode === "weigh" && moralLensPointer.label === "WEIGH", moralLensPointer);
  await capture("moral-lens-lab-desktop", true);

  await navigate("/labs/moral-lens", 390, 844);
  await inspectBasic("moral lens lab mobile");
  await inspectNoHorizontalOverflow("moral lens lab mobile");
  await inspectMinimumTargetSize("moral lens lab mobile", "[data-lens-mode]");
  await capture("moral-lens-lab-mobile", true);

  await navigate("/labs/moral-lens", 640, 450, false, false, 2);
  await inspectBasic("moral lens lab zoom 200");
  await inspectNoHorizontalOverflow("moral lens lab zoom 200");
  await capture("moral-lens-lab-zoom-200", true);

  await navigate("/labs/moral-lens", 1280, 900, true);
  await inspectBasic("moral lens lab reduced motion");
  await inspectNoindex("moral lens lab reduced motion");
  await evaluate("document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]')?.scrollIntoView({block:'center'})");
  await sleep(120);
  const moralLensReducedTarget = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const target=document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]');" +
      "const label=document.querySelector('span[data-lens-label]');" +
      "const cursor=label?.parentElement;" +
      "const stage=cursor?.parentElement;" +
      "const tr=target?.getBoundingClientRect();" +
      "const sr=stage?.getBoundingClientRect();" +
      "return tr&&sr ? {clientX:tr.left+tr.width/2,clientY:tr.top+tr.height/2,expectedX:tr.left+tr.width/2-sr.left,expectedY:tr.top+tr.height/2-sr.top} : null;" +
    "})())"
  ));
  assertCheck("moral lens lab reduced motion: target geometry is measurable", Boolean(moralLensReducedTarget), moralLensReducedTarget);
  if (moralLensReducedTarget) {
    await evaluate(
      "(() => { const n=document.querySelector('[data-lens-mode=\\\"WEIGH\\\"]'); if(!n) return false; n.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:" +
        moralLensReducedTarget.clientX +
        ",clientY:" +
        moralLensReducedTarget.clientY +
        "})); return true; })()"
    );
  }
  await sleep(50);
  const moralLensReducedState = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const label=document.querySelector('span[data-lens-label]');" +
      "const cursor=label?.parentElement;" +
      "const match=cursor?.style.transform.match(/translate3d\\(([-\\d.]+)px,\\s*([-\\d.]+)px/);" +
      "return {media:matchMedia('(prefers-reduced-motion: reduce)').matches,visible:cursor?.dataset.visible,mode:cursor?.dataset.mode,x:match?Number(match[1]):null,y:match?Number(match[2]):null};" +
    "})())"
  ));
  assertCheck("moral lens lab reduced motion: media emulation is active", moralLensReducedState.media, moralLensReducedState);
  assertCheck(
    "moral lens lab reduced motion: cursor tracks target without inertia",
    moralLensReducedTarget &&
      moralLensReducedState.visible === "true" &&
      moralLensReducedState.mode === "weigh" &&
      Math.abs(moralLensReducedState.x - moralLensReducedTarget.expectedX) < 0.5 &&
      Math.abs(moralLensReducedState.y - moralLensReducedTarget.expectedY) < 0.5,
    { target: moralLensReducedTarget, state: moralLensReducedState },
  );
  await capture("moral-lens-lab-reduced-motion", true);

  await navigate("/labs/narrative-permission", 1280, 900);
  await inspectBasic("narrative permission lab desktop");
  await inspectNoindex("narrative permission lab desktop");
  await inspectNoHorizontalOverflow("narrative permission lab desktop");
  const permissionState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "buttons: document.querySelectorAll('nav[aria-label=\\\"Fixture behaviors\\\"] button').length," +
      "pressed: document.querySelectorAll('nav[aria-label=\\\"Fixture behaviors\\\"] button[aria-pressed=\\\"true\\\"]').length" +
    "})"
  ));
  assertCheck("narrative permission lab: five fixture behaviors", permissionState.buttons === 5, permissionState);
  assertCheck("narrative permission lab: exactly one selected behavior", permissionState.pressed === 1, permissionState);
  await inspectMinimumTargetSize("narrative permission lab", "nav[aria-label=\"Fixture behaviors\"] button");
  await evaluate("document.querySelectorAll('nav[aria-label=\\\"Fixture behaviors\\\"] button')[1]?.click()");
  await sleep(120);
  const permissionSelection = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "pressed: document.querySelectorAll('nav[aria-label=\\\"Fixture behaviors\\\"] button')[1]?.getAttribute('aria-pressed')," +
      "heading: document.querySelector('article h3')?.textContent," +
      "activeState: document.querySelector('[data-active=\\\"true\\\"]')?.textContent" +
    "})"
  ));
  assertCheck("narrative permission lab: selection updates inspector and state", permissionSelection.pressed === "true" && permissionSelection.heading === "Emotionally absent parenting" && permissionSelection.activeState === "UNCHALLENGED", permissionSelection);
  await capture("narrative-permission-lab-desktop", true);

  await navigate("/labs/narrative-permission", 390, 844);
  await inspectBasic("narrative permission lab mobile");
  await inspectNoHorizontalOverflow("narrative permission lab mobile");
  await inspectMinimumTargetSize("narrative permission lab mobile", "nav[aria-label=\"Fixture behaviors\"] button");
  await capture("narrative-permission-lab-mobile", true);

  await navigate("/labs/narrative-permission", 640, 450, false, false, 2);
  await inspectBasic("narrative permission lab zoom 200");
  await inspectNoHorizontalOverflow("narrative permission lab zoom 200");
  await capture("narrative-permission-lab-zoom-200", true);

  await navigate("/labs/relationship-observatory", 1280, 900);
  await inspectBasic("relationship observatory lab desktop");
  await inspectNoindex("relationship observatory lab desktop");
  await inspectNoHorizontalOverflow("relationship observatory lab desktop");
  const relationshipState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "buttons: document.querySelectorAll('ol[aria-label=\\\"Relationship events\\\"] button').length," +
      "pressed: document.querySelectorAll('ol[aria-label=\\\"Relationship events\\\"] button[aria-pressed=\\\"true\\\"]').length," +
      "rows: document.querySelectorAll('[role=\\\"table\\\"] [role=\\\"row\\\"]').length" +
    "})"
  ));
  assertCheck("relationship observatory lab: five relationship events", relationshipState.buttons === 5, relationshipState);
  assertCheck("relationship observatory lab: exactly one selected event", relationshipState.pressed === 1, relationshipState);
  assertCheck("relationship observatory lab: semantic change table is complete", relationshipState.rows === 6, relationshipState);
  await inspectMinimumTargetSize("relationship observatory lab", "ol[aria-label=\"Relationship events\"] button");
  await evaluate("document.querySelectorAll('ol[aria-label=\\\"Relationship events\\\"] button')[3]?.click()");
  await sleep(120);
  const relationshipSelection = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "pressed: document.querySelectorAll('ol[aria-label=\\\"Relationship events\\\"] button')[3]?.getAttribute('aria-pressed')," +
      "heading: document.querySelector('article h3')?.textContent," +
      "tableLabel: document.querySelector('[role=\\\"table\\\"]')?.getAttribute('aria-label')" +
    "})"
  ));
  assertCheck("relationship observatory lab: selection updates event and table", relationshipSelection.pressed === "true" && relationshipSelection.heading === "Costly honesty" && relationshipSelection.tableLabel?.includes("Costly honesty"), relationshipSelection);
  await capture("relationship-observatory-lab-desktop", true);

  await navigate("/labs/relationship-observatory", 390, 844);
  await inspectBasic("relationship observatory lab mobile");
  await inspectNoHorizontalOverflow("relationship observatory lab mobile");
  await inspectMinimumTargetSize("relationship observatory lab mobile", "ol[aria-label=\"Relationship events\"] button");
  await capture("relationship-observatory-lab-mobile", true);

  await navigate("/labs/relationship-observatory", 640, 450, false, false, 2);
  await inspectBasic("relationship observatory lab zoom 200");
  await inspectNoHorizontalOverflow("relationship observatory lab zoom 200");
  await capture("relationship-observatory-lab-zoom-200", true);

  await navigate("/labs/six-lenses", 1280, 900);
  const six = await inspectBasic("six lenses");
  await inspectNoindex("six lenses");
  await inspectNoHorizontalOverflow("six lenses");
  const tabState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "tablists: document.querySelectorAll('[role=tablist]').length," +
      "tabs: document.querySelectorAll('[role=tab]').length," +
      "selected: document.querySelectorAll('[role=tab][aria-selected=\"true\"]').length," +
      "roving: [...document.querySelectorAll('[role=tab]')].filter(t => t.tabIndex === 0).length," +
      "panelLabelled: (() => { const p=document.querySelector('[role=tabpanel]'); const t=document.querySelector('[role=tab][aria-selected=\"true\"]'); return Boolean(p && t && p.getAttribute('aria-labelledby') === t.id); })()" +
    "})"
  ));
  assertCheck("six lenses: one tablist", tabState.tablists === 1, tabState);
  assertCheck("six lenses: six tabs", tabState.tabs === 6, tabState);
  assertCheck("six lenses: one selected tab", tabState.selected === 1, tabState);
  assertCheck("six lenses: roving tabindex", tabState.roving === 1, tabState);
  assertCheck("six lenses: tabpanel labelled by selected tab", tabState.panelLabelled, tabState);
  assertCheck("six lenses: tabs in AX tree", six.roles.filter((role) => role === "tab").length >= 6);
  await inspectMinimumTargetSize("six lenses", "[role=tab]");
  await evaluate("document.querySelectorAll('[role=tab]')[0].focus()");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight" });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight" });
  await sleep(250);
  const keyboardAdvanced = await evaluate(
    "document.querySelectorAll('[role=tab]')[1].getAttribute('aria-selected') === 'true' && document.activeElement === document.querySelectorAll('[role=tab]')[1]"
  );
  assertCheck("six lenses: ArrowRight activates and focuses next tab", keyboardAdvanced);
  await capture("six-lenses", true);

  for (const [label, width, height, scale] of [
    ["six lenses mobile", 390, 844, 1],
    ["six lenses zoom 200", 640, 450, 2],
  ]) {
    await navigate("/labs/six-lenses", width, height, false, false, scale);
    await inspectBasic(label);
    await inspectNoHorizontalOverflow(label);
    await inspectMinimumTargetSize(label, "[role=tab]");
    await evaluate("document.querySelector('[role=tab]')?.focus()");
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "End", code: "End" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "End", code: "End" });
    await sleep(250);
    const lastTab = JSON.parse(await evaluate(`JSON.stringify((() => {
      const tabs = [...document.querySelectorAll('[role=tab]')];
      const last = tabs.at(-1), rail = document.querySelector('[role=tablist]');
      if (!last || !rail) return {visible:false};
      const tabBox = last.getBoundingClientRect(), railBox = rail.getBoundingClientRect();
      return {selected:last.getAttribute('aria-selected') === 'true', focused:document.activeElement === last,
        visible:tabBox.left >= railBox.left - 0.5 && tabBox.right <= railBox.right + 0.5,
        labelled:document.querySelector('[role=tabpanel]')?.getAttribute('aria-labelledby') === last.id};
    })())`));
    assertCheck(label + ": End exposes and activates the last lens", lastTab.selected && lastTab.focused && lastTab.visible && lastTab.labelled, lastTab);
    await capture(label.replaceAll(" ", "-"), true);
  }

  await navigate("/labs/scene-autopsy", 1280, 900);
  await inspectBasic("scene autopsy");
  await inspectNoindex("scene autopsy");
  const autopsyState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "buttons: document.querySelectorAll('[aria-label=\"Scene evidence anchors\"] button').length," +
      "pressed: document.querySelectorAll('[aria-label=\"Scene evidence anchors\"] button[aria-pressed=\"true\"]').length," +
      "visualButtons: document.querySelectorAll('[aria-hidden=\"true\"] button').length" +
    "})"
  ));
  assertCheck("scene autopsy: canonical evidence buttons present", autopsyState.buttons === 4, autopsyState);
  assertCheck("scene autopsy: one pressed evidence control", autopsyState.pressed === 1, autopsyState);
  assertCheck("scene autopsy: no hidden duplicate buttons", autopsyState.visualButtons === 0, autopsyState);
  await inspectMinimumTargetSize("scene autopsy", "[aria-label=\"Scene evidence anchors\"] button");
  await evaluate("document.querySelectorAll('[aria-label=\"Scene evidence anchors\"] button')[1]?.focus()");
  await pressEnter();
  await sleep(150);
  const autopsyKeyboardActivated = await evaluate(
    "document.querySelectorAll('[aria-label=\"Scene evidence anchors\"] button')[1]?.getAttribute('aria-pressed') === 'true' && document.activeElement === document.querySelectorAll('[aria-label=\"Scene evidence anchors\"] button')[1]"
  );
  assertCheck("scene autopsy: keyboard activates and preserves focus", autopsyKeyboardActivated);
  await capture("scene-autopsy", true);

  await navigate("/labs/scene-autopsy", 390, 844);
  await inspectBasic("scene autopsy mobile");
  await inspectNoHorizontalOverflow("scene autopsy mobile");
  await inspectMinimumTargetSize("scene autopsy mobile", "[aria-label=\"Scene evidence anchors\"] button");
  const autopsyMobileState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "buttons: document.querySelectorAll('[aria-label=\\\"Scene evidence anchors\\\"] button').length," +
      "pressed: document.querySelectorAll('[aria-label=\\\"Scene evidence anchors\\\"] button[aria-pressed=\\\"true\\\"]').length," +
      "inspector: Boolean(document.querySelector('#scene-evidence-inspector'))" +
    "})"
  ));
  assertCheck(
    "scene autopsy mobile: canonical controls and inspector survive reflow",
    autopsyMobileState.buttons === 4 && autopsyMobileState.pressed === 1 && autopsyMobileState.inspector,
    autopsyMobileState,
  );
  await capture("scene-autopsy-mobile", true);

  await navigate("/labs/scene-autopsy", 720, 500, false, false, 2);
  await inspectBasic("scene autopsy zoom 200");
  await inspectNoHorizontalOverflow("scene autopsy zoom 200");
  await inspectMinimumTargetSize("scene autopsy zoom 200", "[aria-label=\"Scene evidence anchors\"] button");
  await capture("scene-autopsy-zoom-200", true);

  await navigate("/films/pilot-film?spoilers=NONE", 1280, 900);
  await inspectBasic("film NONE");
  const noneLeaksMajor = await evaluate("document.body.innerText.includes('Evidence before conclusion.')");
  assertCheck("film NONE: MAJOR autopsy stays projected out", !noneLeaksMajor);

  await navigate("/films/pilot-film?spoilers=FULL", 1280, 900);
  await inspectBasic("film FULL");
  const fullHasMajor = await evaluate("document.body.innerText.includes('Evidence before conclusion.')");
  assertCheck("film FULL: MAJOR autopsy is visible", fullHasMajor);
  await capture("film-full", true);

  await navigate("/films/pilot-film?spoilers=FULL", 640, 450, false, false, 2);
  await inspectBasic("film zoom 200");
  await inspectNoHorizontalOverflow("film zoom 200");
  await capture("film-zoom-200", true);

  await navigate("/films/pilot-film?spoilers=FULL", 1280, 900, true);
  await sleep(500);
  const reducedMotionState = JSON.parse(await evaluate(
    "JSON.stringify({" +
      "media: matchMedia('(prefers-reduced-motion: reduce)').matches," +
      "dataset: document.documentElement.dataset.reducedMotion," +
      "mode: document.documentElement.dataset.motionPreference" +
    "})"
  ));
  assertCheck("reduced motion: browser media emulation active", reducedMotionState.media, reducedMotionState);
  assertCheck("reduced motion: experience runtime reflects system preference", reducedMotionState.dataset === "true", reducedMotionState);
  await capture("film-reduced-motion", false);

  await inspectNotFound("/films/not-a-film", 1280, 900, "not found desktop");
  await capture("not-found-desktop", true);

  await inspectNotFound("/films/not-a-film", 390, 844, "not found mobile");
  await capture("not-found-mobile", true);

  await inspectNotFound("/films/not-a-film", 640, 450, "not found zoom 200", 2);
  await capture("not-found-zoom-200", true);

  // Shared article tables: real content first; synthetic long input is isolated
  // below and never written into the film package or used as a visual baseline.
  for (const [width, height, reduced, scale, label] of [
    [1440, 1000, false, 1, "desktop"],
    [390, 844, false, 1, "mobile"],
    [640, 450, false, 2, "zoom-200"],
    [390, 844, true, 1, "reduced-motion"],
  ]) {
    await navigate("/films/the-truman-show/article?spoilers=full", width, height, reduced, false, scale);
    await inspectBasic(`article tables ${label}`);
    await inspectNoHorizontalOverflow(`article tables ${label}`);
    const tables = await evaluate(`(() => {
      const tables = [...document.querySelectorAll('.articleTable')];
      return tables.length >= 2 && tables.every(table => {
        const viewport = table.parentElement;
        const caption = document.getElementById(table.getAttribute('aria-labelledby'));
        return caption?.tagName === 'FIGCAPTION' && caption.textContent.trim()
          && viewport.getAttribute('aria-labelledby') === caption.id
          && viewport.getAttribute('role') === 'region' && viewport.tabIndex === 0
          && table.querySelector('th[scope="col"]') && table.querySelector('th[scope="row"]')
          && caption.parentElement === viewport.parentElement
          && !viewport.contains(caption);
      });
    })()`);
    assertCheck(`article tables ${label}: native headers, one external caption and named keyboard viewport`, tables);
    assertCheck(`article aside ${label}: labelled inline note, not a nested landmark`, await evaluate("Boolean(document.querySelector('.articleAside[role=note][aria-label]'))"));
    await evaluate("document.querySelector('.articleTableFigure').scrollIntoView({block:'center',behavior:'instant'})");
    await sleep(300);
    await capture(`article-tables-${label}`);
    const outlineValid = await evaluate(`(() => {
      const links = [...document.querySelectorAll('.articleOutline a')];
      return links.length > 0 && links.every(link => {
        const section = document.getElementById(link.hash.slice(1));
        return section?.matches('.articleSection')
          && document.getElementById(section.getAttribute('aria-labelledby'))?.tagName === 'H2';
      });
    })()`);
    assertCheck(`article navigation ${label}: every outline link names a rendered section`, outlineValid);
    await evaluate("document.querySelector('.readingOutlineTrigger').focus()");
    await pressEnter();
    await sleep(100);
    await evaluate("document.querySelector('.articleOutline a').focus()");
    await pressEnter();
    let anchorState;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      anchorState = JSON.parse(await evaluate(`JSON.stringify((() => {
        const link = document.querySelector('.articleOutline a');
        const section = document.getElementById(link.hash.slice(1));
        const heading = document.getElementById(section.getAttribute('aria-labelledby'));
        return { hashMatches: location.hash === link.hash, focusMatches: document.activeElement === heading,
          headingTop: heading.getBoundingClientRect().top,
          headerBottom: document.querySelector('.siteHeader').getBoundingClientRect().bottom,
          viewportHeight: innerHeight };
      })())`));
      if (anchorState.hashMatches && anchorState.focusMatches && anchorState.headingTop >= anchorState.headerBottom - 1
        && anchorState.headingTop < anchorState.viewportHeight) break;
      await sleep(100); // Wait for native smooth scrolling, do not disable motion.
    }
    assertCheck(`article navigation ${label}: Enter reaches heading below sticky header`,
      anchorState.hashMatches && anchorState.focusMatches && anchorState.headingTop >= anchorState.headerBottom - 1
        && anchorState.headingTop < anchorState.viewportHeight, anchorState);

    // Synthetic authoring stress: mutate only text, never styles or sizes.
    // Measure the element AND its reading container; the shell can clip overflow
    // without increasing document.scrollWidth. Restore each node afterwards.
    for (const selector of [
      '.articleOutline strong', '.articleModuleLink', '.articleAside p:last-child',
      '.articleMeasurement figcaption', '.articleSectionHead h2', '.articleParagraph',
    ]) {
      if (selector === '.articleOutline strong') {
        await evaluate("document.querySelector('.readingOutlineTrigger').focus()");
        await pressEnter();
        await sleep(100);
      }
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
      await sleep(100);
      const textState = JSON.parse(await evaluate(`JSON.stringify((() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        const node = [...element.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
        const original = node.textContent;
        node.textContent = 'LongReference'.repeat(40);
        const rect = element.getBoundingClientRect();
        const container = element.closest('.sectionShell, .readingOutlinePanel').getBoundingClientRect();
        return { original, width: rect.width, left: rect.left, right: rect.right,
          containerLeft: container.left, containerRight: container.right,
          overflow: element.scrollWidth - element.clientWidth };
      })())`));
      assertCheck(`article long text ${label}: ${selector} stays readable inside its column`,
        textState.width > 0 && textState.left >= textState.containerLeft - 1
          && textState.right <= textState.containerRight + 1 && textState.overflow <= 1,
        textState);
      if (label === "mobile") await capture(`article-text-stress-${selector.replaceAll(/[^a-zA-Z]/g, '')}`);
      await evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        [...element.childNodes].find(child => child.nodeType === Node.TEXT_NODE).textContent = ${JSON.stringify(textState.original)};
      })()`);
      if (selector === '.articleOutline strong') {
        await evaluate("document.querySelector('.readingOutlineTrigger').focus()");
        await pressEnter();
      }
    }

  }

  // Start in pointer modality: programmatic focus alone must not be mistaken
  // for keyboard focus. Tab traversal below establishes :focus-visible natively.
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, x: 1, y: 100, button: "left", clickCount: 1 });
  }

  // The measurement tables sit inside a native disclosure (#152); open the
  // containing <details> through its summary before stressing the columns.
  await evaluate(`(() => {
    for (const figure of document.querySelectorAll('.articleTableFigure')) {
      const details = figure.closest('details');
      if (details && !details.open) details.querySelector(':scope > summary')?.click();
    }
  })()`);
  await sleep(150);

  // Input stress, not CSS manipulation: a future caption with an unbroken token
  // and a long numeric cell must stay inside the article's reading column.
  await evaluate(`(() => {
    document.querySelector('.articleTableFigure figcaption').textContent = 'Caption-' + 'Long'.repeat(100);
    document.querySelector('.articleTable td:not(:last-child)').textContent = '1234567890'.repeat(30);
    document.querySelector('.articleTableViewport').focus();
  })()`);
  await pressTab(true);
  const leftViewport = await evaluate("document.activeElement !== document.querySelector('.articleTableViewport')");
  await pressTab();
  assertCheck("article tables stress: native Tab reaches viewport from preceding control", leftViewport && await evaluate("document.activeElement === document.querySelector('.articleTableViewport')"));
  const stressed = JSON.parse(await evaluate(`JSON.stringify((() => {
    const viewport = document.querySelector('.articleTableViewport');
    const caption = viewport.previousElementSibling;
    return { scrollable: viewport.scrollWidth > viewport.clientWidth,
      captionFits: caption.scrollWidth <= caption.clientWidth + 1,
      focused: document.activeElement === viewport,
      outline: getComputedStyle(viewport).outlineStyle };
  })())`));
  assertCheck("article tables stress: long caption wraps and numeric cell scrolls locally", stressed.scrollable && stressed.captionFits, stressed);
  assertCheck("article tables stress: keyboard focus is visible", stressed.focused && stressed.outline !== "none", stressed);
  await inspectNoHorizontalOverflow("article tables synthetic long input");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  await sleep(300);
  assertCheck("article tables stress: native ArrowRight scrolls focused viewport", await evaluate("document.querySelector('.articleTableViewport').scrollLeft > 0"));
  await capture("article-tables-synthetic-stress");
  await send("Emulation.setEmulatedMedia", { media: "print", features: [] });
  const printable = await evaluate(`(() => {
    const viewport = document.querySelector('.articleTableViewport');
    const cell = viewport.querySelector('td:not(:last-child)');
    return getComputedStyle(viewport).overflowX === 'visible'
      && getComputedStyle(cell).whiteSpace === 'normal'
      && getComputedStyle(cell).overflowWrap === 'anywhere';
  })()`);
  assertCheck("article tables print: viewport unclipped and long cells wrap", printable);
  await send("Emulation.setEmulatedMedia", { media: "", features: [] });

  /* ── Layout guarantees that a screenshot alone will not state ─────────── */

  // Print: the homepage reveals its sections with a view() timeline, which does
  // not advance on paper. Every section printing at the animation's start value
  // means a blank page in "save as PDF".
  // Order matters: navigate() resets emulated media, so print emulation has to
  // be applied after the document is there and re-evaluated.
  await navigate("/", 1440, 1000);
  await send("Emulation.setEmulatedMedia", { media: "print", features: [] });
  await evaluate("document.documentElement.offsetHeight");
  await sleep(300);
  const printState = JSON.parse(await evaluate(
    "JSON.stringify([...new Set([...document.querySelectorAll('main .sectionRule, main > section, main > div[id]')])]" +
      ".filter((el) => el.getBoundingClientRect().height > 0).slice(0, 12)" +
      ".map((el) => ({ cls: el.className, opacity: getComputedStyle(el).opacity, animation: getComputedStyle(el).animationName })))"
  ));
  assertCheck(
    "print: every section renders at full opacity",
    printState.length > 0 && printState.every((entry) => Number(entry.opacity) >= 0.99),
    printState.filter((entry) => Number(entry.opacity) < 0.99).slice(0, 4),
  );
  await send("Emulation.setEmulatedMedia", { media: "", features: [] });

  // Clipping: the shell is `overflow: clip`, so content wider than its column is
  // removed silently — no scrollbar, no console error, no broken screenshot.
  for (const [pathname, width, height, label] of [
    ["/", 390, 844, "home mobile"],
    ["/films/the-truman-show", 390, 844, "film mobile"],
    ["/films/the-truman-show", 768, 900, "film tablet"],
  ]) {
    await navigate(pathname, width, height);
    await sleep(400);
    const clipped = JSON.parse(await evaluate(
      "JSON.stringify((() => {" +
        "const clientW = document.documentElement.clientWidth;" +
        "const skip = /lfGrain|livingFrame|visuallyHidden|autopsyFrame|moral-lens-cursor/;" +
        "return [...document.querySelectorAll('main *')]" +
        "  .filter((el) => {" +
        "    const cs = getComputedStyle(el);" +
        "    if (skip.test(String(el.className))) return false;" +
        "    if (cs.position === 'fixed' || cs.display === 'none') return false;" +
        "    if (!['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX)) return false;" +
        // A locally scrollable, named and keyboard-focusable data table is not
        // clipped: its offscreen cells remain reachable. Do not exempt hidden
        // overflow, unnamed wrappers or non-semantic tables.
        "    if (['auto', 'scroll'].includes(cs.overflowX) && el.getAttribute('role') === 'region' && el.tabIndex === 0 && (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) && el.querySelector('table caption') && el.querySelector('th[scope=col]') && el.querySelector('th[scope=row]')) return false;" +
        "    if (el.tagName === 'LEGEND') return false;" +
        "    if (cs.clipPath && cs.clipPath.includes('inset(50%')) return false;" +
        "    if (el.getBoundingClientRect().width <= 1) return false;" +
        "    if (el.scrollWidth - el.clientWidth <= 2) return false;" +
        // Reachable-by-keyboard is not clipped: focus the last focusable child and
        // require the container to scroll it into view (native, no JS scrolling).
        "    const focusables = [...el.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex=\"-1\"])')]" +
        "      .filter((node) => node.getBoundingClientRect().width > 0);" +
        "    if (focusables.length) {" +
        "      const last = focusables[focusables.length - 1];" +
        "      last.focus();" +
        "      const item = last.getBoundingClientRect(), box = el.getBoundingClientRect();" +
        "      if (item.left >= box.left - 2 && item.right <= box.right + 2 && item.top >= box.top - 2) return false;" +
        "    }" +
        "    return true;" +
        "  })" +
        "  .slice(0, 5)" +
        "  .map((el) => ({ tag: el.tagName, cls: String(el.className), over: el.scrollWidth - el.clientWidth, text: (el.textContent || '').slice(0, 40) }));" +
      "})())"
    ));
    assertCheck(`${label}: nothing is clipped inside its own box`, clipped.length === 0, clipped);
  }

  // No scripting. A statically prerendered page has to arrive complete: the
  // document, not the client, is what a reader on a locked-down browser gets.
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  await send("Page.navigate", { url: baseUrl + "/" });
  await waitForDocumentReady();
  await sleep(600);
  const noScript = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const main = document.querySelector('main');" +
      "const h1 = document.querySelector('h1');" +
      "const sections = main ? [...main.querySelectorAll('section')] : [];" +
      "return {" +
      "  mainHeight: main ? Math.round(main.getBoundingClientRect().height) : 0," +
      "  h1Opacity: h1 ? Number(getComputedStyle(h1).opacity) : 0," +
      "  skeletons: document.querySelectorAll('.routeLoading').length," +
      "  hiddenSections: sections.filter((el) => Number(getComputedStyle(el).opacity) < 0.99).length" +
      "};" +
    "})())"
  ));
  await send("Emulation.setScriptExecutionDisabled", { value: false });
  assertCheck("no javascript: the page is served complete", noScript.mainHeight > 2000 && noScript.h1Opacity >= 0.99, noScript);
  assertCheck("no javascript: no loading placeholder is left behind", noScript.skeletons === 0, noScript);

  // A jump link must not park its target under the sticky header.
  await navigate("/", 1440, 1000);
  await send("Page.navigate", { url: baseUrl + "/#films" });
  await waitForDocumentReady();
  await sleep(1200);
  const anchorState = JSON.parse(await evaluate(
    "JSON.stringify((() => {" +
      "const target = document.querySelector('#films');" +
      "const header = document.querySelector('.siteHeader');" +
      "if (!target || !header) return { missing: true };" +
      "return { top: Math.round(target.getBoundingClientRect().top), headerHeight: Math.round(header.getBoundingClientRect().height) };" +
    "})())"
  ));
  assertCheck(
    "anchor: #films lands below the sticky header",
    !anchorState.missing && anchorState.top >= anchorState.headerHeight,
    anchorState,
  );

  assertCheck("browser network: no unexpected failed HTTP resources", networkErrors.length === 0, networkErrors);
  assertCheck("browser console/runtime: no errors", browserErrors.length === 0, browserErrors);
} catch (error) {
  record("browser audit execution", false, error instanceof Error ? error.stack ?? error.message : String(error));
} finally {
  const report = {
    baseUrl,
    chromeBinary,
    browserProcess: { pid: chrome.pid, profileDir, endpoint: ownedEndpoint },
    passed: checks.every((check) => check.passed),
    checks,
    browserErrors,
    networkErrors,
    expectedNetworkErrors,
    expectedBrowserErrors,
    livingFrameMeasurements,
    chromeStderr: chromeStderr.slice(-12000),
  };
  writeFileSync(resolve(outDir, "report.json"), JSON.stringify(report, null, 2));

  try {
    socket?.close();
  } catch {
    // Ignore close errors.
  }
  chrome.kill("SIGTERM");
  await sleep(200);
  if (chrome.exitCode === null && chrome.signalCode === null) {
    chrome.kill("SIGKILL");
    await sleep(200);
  }
  // Remove only our generated child profile, never the caller's parent.
  if (chrome.exitCode !== null || chrome.signalCode !== null) {
    rmSync(profileDir, { recursive: true, force: true });
  }

  const failed = checks.filter((check) => !check.passed);
  for (const check of checks) {
    console.log((check.passed ? "PASS " : "FAIL ") + check.name);
  }
  for (const check of failed) {
    const message = failureMessage(check);
    console.error(process.env.GITHUB_ACTIONS === "true" ? workflowError(message) : message);
  }
  if (failed.length > 0) {
    console.error("Browser audit failed with " + failed.length + " check(s).");
    process.exitCode = 1;
  }
}
