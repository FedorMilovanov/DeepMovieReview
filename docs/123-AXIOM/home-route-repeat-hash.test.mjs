// The home route was made request-rendered so the preview flag and the indexing
// switch stop freezing at build time. One line of that change breaks the header's
// own "go to the journal" links. This file states exactly what is measured and
// what is not, because the first version of this note claimed the CI failure and
// that claim did not survive its own control.
//
// MEASURED (headless Chromium, this tree, one production build):
//   open /#films, focus `.siteNav a[href="/#films"]`, press Enter
//     static home route (main 8abd5639:  public build): location.hash === "#films"
//     request-rendered home route:                      location.hash === "#films#films"
//   deterministic for the keyboard path (5/5) and intermittent for the click path
//   (5 of 10 runs). The doubled fragment comes from the router committing
//   `createHrefFromUrl(new URL(window.location.href))`, which already carries the
//   hash the browser set, so the route's own fragment is appended again.
//
// NOT MEASURED / DO NOT CLAIM:
//   That this caused the app-shell red on 7e280d28. The suite's own two checks
//   (`desktop navigation reselects…`, `menu: Escape returns focus…`) passed 10/10
//   against the unfixed tree here, and one full audit run on the unfixed tree
//   passed both. The CI failure is still UNEXPLAINED and must not be attributed
//   to this finding without a measurement that reproduces it.
//
// The defect is real, user-visible and cheap to fix: re-selecting the address the
// reader is already on is a scroll, not a navigation. Keeping it away from the
// router leaves the same-document handler in charge of the landing, and
// the address stays the one the reader asked for.

import { focusAnchor } from "../../src/components/home/focus-anchor.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const header = readFileSync(resolve("src/components/site-header.tsx"), "utf8");

function closeMenuBody() {
  const start = header.indexOf("function closeMenuAfterNavigation");
  assert.notEqual(start, -1, "closeMenuAfterNavigation must exist: it is the only place that decides navigation vs scroll");
  const end = header.indexOf("\n  }", start);
  assert.notEqual(end, -1, "could not read the body of closeMenuAfterNavigation");
  return header.slice(start, end);
}

// Exercise the actual same-document handler. The 3D studio introduces a
// second address: moving from #studio to #films must push a single new entry,
// while pressing the same link again must only scroll and restore focus.
function jump(from, to, options = {}) {
  const calls = [];
  const section = {
    id: "films",
    scrollIntoView: position => calls.push(["scroll", position]),
    focus: position => calls.push(["focus", position]),
  };
  const globals = {
    location: new URL(from, "https://movie.test"),
    history: { pushState: (state, title, hash) => calls.push(["push", state, title, hash]) },
    document: { getElementById: id => id === section.id ? section : null },
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  try {
    Object.assign(globalThis, globals);
    const handled = focusAnchor({
      button: 0,
      currentTarget: new URL(to, globals.location),
      preventDefault: () => calls.push(["prevent"]),
      ...options,
    });
    return { handled, calls };
  } finally {
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
}

const landing = [
  ["scroll", { block: "start", inline: "nearest" }],
  ["focus", { preventScroll: true }],
];

test("a repeat of the address the reader is already on is intercepted before the router", () => {
  const body = closeMenuBody();
  assert.match(body, /if \(focusAnchor\(event\)\) \{\s*setPendingAnchor\(null\);\s*return;/);
  assert.deepEqual(jump("/#films", "/#films"), { handled: true, calls: [["prevent"], ...landing] });
});

test("a different mounted fragment has its own history entry and exactly one hash", () => {
  for (const from of ["/", "/#studio", "/#loyalty"]) {
    assert.deepEqual(jump(from, "/#films"), {
      handled: true,
      calls: [["prevent"], ["push", { movieAnchor: "films" }, "", "#films"], ...landing],
    });
  }
});

test("cross-route, external, missing and modified links are left to normal navigation", () => {
  const untouched = { handled: false, calls: [] };
  for (const target of ["/methodology#films", "https://example.org/#films", "#missing", "/"])
    assert.deepEqual(jump("/#films", target), untouched);
  for (const flag of ["metaKey", "ctrlKey", "altKey", "shiftKey", "defaultPrevented"])
    assert.deepEqual(jump("/#films", "/#films", { [flag]: true }), untouched);
  assert.deepEqual(jump("/#films", "/#films", { button: 1 }), untouched);
});
test("the pending anchor effect still scrolls and focuses after cross-route navigation", () => {
  assert.match(header, /target\.scrollIntoView\(\{ block: "start", inline: "nearest" \}\)/,
    "the pending-anchor effect must still scroll the destination into view");
  assert.match(header, /target\.focus\(\{ preventScroll: true \}\)/,
    "the pending-anchor effect must still move focus to the destination");
});
