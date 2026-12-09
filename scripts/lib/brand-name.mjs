/**
 * One reader of the publication's name, for the gates that do not run inside
 * the app.
 *
 * Two audits hard-coded the old name as a literal: `study-evidence.mjs` asserted
 * that the header matched `/CAUSTICS/i`, and `session-evidence.mjs` forbade a
 * list written by hand. After the owner renames the publication, the first goes
 * red on a correct rename and the second goes green because the new name is not
 * in its list — a gate that stops protecting looks exactly like a gate that
 * passes. `homepage-audit.mjs` read the wordmark as a fixed `<strong>`+`<small>`
 * pair, so the camera-and-lettering mark the owner approved would slip past it.
 *
 * All three now read the same declaration the product reads: `SITE_NAME` in
 * `src/data/site-identity.ts`. The file is parsed rather than imported because
 * these scripts run on Node without a TypeScript loader, and because a source
 * read fails the same way in every environment. Parsing is fail-closed: a
 * declaration this module cannot find is an error, never an empty name that
 * would satisfy every regex.
 */

import { readFileSync } from "node:fs";

/**
 * Every name the publication has carried. Not every one of them is retired at
 * any given moment — the masthead is one of them — but all of them are what a
 * surface must be checked against, because the *previous* name is the one that
 * gets forgotten. `CAUSTICS` is current today; the moment the masthead moves to
 * MOVIE it becomes a name that must not appear on a surface without a name, and
 * a list that only knows the oldest generation would keep passing.
 */
export const RETIRED_SITE_NAMES = [
  "Deep Waters",
  "Глубокие воды",
  "Глубоких вод",
  "Глубоким водам",
  "CAUSTICS",
  "Caustics",
];

/**
 * The names that must not appear while `siteName` is the masthead.
 *
 * The current name is excluded: it is exactly what a surface is allowed to
 * carry. Everything else is banned, whichever generation it came from.
 */
export function retiredNames(siteName) {
  const current = String(siteName ?? "").toLocaleLowerCase();
  return RETIRED_SITE_NAMES.filter((name) => name.toLocaleLowerCase() !== current);
}

const DECLARATION = /^export\s+const\s+SITE_NAME\s*=\s*"([^"\n]+)"\s*;?/m;
const COMMENT_LINE = /^\s*(\/\/|\/\*|\*)/;

/**
 * The masthead, as declared.
 *
 * A commented-out declaration is skipped: `site-identity.ts` explains the old
 * name in prose, and a parse that accepted the first `SITE_NAME = "…"` it saw
 * would read history instead of the product.
 */
export function readSiteName(path = "src/data/site-identity.ts") {
  const source = readFileSync(path, "utf8");
  for (const line of source.split("\n")) {
    if (COMMENT_LINE.test(line)) continue;
    const match = DECLARATION.exec(line);
    if (match) {
      const name = match[1].trim();
      if (!name) break;
      return name;
    }
  }
  throw new Error(`${path}: no exported SITE_NAME declaration to read`);
}

/** Every spelling of a name the product must not show, as one pattern. */
export function brandNamePattern(siteName, retired = retiredNames(siteName)) {
  const names = [siteName, ...retired].filter(Boolean);
  return new RegExp(names.map(escapeRegExp).join("|"), "i");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The wordmark's visible text, read from markup the way a browser reads it.
 *
 * JSX spacing is explicit (`{" "}`), so it is normalised before tags are
 * stripped; otherwise two adjacent nodes would concatenate into one word and
 * the accessible-name comparison would compare something nobody sees.
 */
export function brandVisibleText(markup) {
  return markup
    .replace(/\{"\s*"\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * WCAG 2.5.3: the accessible name contains the visible label, contiguously.
 *
 * Word-by-word containment is not enough, and a dash is the reason: the name
 * «MOVIE — Кино. Человек. Истина. — на главную» carries every visible word and
 * still breaks the phrase apart, so a speech-input user saying what they see
 * does not match the label. This is the rule `tests/regression.test.ts` already
 * applies to the header; the homepage audit now applies the same one instead of
 * a second, weaker copy.
 */
export function accessibleNameContains(label, visible) {
  const normalise = (value) => value.replace(/\s+/g, " ").trim().toLocaleLowerCase();
  const wanted = normalise(visible);
  if (!wanted) return false;
  return normalise(label).includes(wanted);
}

/**
 * The wordmark's markup, subtree included.
 *
 * The mark is a camera glyph, the lettering and a subtitle, which means nested
 * `<span>`s. A non-greedy `/className="brandText">([\s\S]*?)<\/span>/` stops at
 * the first inner closing tag and reads the glyph's own wrapper as the whole
 * wordmark — the text then comes out empty, and an empty label is a failure that
 * says "not found" instead of naming the real mismatch. So the block is walked
 * with a depth counter.
 */
export function brandWordmarkMarkup(source) {
  const open = source.indexOf('className="brandText">');
  if (open === -1) return "";
  const start = open + 'className="brandText">'.length;
  let depth = 1;
  let index = start;
  while (index < source.length) {
    const nextOpen = source.indexOf("<span", index);
    const nextClose = source.indexOf("</span>", index);
    if (nextClose === -1) return "";
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      index = nextOpen + "<span".length;
      continue;
    }
    depth -= 1;
    if (depth === 0) return source.slice(start, nextClose);
    index = nextClose + "</span>".length;
  }
  return "";
}
