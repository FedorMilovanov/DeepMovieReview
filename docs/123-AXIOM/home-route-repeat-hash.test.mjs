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
// router leaves the anchor effect below as the only owner of that landing, and
// the address stays the one the reader asked for.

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

test("a repeat of the address the reader is already on is intercepted before the router", () => {
  const body = closeMenuBody();
  // Both halves of the condition matter: the same path AND the same fragment.
  // A path-only guard would swallow a different fragment on the same page
  // (`/#films` -> `/#methodology`), which is a real navigation.
  assert.match(body, /destination\.hash\s*&&\s*destination\.pathname\s*===\s*window\.location\.pathname/,
    "the guard must compare the destination path against the current path");
  assert.match(body, /destination\.hash\s*===\s*window\.location\.hash/,
    "the guard must compare the destination fragment against the current fragment");
  assert.match(body, /event\.preventDefault\(\)/,
    "the same-address repeat must be prevented, or the router appends the fragment again");
});

test("the guard is not applied to a genuinely different destination", () => {
  const body = closeMenuBody();
  const guardAt = body.indexOf("event.preventDefault()");
  const anchorAt = body.indexOf("setPendingAnchor(");
  assert.ok(guardAt !== -1 && anchorAt !== -1 && guardAt < anchorAt,
    "the interception must happen before the pending anchor is set, so the same-address case never enters the router path");
  assert.match(body, /if \(event\.defaultPrevented \|\| event\.button !== 0 \|\| event\.metaKey \|\| event\.ctrlKey \|\| event\.altKey \|\| event\.shiftKey\) return;/,
    "modified clicks must keep their plain browser behaviour: a new tab is not a same-address scroll");
});

test("the anchor effect still owns re-scrolling, so intercepting does not drop the landing", () => {
  // `event.preventDefault()` stops the router and the browser's native fragment
  // scroll together. If the effect below ever stops scrolling/focusing, the
  // interception turns a wrong hash into a dead link.
  assert.match(header, /target\.scrollIntoView\(\{ block: "start", inline: "nearest" \}\)/,
    "the pending-anchor effect must still scroll the destination into view");
  assert.match(header, /target\.focus\(\{ preventScroll: true \}\)/,
    "the pending-anchor effect must still move focus to the destination");
});
