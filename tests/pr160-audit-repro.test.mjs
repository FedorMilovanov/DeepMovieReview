import assert from "node:assert/strict";
import test from "node:test";
import {
  assessBrowserContracts,
  isVideoRequest,
  measureHtml,
  summarizeObserverLifecycle,
} from "../scripts/pr160-audit-repro.mjs";

test("HTML measurement keeps UTF-16 units separate from UTF-8 and gzip bytes", () => {
  const measured = measureHtml("A😀");
  assert.equal(measured.utf16CodeUnits, 3);
  assert.equal(measured.utf8Bytes, 5);
  assert.ok(measured.gzipBytes > 0);
  assert.match(measured.sha256, /^[a-f0-9]{64}$/);
});

test("media request detection accepts query strings but rejects non-MP4 paths", () => {
  assert.equal(isVideoRequest("https://example.test/covers/loop.mp4?v=2"), true);
  assert.equal(isVideoRequest("https://example.test/covers/loop.mp4/segment"), false);
  assert.equal(isVideoRequest("https://example.test/covers/loop.webm"), false);
  assert.equal(isVideoRequest("not a URL"), false);
});

test("observer classification distinguishes a post-input callback from cleanup", () => {
  assert.deepEqual(
    summarizeObserverLifecycle(
      { callbacks: 3, records: 12, disconnects: 0 },
      { callbacks: 4, records: 13, disconnects: 0 },
      true,
    ),
    {
      stopInvoked: true,
      disconnectOnInput: false,
      callbackAfterInput: true,
      recordsAfterInput: true,
      remainsActiveAfterInput: true,
    },
  );
  assert.equal(
    summarizeObserverLifecycle(
      { callbacks: 3, records: 12, disconnects: 1 },
      { callbacks: 3, records: 12, disconnects: 1 },
    ).remainsActiveAfterInput,
    false,
  );
});

test("runtime contracts flag data, observer and keyboard-focus failures while accepting direct hash landing", () => {
  const observed = {
    saveData: {
      connection: { saveData: true },
      videoRequests: [{ url: "https://example.test/loop.mp4", state: "finished" }],
      videoResponses: [{ bytes: 9207094 }],
    },
    readerObserver: {
      stopInvoked: true,
      classification: { remainsActiveAfterInput: true },
    },
    focusProbe: {
      initialDeepLink: {
        afterHydration: {
          hash: "#truman-article-bonds",
          active: { id: "truman-article-bonds" },
          alignmentErrorPx: 1.5,
        },
      },
      afterKeyboardInput: {
        keyboardTabs: 3,
        beforeHydration: { active: { focusKey: "SUMMARY|support", focusable: true } },
        afterHydration: { active: { focusKey: "SECTION|truman-article-bonds", focusable: false } },
      },
    },
  };
  assert.deepEqual(
    assessBrowserContracts(observed).map(({ status }) => status),
    ["FAIL", "FAIL", "PASS", "FAIL"],
  );

  const compliant = structuredClone(observed);
  compliant.saveData.videoRequests = [];
  compliant.saveData.videoResponses = [];
  compliant.readerObserver.classification.remainsActiveAfterInput = false;
  compliant.focusProbe.initialDeepLink.afterHydration.alignmentErrorPx = -1;
  compliant.focusProbe.afterKeyboardInput.afterHydration.active.focusKey =
    compliant.focusProbe.afterKeyboardInput.beforeHydration.active.focusKey;
  assert.deepEqual(
    assessBrowserContracts(compliant).map(({ status }) => status),
    ["PASS", "PASS", "PASS", "PASS"],
  );
});
