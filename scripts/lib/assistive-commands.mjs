import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { MacOSKeyCodes } from "@guidepup/guidepup";

// Require the named row and the actual detector count, not the nearby 0,0/min
// rate or an unqualified (and now inaccurate) "0 переходов" announcement.
export const libraryDetectionRowSpeech = /библиотека[\s\S]*\b0 обнаруженных переходов/i;
export const needsTableRowRead = speech => !libraryDetectionRowSpeech.test(speech.join(" "));

// The visible count is part of the accessible name. NVDA may omit the middle
// dot in speech; VoiceOver retains it. Require the count and the specific scene
// together, then independently require an announced role and collapsed state.
export const sceneSupportDisclosureSpeech = /опоры\s*(?:·\s*)?6\s*[—–-]\s*сцена\s*[«"]?\s*день\s*10\s*909(?!\d)\s*[»"]?/i;
export const sceneSupportDisclosureRole = /\b(?:button|summary)\b|кнопк|сводк/i;
export const sceneSupportDisclosureCollapsed = /\bcollapsed\b|св[её]рнут/i;

// Recorded on 4165452 and 39ff63c after native activation of the scene summary.
// The subsequent Link-not-found suggests a search scoped inside the summary;
// test an explicit native exit before searching its sibling link list.
// Act only on the explicit current-item announcement, never generic help text
// or DOM state. The native run must confirm the exit and still speak the link.
export function needsVoiceOverSummaryExit(speech) {
  return Array.isArray(speech) && speech.some(phrase => typeof phrase === "string" &&
    /\byou are currently on [^.!?]*,\s*inside of a summary\b/i.test(phrase));
}
export const voiceOverSummaryExitSpeech = /\bout of (?:a |the )?summary\b/i;

// VoiceOver may announce the selected skip link and Safari's Page Menu rather
// than saying "Item Chooser" (observed on bab389e). This only gates the setup:
// selecting web content, entering it, and speaking the real link remain required.
export const voiceOverChooserSpeech = /item chooser|VoiceOver Menu|On item\s+Перейти к содержимому\.\s*Page Menu/i;

// A generic VoiceOver table-help hint proves neither the expected caption nor
// the role. A read-only Describe Item can request the missing announcement.
export const nativeTableRoleSpeech = /table|таблиц/i;
export function needsNamedTableRead(speech, name) {
  const text = speech.join(" ");
  return !name.test(text) || !nativeTableRoleSpeech.test(text);
}

// Both speech and native browser focus must identify the real skip link. Keep
// spontaneous entry speech separate: Guidepup polls "last phrase" and may only
// retain the subsequent help hint, so it must not be invented from DOM focus.
export function validateVoiceOverSkipLink(entrySpeech, describedSpeech, focus) {
  const name = /перейти к содержимому/i;
  assert.match(entrySpeech.join(" "), /web content|перейти к содержимому/i, "VoiceOver must enter web content");
  assert.match(describedSpeech.join(" "), name, "VoiceOver Describe Item must speak the link name");
  assert.match(describedSpeech.join(" "), /link|ссылк/i, "VoiceOver Describe Item must speak the link role");
  assert.equal(focus?.tag, "A", "Native focus must be on a link");
  assert.equal(focus?.href, "#main", "Native focus must target main content");
  assert.match(focus?.text ?? "", name, "Native focus must be the named skip link");
  return { automaticNameObserved: name.test(entrySpeech.join(" ")) };
}

// NVDA may announce the table caption without literally saying "caption".
// Only an explicit cell coordinate proves that row-navigation is ready.
export function firstTableCellSpoken(phrases) {
  return /(?:row\s*1[\s\S]*column\s*1|строка\s*1[\s\S]*столбец\s*1)/i.test(phrases.join(" "));
}

export function firstTableHeaderSpoken(phrases, pattern) {
  return phrases.some((phrase) => firstTableCellSpoken([phrase]) && pattern.test(phrase));
}

// Keep Guidepup's native command mapping, but send it via reader.press: unlike
// reader.perform(keyboardCommand), this does not activate VoiceOver's app first.
export function macKeyboardShortcut(command) {
  assert.equal(typeof command.keyCode, "number", "Expected a single native key code");
  const key = MacOSKeyCodes[command.keyCode];
  assert.ok(key, "Unknown native key code");
  const names = { control: "Control", option: "Alt", command: "Meta", shift: "Shift" };
  const modifiers = (command.modifiers ?? []).map(modifier => {
    assert.ok(Object.hasOwn(names, modifier), `Unknown native modifier: ${modifier}`);
    return names[modifier];
  });
  return [...modifiers, key].join("+");
}

// Guidepup type() captures and waits after every character by default. Type a
// chooser query once without per-character waits, then retain one full capture.
// The caller concurrently observes real native speech and asserts the result.
// Do not nest type() inside capture(): both use the same serial command queue.
export async function typeVoiceOverQuery(reader, text, options) {
  await reader.type(text, { ...options, capture: false });
  await reader.capture(async () => {}, options);
}

const execute = promisify(execFile);
export async function nativeVoiceOverPhrase() {
  const { stdout } = await execute("/usr/bin/osascript", ["-e", 'tell application "VoiceOver" to return content of last phrase'], { timeout: 2000, maxBuffer: 65536 });
  return stdout.trim();
}

// Guidepup polls the public last-phrase API less often while a long help hint is
// being spoken. Observe that same API concurrently with one native command so
// a short, intervening row announcement is not lost. Never replay the command,
// use DOM text as speech, or count the phrase already present before it runs.
// Retain observation errors even when the command throws.
export async function observeNativeSpeechDuring(run, observation, {
  read = nativeVoiceOverPhrase, pause = () => delay(150),
} = {}) {
  let baseline = "", baselineEstablished = false;
  try { baseline = await read(); baselineEstablished = true; }
  catch (error) { observation.readErrors.push(error.message); }
  observation.baselineEstablished = baselineEstablished;
  let running = true;
  const command = run();
  const observer = (async () => {
    while (running) {
      try {
        const phrase = await read();
        if (baselineEstablished && phrase && phrase !== baseline && phrase !== observation.speech.at(-1)) observation.speech.push(phrase);
      } catch (error) { observation.readErrors.push(error.message); }
      if (running) await pause();
    }
  })();
  try { await command; }
  finally { running = false; await observer; }
}

// Guidepup's stored phrase log can stabilize before the menu's delayed speech.
// Poll the public VoiceOver last-phrase API, never replay a mutating command or
// inject expected content. Absence/timeout still fails the caller's assertion.
export async function settleNativeSpeech(initial, expected, read = nativeVoiceOverPhrase, {
  timeout = 8000, pause = () => delay(100), now = Date.now,
} = {}) {
  const speech = [...initial], readErrors = [];
  const patterns = Array.isArray(expected) ? expected : [expected];
  const matches = () => patterns.every(pattern => pattern.test(speech.join(" ")));
  const deadline = now() + timeout;
  while (!matches() && now() < deadline) {
    try {
      const phrase = await read();
      if (phrase && phrase !== speech.at(-1)) speech.push(phrase);
    } catch (error) { readErrors.push(error.message); }
    if (!matches()) await pause();
  }
  return { speech, readErrors };
}

// Guidepup's private native start request has a hard-coded 5s subprocess bound.
// Warm the real public app/AppleEvents service once on disposable CI, then still
// require Guidepup's complete fresh lifecycle and every semantic assertion.
export async function warmVoiceOver({ ci = false,
  start = () => execute("/usr/bin/open", ["-a", "VoiceOver"], { timeout: 30000 }),
  read = nativeVoiceOverPhrase, now = Date.now, pause = () => delay(100), timeout = 60000,
} = {}) {
  assert.ok(ci, "VoiceOver preflight is disposable-CI-only");
  await start();
  const deadline = now() + timeout, readErrors = [];
  while (now() < deadline) {
    try {
      const phrase = await read();
      // AppleScript serializes absent content as the literal "missing value".
      // That is service metadata, not an actual VoiceOver announcement.
      if (typeof phrase === "string" && phrase.trim() && phrase.trim().toLowerCase() !== "missing value") {
        return { publicAppPreflight: true, lastPhrase: phrase, readErrors };
      }
    } catch (error) { readErrors.push(error.message); }
    await pause();
  }
  throw new Error(`Native VoiceOver preflight did not become responsive: ${readErrors.join("; ")}`);
}
