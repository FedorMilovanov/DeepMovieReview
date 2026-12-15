// The outline scroll-spy assertion must measure a property the page can have.
//
// Measured on run 48226045745 (rerun 148093595730, and mirrored on another
// branch at its own line 342): the chromium contrast job stalled 30 s on
// `/films/the-truman-show?spoilers=full` inside
//
//   waitForFunction(() => document.querySelector('.readingOutlinePanel a:last-child')
//     ?.getAttribute('aria-current') === 'location')
//
// and the route budget could not name it as a hang because the budget (600 s) was
// far above the 30 s interaction timeout it was nested in.
//
// Two defects, both confirmed against the served HTML rather than inferred:
//
//   `?spoilers=ENDING` renders a `.readingOutlineFull` link as the panel's LAST
//   child (verified: present on ENDING, absent on full). That link never gets
//   aria-current, so `a:last-child` could only ever time out on that route.
//
//   `?spoilers=full` has no such link, yet still failed, because the last
//   section is the verdict: a short final block, so `scrollIntoView({block:
//   'start'})` clamps at the document end and its top may never cross the
//   reading line.
//
// So the guard is two-sided: the selector must mean "section links" (fragment
// hrefs, as the repo's other outline audits already use), and the expectation
// must come from the same geometry the component uses, not from "the last one".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const AUDIT = new URL("../scripts/accessibility-audit.mjs", import.meta.url);
const COMPONENT = new URL("../src/components/film-article/reading-outline.tsx", import.meta.url);

test("the spy assertion does not target a link that cannot carry aria-current", () => {
  // Strip comments first: this file documents the broken selector by quoting
  // it, and a guard that cannot tell prose from code would forbid the record.
  const source = readFileSync(AUDIT, "utf8").replace(/^\s*\/\/.*$/gm, "");
  // The exact selector that stalled: a positional child that is sometimes the
  // "read everything" link rather than a section.
  assert.doesNotMatch(source, /readingOutlinePanel a:last-child/,
    "a:last-child is the full-read link on incomplete routes and can never be current");
  // Positive side: it must select section links by fragment href.
  assert.match(source, /\.readingOutlinePanel a\[href\^="#"\]/,
    "the spy must target section links, the convention the other outline audits use");
});

test("the component really does put the full-read link last", () => {
  // If this ever changes, the reasoning above changes with it, and this is the
  // place that says so.
  const component = readFileSync(COMPONENT, "utf8");
  const panel = component.slice(component.indexOf("readingOutlinePanel"));
  const sectionMap = panel.indexOf("sections.map");
  const fullLink = panel.indexOf("readingOutlineFull");
  assert.ok(sectionMap !== -1 && fullLink !== -1, "both elements must exist in the panel");
  assert.ok(fullLink > sectionMap,
    "the full-read link is rendered after the section links, so it is the last child");
  // And it carries no aria-current of its own.
  const fullAnchor = component.slice(component.lastIndexOf("<a", fullLink), fullLink + 200);
  assert.doesNotMatch(fullAnchor, /aria-current/,
    "the full-read link must not be expected to carry aria-current");
});

test("the expectation is computed from reading-line geometry, not from position", () => {
  const source = readFileSync(AUDIT, "utf8");
  // The assertion must reproduce the component's line formula; otherwise it is
  // asserting a different page than the one that ships.
  assert.match(source, /innerHeight \* 0\.28/, "the spy must use the component's 28% reading line");
  assert.match(source, /scrollPaddingTop/, "the spy must honour scroll-padding like the component");
  assert.match(source, /scrollMarginBlockStart/, "the spy must honour scroll-margin like the component");
  // The scroll action must stay the reader's own: the LAST SECTION to the top.
  // An earlier attempt scrolled the document to its end instead, which moved the
  // article out from under the adjacent "opening contents must not move it"
  // assertion and broke three browsers. The measuring logic was the defect; the
  // navigation was not, so it keeps its original shape.
  assert.match(source, /locator\('\.articleSection'\)\.last\(\)\.evaluate\(el => el\.scrollIntoView\(\{ block: 'start'/,
    "the spy must still scroll the last section to the top, not the document to its end");
  assert.doesNotMatch(source, /window\.scrollTo\(0, document\.documentElement\.scrollHeight\)/,
    "the spy must not scroll the whole document: it disturbs the assertions that follow");
});
