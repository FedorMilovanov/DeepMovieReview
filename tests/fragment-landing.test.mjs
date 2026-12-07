import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { landingVerdict } from "../scripts/lib/fragment-landing.mjs";

// The browser gate (scripts/reader-fragment-landing-audit.mjs) is the proof
// that a citation lands on its row. This test covers the part that must not
// drift underneath it: what "landed" means, and that the offsets come from the
// shell rather than from a constant somebody typed twice.

test("fragment landing: overshoot and undershoot are both misses, and signed", () => {
  // Measured values, so the fixture is the defect rather than a guess: before
  // the fix a citation in the article body left the cited row 34 px above its
  // declared landing line at 1280×900 (56 px at 390 px). Sign is what the gate
  // used to lose: an overshoot left the row ABOVE the viewport line and was
  // reported as a positive miss.
  const overshoot = { top: 148, expected: 182 };
  const exact = { top: 182, expected: 182 };
  const undershoot = { top: 260, expected: 182 };
  const missing = { missing: true };

  assert.deepEqual(landingVerdict(exact), { pass: true, missBy: 0, reason: null });
  assert.equal(landingVerdict(overshoot).pass, false);
  assert.equal(landingVerdict(overshoot).missBy, -34, "overshoot stays negative: the row is above the landing line");
  assert.equal(landingVerdict(undershoot).pass, false);
  assert.equal(landingVerdict(undershoot).missBy, 78);
  assert.equal(landingVerdict(missing).pass, false);
  assert.equal(landingVerdict(missing).missBy, null);
  // Tolerance is inclusive: 4 px of rounding is not a miss, 5 px is.
  assert.equal(landingVerdict({ top: 186, expected: 182 }, 4).pass, true);
  assert.equal(landingVerdict({ top: 187, expected: 182 }, 4).pass, false);
});

test("fragment landing: the shell owns the offsets, and one component aims", () => {
  const geometry = readFileSync("src/lib/fragment-landing.ts", "utf8");
  const landing = readFileSync("src/components/hash-landing.tsx", "utf8");

  // Both numbers are read from computed style. The header is 78 px and the
  // register rows carry a 96 px scroll margin today; a lander that hard-coded
  // either would drift silently the first time the shell changed, so the module
  // may not contain the constant at all.
  assert.match(geometry, /scrollPaddingTop/);
  assert.match(geometry, /scrollMarginBlockStart/);
  const code = geometry.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /\b(?:78|86|96)\b/, "offsets belong to the shell, not to this module");

  // One component calls scrollIntoView. Three used to, in different ways, and
  // the disagreement is what left the reader 34 px short of the row.
  const aiming = [
    "src/components/hash-landing.tsx",
    "src/components/spoiler-deep-link-guard.tsx",
    "src/components/film-article/film-article-reading.tsx",
    "src/components/film-session/session-experience.tsx",
  ].filter((file) => readFileSync(file, "utf8").includes("scrollIntoView"));
  assert.deepEqual(aiming, ["src/components/hash-landing.tsx"]);

  // The landing runs with the shell's smooth scrolling suppressed, and hands
  // the previous value back exactly once.
  assert.match(landing, /scrollBehavior = "auto"/);
  assert.equal(landing.match(/scrollBehavior = previousBehavior/g)?.length, 1);
});

test("cover reel: a control that reveals clipped content is reachable by keyboard", () => {
  // At 1280 the reel is 1376 px wide in a 1137 px viewport, so the last 239 px of
  // the second card — its «Открыть разбор» action — is outside the scroll
  // container. Both paging buttons carried `tabIndex={-1}`: the only control that
  // reveals that content was pointer-only. Measured: tabbing from the top of the
  // home page now stops on «Следующая обложка», Enter scrolls 0 → 239 px and the
  // second card moves from 168 px past the right edge to 71 px inside it.
  const source = readFileSync("src/components/home/cover-reel.tsx", "utf8");

  // No button in this component may be removed from the tab order.
  const buttons = source.match(/<button[^>]*>/g) ?? [];
  assert.ok(buttons.length >= 2, "the reel still has its two paging controls");
  for (const button of buttons) {
    assert.doesNotMatch(button, /tabIndex=\{-1\}/, `paging control must be reachable: ${button.slice(0, 60)}`);
  }
  // They must remain labelled: an icon-only control needs a name of its own.
  for (const label of ["Предыдущая обложка", "Следующая обложка"]) {
    assert.ok(source.includes(`aria-label="${label}"`), `${label} keeps its accessible name`);
  }
});

test("client-side navigation re-runs the landing, and one vocabulary names the rungs", () => {
  // Two regressions this branch caused and then fixed, each with a cheap check.

  // 1. A singleton in the root layout is NOT remounted by a client-side
  //    navigation, so a citation click that crosses routes
  //    (`/films/[slug]/dive` → `/films/[slug]`, a Next <Link>) re-ran the effect
  //    only when the route was in its dependency list. Without it the appendix
  //    never opened and the cited row sat 96 428 px below the viewport, where
  //    the candidate landed it at 168 px in 223 ms.
  const landing = readFileSync("src/components/hash-landing.tsx", "utf8");
  assert.match(landing, /usePathname\(\)/, "the landing must know when the route changed");
  assert.match(landing, /\}, \[spoilerLevel, pathname\]\)/, "a route change must re-run the landing");

  // 2. The five rungs have one vocabulary now, and the displayed capitalisation
  //    comes from CSS (`text-transform: uppercase`), not from the string. So an
  //    audit may not match a rung label with `exact: true`: the words are
  //    lowercase in `SPOILER_LEVEL_NAMES`, and an exact matcher against a
  //    capitalised literal fails at runtime while looking correct in review.
  //    That is exactly how this branch first broke two audits.
  const rungs = ["без спойлеров", "ранние повороты", "середина фильма", "финал", "весь фильм", "ранние", "сюжетные", "полный разбор"];
  const files = ["scripts/investigation-audit.mjs", "scripts/investigation-acts-audit.mjs", "tests/regression.test.ts", "tests/investigation-contract.test.ts"];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const body = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const match of body.matchAll(/name:\s*"([^"]+)"([^)]*)/g)) {
      const label = match[1].toLowerCase();
      if (!rungs.includes(label)) continue;
      assert.doesNotMatch(match[2] ?? "", /exact:\s*true/, `${file} matches the rung «${match[1]}» exactly; use a case-insensitive pattern`);
    }
  }
});

test("fragment landing: a deep link that names the disclosure itself opens it", () => {
  // Walking only ancestors left `#truman-article-craft-windows` closed, because
  // that fragment names the <details>, not something inside it. Measured before
  // the fix: both the craft windows and the corrections table stayed shut and
  // the cited table stayed hidden behind a collapsed summary.
  const source = readFileSync("src/lib/fragment-landing.ts", "utf8");
  const fn = source.slice(source.indexOf("export function closedDetailsAncestors"));
  const body = fn.slice(0, fn.indexOf("\n}\n") + 3);
  assert.match(body, /let node: Element \| null = element;/, "the walk starts at the element, not its parent");
  assert.doesNotMatch(body, /element\.parentElement/, "the element itself must be considered");
});

test("fragment landing: focus goes to the section's labelled heading, which is its name", () => {
  // A <section aria-labelledby="x-title"> announces itself by that heading. Focus
  // on the anonymous region tells a screen-reader user nothing about where they
  // arrived; the gate asserts the heading, and that is also the better behaviour.
  const source = readFileSync("src/components/hash-landing.tsx", "utf8");
  const fn = source.slice(source.indexOf("function handOverFocus"));
  const body = fn.slice(0, fn.indexOf("\n    }\n"));
  assert.match(body, /aria-labelledby/, "the hand-over reads the labelling relationship");
  // Must bind the heading to what is focused, not merely mention it: the
  // labelling lookup stays in the code after the assignment reverts, so a loose
  // match passed a mutation that focused the anonymous section again.
  assert.match(
    body,
    /const landingTarget = heading instanceof HTMLElement \? heading : target;/,
    "and focuses that heading, falling back to the target",
  );
  assert.match(body, /ownsFocus/, "and still defers when the reader has tabbed away");
});
