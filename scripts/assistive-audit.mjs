// Actual OS screen readers and installed Safari/Chrome. Never a virtual SR substitute.
import { chromiumExecutable } from "./lib/chromium-exe.mjs";
import assert from "node:assert/strict";
import { inspect } from "node:util";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { arch, platform, release } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { nvda, voiceOver, macOSActivate, MacOSApplications } from "@guidepup/guidepup";
import { firstTableCellSpoken, firstTableHeaderSpoken, isBareKeystrokeEcho, libraryDetectionRowSpeech, macKeyboardShortcut, nativeTableRoleSpeech, needsNamedTableRead, needsTableRowRead, observeNativeSpeechDuring, sceneSupportDisclosureCollapsed, sceneSupportDisclosureRole, sceneSupportDisclosureSpeech, settleNativeSpeech, typeVoiceOverQuery, validateVoiceOverSkipLink, voiceOverChooserSpeech, warmVoiceOver } from "./lib/assistive-commands.mjs";
import { safariDesktop } from "./lib/safari-desktop.mjs";
import { workflowError } from "./lib/audit-report.mjs";

assert.ok(["darwin", "win32"].includes(platform()), "Real AT requires macOS or Windows");
const mac = platform() === "darwin";
const reader = mac ? voiceOver : nvda;
const name = mac ? "safari-voiceover" : "chrome-nvda";
const directory = `at-report/${name}`;
mkdirSync(directory, { recursive: true });
const report = { revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  os: { platform: platform(), release: release(), arch: arch() }, results: [], failures: [] };
const evidence = { violations: [], incomplete: [], actions: [], screenshots: [] };
let browser, safari, page;
const scenarioStarted = performance.now();
let phase = "initializing";
function checkpoint(next, announce = false) {
  phase = next;
  report.phase = phase;
  report.elapsedMs = Math.round(performance.now() - scenarioStarted);
  if (report.activeAction) report.activeAction.elapsedMs = report.elapsedMs - report.activeAction.startedElapsedMs;
  writeFileSync(`${directory}/actual-at.json`, JSON.stringify(evidence, null, 2));
  writeFileSync(`${directory}/summary.json`, JSON.stringify(report, null, 2));
  if (announce) console.log(`::notice title=Actual AT phase::${name}: ${phase}`);
}
// The deadline only stops a scenario that never finishes; it is not an
// assertion. On this repository the VoiceOver scenario needs almost all of the
// old eight minutes — 423 s in a passing run (47626315928) against a 480 s
// deadline — so a slightly slower runner failed at "mobile evidence outcome",
// the last phase, with a real 481 s (47663388562). Twelve minutes keeps a hard
// stop and stops charging the job for the runner's variance; every spoken
// assertion below is unchanged, and the job timeout rises with it.
const deadline = setTimeout(() => {
  const message = `${name}: twelve-minute scenario deadline at ${phase}`;
  report.failures.push(message);
  report.results = [{ browser: name, version: report.browser?.version ?? "not-started", width: 0,
    route: "/films/the-truman-show?spoilers=full", state: "timeout", scope: "actual desktop OS", file: "actual-at.json" }];
  checkpoint(phase);
  console.error(workflowError(message));
  server.kill();
  process.exit(1);
}, 720000);
// Guidepup counts total attempts here: 0 never invokes the macOS delegate.
// One attempt avoids replaying mutating navigation while actually issuing it.
const speechOptions = { capture: "initial", timeout: 20000, retries: 1 };
// VoiceOver may announce a delayed group/help hint before the actual destination.
// Semantic assertions need the complete utterance, not only its initial fragment.
const navigationOptions = mac ? { ...speechOptions, capture: "all" } : speechOptions;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3213"], { stdio: "inherit" });
const base = "http://127.0.0.1:3213";
const execute = async expression => page.evaluate(expression);
const go = async route => {
  if (mac) return safari.goto(base + route);
  await page.goto(base + route);
  await page.waitForLoadState("networkidle");
  await execute("document.fonts.ready.then(() => true)");
};
const perform = (command, options) => mac
  ? reader.press(macKeyboardShortcut(command), options)
  : reader.perform(command, options);
async function action(label, run, expected, { required = true, observeDuring = false } = {}) {
  const startedElapsedMs = Math.round(performance.now() - scenarioStarted);
  report.activeAction = { label, startedElapsedMs, elapsedMs: 0 };
  checkpoint(label);
  await reader.clearSpokenPhraseLog();
  const concurrent = { speech: [], readErrors: [] };
  let speech;
  try {
    if (mac && observeDuring) await observeNativeSpeechDuring(run, concurrent);
    else await run();
  } finally {
    const guidepupSpeech = [...await reader.spokenPhraseLog().catch(error => [`Speech log unavailable: ${error.message}`])];
    speech = [...concurrent.speech, ...guidepupSpeech];
    let liveReadErrors;
    if (mac && expected) {
      const settled = await settleNativeSpeech(speech, expected);
      speech = settled.speech; liveReadErrors = settled.readErrors;
    }
    evidence.actions.push({ label, speech, startedElapsedMs,
      durationMs: Math.round(performance.now() - scenarioStarted) - startedElapsedMs,
      ...(mac && observeDuring ? { concurrent, guidepupSpeech } : {}),
      ...(liveReadErrors?.length ? { liveReadErrors } : {}) });
    report.activeAction = null;
    checkpoint(`${label}: recorded`);
    console.log(label, JSON.stringify(speech));
  }
  if (expected && required) for (const pattern of Array.isArray(expected) ? expected : [expected]) {
    assert.match(speech.join(" "), pattern, `${label}: actual spoken output`);
  }
  return speech;
}
// Opening the Item Chooser is setup, not the assertion. VoiceOver on macOS 15
// sometimes speaks only the bare item name ("On item Перейти к содержимому",
// without the page-menu suffix) and the documented phrase never arrives
// (observed on 662d287, run 47576042975). Dismiss whatever is open, re-open the
// chooser once and STILL require the full phrase: the retry absorbs the timing
// flake without accepting a chooser that never opened. Selecting and entering
// web content, and the skip-link speech, remain mandatory and unchanged.
async function openItemChooser(label, pattern = voiceOverChooserSpeech) {
  for (let attempt = 1; ; attempt++) {
    const speech = await action(attempt > 1 ? `${label} (re-open ${attempt - 1})` : label,
      () => reader.perform(reader.commanderCommands.ITEM_CHOOSER, navigationOptions), null);
    const matched = pattern.test(speech.join(" "));
    report.itemChooser = { label, attempt, matched };
    checkpoint(`${label}: chooser ${matched ? "announced" : "not announced"} on attempt ${attempt}`);
    if (matched) return speech;
    if (attempt >= 2) {
      throw new Error(`${label}: the actual Item Chooser never spoke its open phrase; last speech ${JSON.stringify(speech.join(" "))}`);
    }
    await reader.press("Escape", navigationOptions);
    await delay(800);
    await macOSActivate(MacOSApplications.Safari);
  }
}
// Guidepup can retain a delayed generic table-help hint instead of the first
// caption. Request the current VoiceOver item's description once, read-only,
// but still require its actual spoken caption AND table role before proceeding.
async function findNamedTable(label, name) {
  const expected = [name, nativeTableRoleSpeech];
  const automatic = await action(label, () => perform(mac ? reader.keyboardCommands.findNextTable : reader.keyboardCommands.moveToNextTable, navigationOptions),
    expected, { required: !mac });
  if (mac && needsNamedTableRead(automatic, name)) {
    const described = await action(`${label}: VoiceOver Describe Item`,
      () => perform(reader.keyboardCommands.describeItem, navigationOptions), expected, { required: false });
    if (needsNamedTableRead(described, name)) {
      // The rotor may announce a table as "On item [caption]. 3 columns,
      // 5 rows" without a literal "Tables menu" category. Find that *actual
      // native rotor item* and select it. A mere menu mention is not proof:
      // a second read-only VoiceOver description must confirm that the cursor
      // is now on the named table, with its role or row/column semantics.
      const rotorDimensionSpeech = /\b\d+\s+columns?\s*,?\s*\d+\s+rows?\b/i;
      await action(`${label}: locate named table in VoiceOver rotor`, async () => {
        await perform(reader.keyboardCommands.openWebItemRotor, navigationOptions);
        let selected = false;
        for (let step = 0; step < 30; step++) {
          const spoken = await reader.spokenPhraseLog();
          const current = spoken.at(-1) ?? "";
          evidence.actions.push({ label: `${label}: native rotor item`, step, speech: current });
          if (name.test(current) && rotorDimensionSpeech.test(current)) {
            selected = true;
            break;
          }
          if (step < 29) await reader.press("ArrowRight", navigationOptions);
        }
        assert.ok(selected, `${label}: native VoiceOver rotor never named the expected table and row/column count`);
        await reader.press("Enter", navigationOptions);
      });
      await action(`${label}: VoiceOver selected table description`,
        () => perform(reader.keyboardCommands.describeItem, navigationOptions),
        [name, /table|таблиц|\b\d+\s+columns?\s*,?\s*\d+\s+rows?\b/i],
        { observeDuring: true });
    }
  }
  return automatic;
}
// Read-only Describe Item independently names the VoiceOver cursor. The entry
// and description remain separate recordings; a generic help phrase or DOM
// focus alone never counts as spoken link semantics.
async function enterVoiceOverWebArea(prefix, probeKey) {
  let entrySpeech, describedSpeech, focus;
  try {
    entrySpeech = await action(`${prefix} enter web area`, () => perform(reader.keyboardCommands.interactWithItem, navigationOptions), /web content|перейти к содержимому/i);
    describedSpeech = await action(`${prefix} describe skip link`, () => perform(reader.keyboardCommands.describeItem, navigationOptions), [/перейти к содержимому/i, /link|ссылк/i]);
  } finally {
    try { focus = await safari.focus(); }
    catch (error) { focus = { error: error.message }; }
    evidence[probeKey] = focus;
    report[probeKey] = focus;
    checkpoint(`${prefix} enter web area: native focus probed`);
  }
  const observation = validateVoiceOverSkipLink(entrySpeech, describedSpeech, focus);
  evidence.actions.push({ label: `${prefix} entry speech observation`, ...observation });
  checkpoint(`${prefix} skip link verified`);
}
// Move the real screen-reader cursor through the current table, capturing each
// utterance. A row may expose text and its disclosure as separate AX objects;
// hearing the row label alone is not proof that the action is reachable.
async function advanceUntil(pattern, limit = 24, sameItemPatterns = []) {
  for (let step = 0; step < limit; step++) {
    const before = sameItemPatterns.length ? (await reader.spokenPhraseLog()).length : 0;
    await perform(reader.keyboardCommands.moveToNext, navigationOptions);
    const speech = (await reader.spokenPhraseLog()).slice(before).join(" ");
    if ([pattern, ...sameItemPatterns].every(expected => expected.test(speech))) return;
  }
  throw new Error(`Actual screen reader did not reach ${[pattern, ...sameItemPatterns].join(" and ")} within ${limit} items`);
}
// A caption may contain the header's text. Require the coordinate and label in
// the same newly spoken item before using NVDA's table row-navigation command.
async function advanceUntilFirstHeader(pattern, limit = 6) {
  for (let step = 0; step < limit; step++) {
    const before = (await reader.spokenPhraseLog()).length;
    await perform(reader.keyboardCommands.moveToNext, navigationOptions);
    const speech = (await reader.spokenPhraseLog()).slice(before);
    if (firstTableHeaderSpoken(speech, pattern)) return;
  }
  throw new Error(`Actual screen reader did not reach the first table cell named ${pattern} within ${limit} items`);
}
async function screenshot(label) {
  checkpoint(`${label}: capturing screenshot`);
  const bytes = mac ? Buffer.from(await safari.screenshot(), "base64") : await page.screenshot();
  writeFileSync(`${directory}/${label}.png`, bytes);
  evidence.screenshots.push({ label, data: bytes.toString("base64") });
  checkpoint(`${label}: screenshot recorded`);
}
async function geometry() {
  return mac ? safari.geometry() : execute("({width:innerWidth,outer:outerWidth,dpr:devicePixelRatio,scroll:document.documentElement.scrollWidth})");
}
// Navigation uses the actual public deep link, never setting the DOM's open
// property in the harness. Read-only state proves the product revealed the
// requested apparatus; spoken native table semantics remain mandatory.
async function assertEvidenceDisclosure(id) {
  const ids = ["truman-article-craft-windows","truman-article-corrections","film-evidence-appendix"];
  assert.ok(ids.includes(id), "known editorial disclosure");
  for (let attempt=0;attempt<40;attempt++) {
    const state=mac ? await safari.articleDisclosures() : await execute("Object.fromEntries(['truman-article-craft-windows','truman-article-corrections','film-evidence-appendix'].map(id=>[id,document.getElementById(id)?.open ?? null]))");
    if (state[id]===true) {
      evidence.actions.push({label:"public deep link opens requested disclosure",id,state});
      return;
    }
    await delay(100);
  }
  throw new Error(`The actual article deep link did not reveal ${id}`);
}
async function positionAtDocumentStart(prefix, probe) {
  if (mac) {
    await macOSActivate(MacOSApplications.Safari);
    // The rotor may also announce the article title as the selected item.
    await openItemChooser(`${prefix} Item Chooser`,
      /item chooser|VoiceOver Menu|On item\s+(?:Перейти к содержимому\.\s*Page Menu|Шоу Трумана: человек, который заметил камеру)/i);
    await action(`${prefix} web content selection`, () => typeVoiceOverQuery(reader, "web content", navigationOptions), /web content/i, { observeDuring: true });
    await action(`${prefix} web content chosen`, () => reader.press("Enter", navigationOptions), /web content/i);
    await enterVoiceOverWebArea(prefix, probe);
  } else {
    await page.bringToFront();
    await perform(reader.keyboardCommands.exitFocusMode, { capture: false });
    await reader.press("Control+Home");
  }
}
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* server starting */ }
    await delay(250);
  }
  assert.ok(ready, "Production server did not start");
  if (mac) {
    checkpoint("opening native Safari Apple Events window", true);
    safari = await safariDesktop();
    await safari.resize(960, 1000);
    report.browser = { name: "Safari", version: safari.version, control: safari.control };
    await macOSActivate(MacOSApplications.Safari, speechOptions);
  }
  if (mac && process.env.GITHUB_ACTIONS === "true") {
    checkpoint("warming real public VoiceOver app/service", true);
    report.nativeWarmup = await warmVoiceOver({ ci: true });
  }
  checkpoint("starting real screen reader", true);
  await reader.start(speechOptions);
  checkpoint("screen reader started", true);
  report.screenReader = { name: reader.name, version: reader.version };
  if (!mac) {
    // Real AT runs default to the installed Chrome channel; an explicit
    // browser env (CHROME_BIN/CHROMIUM_PATH/DMR_CHROMIUM_BIN) overrides it.
    const atExecutable = chromiumExecutable({ preferred: "CHROME_BIN" });
    browser = await chromium.launch({
      ...(atExecutable ? { executablePath: atExecutable } : { channel: "chrome" }),
      headless: false, args: ["--window-size=1280,1000"],
    });
    const context = await browser.newContext({ viewport: null });
    page = await context.newPage();
    // Resize the actual OS window; never emulate the page viewport for native zoom.
    const session = await context.newCDPSession(page);
    const { windowId } = await session.send("Browser.getWindowForTarget");
    const frame = await page.evaluate(() => outerWidth - innerWidth);
    await session.send("Browser.setWindowBounds", { windowId, bounds: { width: 960 + frame, height: 1000, windowState: "normal" } });
    await session.detach();
    report.browser = { name: "Chrome", version: browser.version() };
  }
  checkpoint("opening article", true);
  await go("/films/the-truman-show?spoilers=full");
  checkpoint("article loaded; positioning real AT cursor", true);
  if (mac) {
    await macOSActivate(MacOSApplications.Safari);
    // Initial-only capture can return while Item Chooser is still dismissing;
    // the following interact then lands outside, not inside, the web area.
    await openItemChooser("VoiceOver Item Chooser");
    await action("VoiceOver web content selection", () => typeVoiceOverQuery(reader, "web content", navigationOptions), /web content/i, { observeDuring: true });
    await action("VoiceOver web content chosen", () => reader.press("Enter", navigationOptions), /web content/i);
    // With the real page (no injected marker), interact reaches its skip link.
    // An extra next would move into the banner instead of finding h1.
    await enterVoiceOverWebArea("VoiceOver", "focusProbe");
  } else {
    await page.bringToFront();
    await perform(reader.keyboardCommands.exitFocusMode, { capture: false });
    await reader.press("Control+Home");
  }
  await action("structural heading navigation", async () => {
    if (!mac) {
      // NVDA can announce only the host window when Chrome lost foreground focus
      // after page load, and left in focus mode it types the keystroke instead of
      // navigating ("h", never a heading name). Heading navigation is read-only:
      // re-assert document focus and repeat once, recording which condition was
      // seen instead of accepting a window title or a typed letter as a heading.
      const refocusReasons = [];
      for (let attempt = 1; ; attempt++) {
        await reader.nextHeading(navigationOptions);
        const speech = (await reader.spokenPhraseLog()).join(" ");
        const reason = /\bwindow\b/i.test(speech) ? "window-title"
          : isBareKeystrokeEcho(speech) ? "bare-keystroke-echo" : null;
        if (attempt > 1 || !reason) {
          report.headingNavigation = { attempts: attempt, refocused: refocusReasons.length > 0, refocusReasons };
          return;
        }
        refocusReasons.push(reason);
        evidence.actions.push({ label: "heading navigation needed refocus", reason, speech });
        checkpoint(`heading navigation: refocus after ${reason}`);
        await page.bringToFront();
        // `exitFocusMode` is only Escape — a soft "leave automatic focus mode".
        // A bare keystroke echo means NVDA really believes it is typing, i.e. it
        // has no browse document at all (47665857406: two presses, "h   h").
        // Reload the buffer, then use the real NVDA+Space toggle: a bare echo
        // cannot come from browse mode, where h navigates headings.
        await perform(reader.keyboardCommands.refreshBrowseDocument, { capture: false });
        await delay(150);
        await perform(reader.keyboardCommands.toggleBetweenBrowseAndFocusMode, { capture: false });
        await reader.press("Control+Home");
        await delay(400);
      }
    }
    // VoiceOver rotor speech is cumulative. In particular, "No items in
    // Headings menu" is evidence of an EMPTY category, not a selected h1.
    await perform(reader.keyboardCommands.openWebItemRotor, navigationOptions);
    let hasHeadingInRotor = false;
    for (let category = 0; category < 12; category++) {
      const speech = [...await reader.spokenPhraseLog()];
      const latest = speech.at(-1) ?? "";
      evidence.actions.push({ label: "VoiceOver rotor category", category, speech });
      checkpoint("VoiceOver rotor category " + category);
      if (/No items in Headings menu|Нет элементов в меню заголовков/i.test(latest)) break;
      if (/On item 1:\s*шоу трумана|Headings menu|Меню заголовков/i.test(latest)) {
        hasHeadingInRotor = true;
        break;
      }
      if (category < 11) await reader.press("ArrowRight", navigationOptions);
    }
    // A native Safari rotor can be temporarily empty even while direct
    // VO-Command-H works. Both commands are genuine screen-reader navigation.
    // Accept neither without the actual spoken article title AND heading role.
    await reader.clearSpokenPhraseLog();
    if (hasHeadingInRotor) {
      await reader.press("Home", navigationOptions);
      await reader.press("Enter", navigationOptions);
    } else {
      await reader.press("Escape", navigationOptions);
      await reader.nextHeading(navigationOptions);
    }
    await perform(reader.keyboardCommands.describeItem, navigationOptions);
  }, [/шоу трумана/i, /heading|заголовок/i], { observeDuring: true });
  await go("/films/the-truman-show?spoilers=full#truman-article-craft-windows");
  await assertEvidenceDisclosure("truman-article-craft-windows");
  await positionAtDocumentStart("measurement table", "measurementFocusProbe");
  await findNamedTable("native table navigation", /четыре окна/i);
  if (mac) await perform(reader.keyboardCommands.interactWithItem, navigationOptions);
  await action("table column header", () => perform(reader.keyboardCommands.moveToNextColumn, navigationOptions), /переходы/i);
  if (mac) {
    // The native command sometimes reaches the correct cell but Guidepup only
    // captures VoiceOver's later generic help (498b45a). Record that speech as
    // it was; when it lacks the actual row and count, issue VO-R, the read-only
    // Read Table Row command, on the current cursor. It must independently speak
    // both the named row and its detected count; no DOM text substitutes for AT.
    const automatic = await action("table row navigation", () => perform(reader.keyboardCommands.moveDown, navigationOptions),
      libraryDetectionRowSpeech, { required: false, observeDuring: true });
    if (needsTableRowRead(automatic)) {
      const onDemand = await action("table row read on demand",
        () => perform(reader.keyboardCommands.readTableRow, navigationOptions),
        libraryDetectionRowSpeech, { required: false, observeDuring: true });
      if (needsTableRowRead([...automatic, ...onDemand])) {
        // VoiceOver may say only "row 2 of 5" for VO-R, despite exposing the
        // actual row. Read both cells using native table-column commands;
        // their real spoken words must jointly name the row and exact value.
        // No DOM read, replayed tap or synthetic speech can satisfy this gate.
        // The current native cursor may be on either side of the detector cell.
        // Traverse at most the table width, requiring fresh native speech at
        // every step; the exact header and exact value are still mandatory.
        async function seekColumn(label, command, expected) {
          let spoken = [];
          for (let step=0;step<3;step++) {
            const phrase = await action(`${label} ${step+1}`,
              () => perform(command, navigationOptions), expected,
              {required:false,observeDuring:true});
            if (expected.test(phrase.join(" "))) return phrase;
            spoken.push(...phrase);
          }
          assert.match(spoken.join(" "),expected,`${label}: native cursor did not reach expected cell`);
          return spoken;
        }
        const heading = await seekColumn("table row header via native column",
          reader.keyboardCommands.moveToPreviousColumn, /библиотека/i);
        const count = await seekColumn("table row detected count via native column",
          reader.keyboardCommands.moveToNextColumn, /\b0 обнаруженных переходов/i);
        assert.match([...heading, ...count].join(" "), libraryDetectionRowSpeech,
          "Real VoiceOver must speak the named row and exact detector count");
      }
    }
  } else {
    await action("table row header and value", () => perform(reader.keyboardCommands.moveToNextRow, navigationOptions), libraryDetectionRowSpeech);
  }
  await screenshot("table-reading");
  if (mac) await action("leave first table interaction", () => perform(reader.keyboardCommands.stopInteractingWithItem, navigationOptions), /out of[\s\S]*table|(?:вне|выход)[\s\S]*таблиц/i);
  // A fresh document (same FULL projection) opens only the second disclosure.
  // This avoids relying on the previous virtual cursor inside the first table.
  await go("/films/the-truman-show?spoilers=FULL#truman-article-corrections");
  await assertEvidenceDisclosure("truman-article-corrections");
  await positionAtDocumentStart("corrections table", "correctionsFocusProbe");
  await findNamedTable("corrections table name", /пять утверждений/i);
  if (mac) await perform(reader.keyboardCommands.interactWithItem, navigationOptions);
  await action("corrections column header", () => perform(reader.keyboardCommands.moveToNextColumn, navigationOptions), /что удалось проверить/i);
  await screenshot("corrections-table-reading");
  if (mac) await perform(reader.keyboardCommands.stopInteractingWithItem, navigationOptions);

  // Browser UI zoom, not CSS zoom, deviceScaleFactor or a narrower emulated viewport.
  // The actual article is already loaded and both native table reads completed.
  // Do not reload it merely to measure browser geometry before UI zoom.
  checkpoint("native zoom: reading original browser geometry", true);
  const original = await geometry();
  let zoom = original;
  for (let i = 0; i < 10 && original.width / zoom.width < 1.98; i++) {
    await reader.press(mac ? "Meta+Equals" : "Control+NumPadPlus", { capture: false });
    await delay(300);
    zoom = await geometry();
  }
  assert.ok(Math.abs(original.width / zoom.width - 2) < 0.04, `Native zoom200: ${JSON.stringify({ original, zoom })}`);
  assert.ok(Math.abs(original.outer - zoom.outer) < 4, "Zoom must not resize the physical window");
  evidence.actions.push({ label: "native browser zoom200", original, zoom });
  for (const route of ["/", "/films", "/films/the-truman-show?spoilers=full", "/films/the-truman-show/making"]) {
    checkpoint(`native zoom: navigating ${route}`);
    await go(route);
    checkpoint(`native zoom: measuring ${route}`);
    const box = await geometry();
    assert.ok(box.scroll <= box.width + 1, `${route}: zoom200 overflow`);
    evidence.actions.push({ label: "zoom200 reflow", route, box });
  }
  await screenshot("zoom200");
  for (let i = 0; i < 10 && zoom.width > 321; i++) {
    await reader.press(mac ? "Meta+Equals" : "Control+NumPadPlus", { capture: false });
    await delay(300);
    zoom = await geometry();
  }
  assert.ok(zoom.width >= 300 && zoom.width <= 321, `Native reflow320: ${JSON.stringify(zoom)}`);
  for (const route of ["/", "/films", "/films/the-truman-show?spoilers=full", "/films/the-truman-show/making", "/films/the-truman-show?spoilers=none#film-evidence-appendix"]) {
    checkpoint(`native zoom: navigating ${route}`);
    await go(route);
    checkpoint(`native zoom: measuring ${route}`);
    const box = await geometry();
    assert.ok(box.scroll <= box.width + 1, `${route}: reflow320 overflow`);
    evidence.actions.push({ label: "native zoom reflow320", route, box });
  }
  await assertEvidenceDisclosure("film-evidence-appendix");
  // Read the actual responsive film tables using native screen-reader commands
  // at the measured ~320 CSS-pixel browser UI zoom, not a simulated AT tree.
  if (mac) {
    await macOSActivate(MacOSApplications.Safari);
    await openItemChooser("mobile VoiceOver Item Chooser");
    await action("mobile VoiceOver web content selection", () => typeVoiceOverQuery(reader, "web content", navigationOptions), /web content/i, { observeDuring: true });
    await action("mobile VoiceOver web content chosen", () => reader.press("Enter", navigationOptions), /web content/i);
    await enterVoiceOverWebArea("mobile VoiceOver", "mobileFocusProbe");
  } else {
    await page.bringToFront();
    await perform(reader.keyboardCommands.exitFocusMode, { capture: false });
    await reader.press("Control+Home");
  }
  const sceneTableSpeech = await findNamedTable("mobile scene table name", /сцены фильма/i);
  if (mac) await perform(reader.keyboardCommands.interactWithItem, navigationOptions);
  // NVDA may enter at a native caption, which is outside the cells. Move into
  // the actual column header before using Ctrl+Alt+Down to traverse rows.
  else if (!firstTableCellSpoken(sceneTableSpeech)) {
    await action("mobile scene column header", () => advanceUntilFirstHeader(/сцена и опоры/i), /сцена и опоры/i);
  }
  await action("mobile first scene row", () => perform(mac ? reader.keyboardCommands.moveDown : reader.keyboardCommands.moveToNextRow, navigationOptions), /пролог/i);
  await action("mobile scene supports row", () => perform(mac ? reader.keyboardCommands.moveDown : reader.keyboardCommands.moveToNextRow, navigationOptions),
    /день\s*10\s*909/i, { observeDuring: mac });
  await action("mobile scene supports control", () => advanceUntil(sceneSupportDisclosureSpeech, 24,
    [sceneSupportDisclosureRole, sceneSupportDisclosureCollapsed]),
    [sceneSupportDisclosureSpeech, sceneSupportDisclosureRole, sceneSupportDisclosureCollapsed]);
  await action("mobile open scene supports", () => reader.press(mac ? "Control+Alt+Space" : "Enter", navigationOptions));
  const supportState = mac ? await safari.sceneSupport() : await execute("document.querySelector('#scene-truman-sc-day-10909 .filmSceneSupports').open");
  assert.equal(supportState, true, "The real screen reader must open the named scene disclosure");
  // Navigate by the real link command: VoiceOver can otherwise read the
  // summary name one word at a time and falsely stop on its day number.
  const evidenceLinkSpeech = [/день\s*10\s*909/i, /link|ссылк/i];
  if (mac) {
    // The product assertion comes first and is never retried: the opened scene
    // disclosure must publish real evidence links.
    const hrefs = await safari.sceneEvidenceLinks();
    evidence.actions.push({ label: "mobile evidence links present in the product", hrefs });
    assert.ok(hrefs.length > 0, "The scene disclosure must expose real evidence links");
    // VoiceOver standing on the summary inside a table cell may answer
    // "Link not found" before the revealed list is in its navigation scope
    // (427298f, d5726fa4). Only with the links proven present may the same
    // read-only command be repeated once; the final assertion still requires the
    // real day and the link role, and any other first answer fails as it did.
    const first = await action("mobile evidence link in scene",
      () => perform(reader.keyboardCommands.findNextLink, navigationOptions), null);
    if (!evidenceLinkSpeech.every(pattern => pattern.test(first.join(" ")))) {
      assert.match(first.join(" "), /link not found|ссылка не найдена/i,
        `mobile evidence link in scene: unexpected answer ${JSON.stringify(first.join(" "))}`);
      checkpoint("mobile evidence link in scene: repeating after Link not found");
      await delay(800);
      await action("mobile evidence link in scene (repeat)",
        () => perform(reader.keyboardCommands.findNextLink, navigationOptions), evidenceLinkSpeech);
    }
  } else {
    await action("mobile evidence link in scene",
      () => perform(reader.keyboardCommands.moveToNextLink, navigationOptions), evidenceLinkSpeech);
  }
  if (mac) {
    // The evidence link sits inside a disclosure list inside a scene table.
    // One VO-Shift-Up may exit only the inner group, leaving the table as the
    // active navigation scope: VO-Command-T then reports "Last table".
    // Follow real nested VoiceOver exit announcements, never DOM focus/labels.
    const outOfTable = /out of[\s\S]*table|(?:вне|выход)[\s\S]*таблиц/i;
    let exited = false;
    for (let depth = 1; depth <= 4; depth++) {
      const speech = await action("mobile VoiceOver leave scene-table group " + depth,
        () => perform(reader.keyboardCommands.stopInteractingWithItem, navigationOptions));
      if (outOfTable.test(speech.join(" "))) {
        report.sceneTableExitDepth = depth;
        exited = true;
        break;
      }
    }
    assert.ok(exited, "VoiceOver must audibly exit the scene table before navigating to the register");
  }
  const registerSpeech = await findNamedTable("mobile evidence register name", /реестр проверок/i);
  if (mac) await perform(reader.keyboardCommands.interactWithItem, navigationOptions);
  else if (!firstTableCellSpoken(registerSpeech)) {
    await action("mobile evidence column header", () => advanceUntilFirstHeader(/запись/i), /запись/i);
  }
  await action("mobile evidence observation", () => perform(mac ? reader.keyboardCommands.moveDown : reader.keyboardCommands.moveToNextRow, navigationOptions), /начальное интервью/i);
  await action("mobile evidence basis", () => advanceUntil(/основа/i, 24), /основа/i);
  await action("mobile evidence outcome", () => advanceUntil(/итог/i, 24), /итог/i);
  if (mac) await perform(reader.keyboardCommands.stopInteractingWithItem, navigationOptions);
  await screenshot("reflow320-film-tables");
  await reader.press(mac ? "Meta+0" : "Control+0", { capture: false });
  report.results.push({ browser: name, version: report.browser.version, width: original.width,
    route: "/films/the-truman-show?spoilers=full", state: "real-AT-native-zoom", scope: "desktop OS", file: "actual-at.json" });
} catch (error) {
  report.failedPhase = phase;
  const message = inspect(error, { depth: 8, maxStringLength: 16000 });
  report.failures.push(message);
  console.error(workflowError(`${name}: ${message}`));
  // Preserve the original failure and spoken output. This observes DOM only
  // after failure; it never moves the AT cursor, retries input or accepts a link.
  if (safari && report.failedPhase.startsWith("mobile evidence link in scene")) {
    try { report.failedSceneSupport = await safari.sceneSupportDiagnostics(); }
    catch (diagnosticError) { report.failedSceneSupport = { diagnosticError: diagnosticError.message }; }
  }
  if (safari || page) await screenshot("failure").catch(() => {});
  report.results.push({ browser: name, version: report.browser?.version ?? "not-started", width: 0,
    route: "/films/the-truman-show?spoilers=full", state: "failure", scope: "desktop OS", file: "actual-at.json" });
} finally {
  clearTimeout(deadline);
  await reader.stop().catch(() => {});
  await safari?.close().catch(error => report.failures.push(`Native Safari cleanup failed: ${error.message}`));
  await browser?.close();
  server.kill();
  writeFileSync(`${directory}/actual-at.json`, JSON.stringify(evidence, null, 2));
  writeFileSync(`${directory}/summary.json`, JSON.stringify(report, null, 2));
}
process.exitCode = report.failures.length ? 1 : 0;
