/**
 * Spoiler contract at the response-byte level.
 *
 * A spoiler boundary that only holds in the rendered DOM is not a boundary: the
 * server can still ship the withheld prose in the HTML, in a JSON-LD block, or
 * in the React flight payload, where view-source, a text extractor, a crawler or
 * a client component can read it. This instrument compares what the reader sees
 * at a level against what the response actually carries at that level.
 *
 * Method, per route and level:
 *   1. fetch the raw response bytes;
 *   2. read the rendered text of the same URL in a browser;
 *   3. take the sentences the FULL response renders that this level does not;
 *   4. search for each of them in three views of the level's bytes — rendered
 *      text, text including scripts, and text with JSON string escapes decoded
 *      (the flight payload).
 *
 * Every detector carries its own positive control: a known withheld sentence is
 * injected into a copy of the level's bytes in exactly one of the three places,
 * and that detector must find it while the narrower one must not. A run whose
 * controls fail is an instrument failure, never a clean result — a matcher that
 * cannot see a planted leak reports "0 leaks" about everything.
 *
 *   BASE_URL=http://127.0.0.1:3717 node scripts/spoiler-byte-contract-audit.mjs
 *
 * Not covered here: the production dossier route, which has one level by design
 * and warns before the content instead of gating; Firefox/WebKit; authenticated
 * or personalized responses; anything a client fetches after hydration.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { workflowError } from "./lib/audit-report.mjs";

const require = createRequire(import.meta.url);
const base = process.env.BASE_URL ?? "http://127.0.0.1:3212";
const out = "spoiler-contract-report";
const levels = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"];
const routes = (process.env.ROUTES ?? "/films/the-truman-show/article,/films/the-truman-show").split(",");
const minSentence = Number(process.env.MIN_SENTENCE ?? 45);
const maxSentence = Number(process.env.MAX_SENTENCE ?? 300);

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"").replace(/&#x27;/g, "'").replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function collapse(text) { return text.replace(/\s+/g, " ").trim(); }
/**
 * Whitespace-insensitive form for matching. Tag stripping and `innerText` do not
 * agree about separators: `<span>Год</span><strong>1998</strong>` is "Год1998"
 * on screen and "Год 1998" once tags become spaces. Comparing either form
 * literally reported 229 "leaks" on the FULL page against itself — the
 * instrument was wrong, not the product. Dropping whitespace from both sides
 * removes the whole class.
 */
function squash(text) { return text.replace(/\s+/g, ""); }
function jsonUnescape(text) {
  return text
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\"/g, "\"").replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\\\/g, "\\");
}

/**
 * Comment removal to a fixed point. One pass can leave a fresh `<!--` behind
 * when the removal joins the surrounding characters, which is what CodeQL's
 * js/incomplete-multi-character-sanitization flags. An unterminated comment
 * runs to the end of the response, as it does in a browser.
 */
function stripComments(html) {
  let out = html;
  let previous;
  do {
    previous = out;
    out = out.replace(/<!--[\s\S]*?-->/g, "");
  } while (out !== previous);
  return out.replace(/<!--[\s\S]*$/, "");
}

// End tags tolerate whitespace before `>`; an unterminated block runs to the end
// of the response. Without both, `<script>x</script >` and a truncated script
// left their contents in the RENDERED view — measured: the old extractor
// reported a script-only sentence as rendered text, i.e. a false leak.
const SCRIPT_BLOCK = /<script\b[\s\S]*?(?:<\/script\s*>|$)/gi;
const STYLE_BLOCK = /<style\b[\s\S]*?(?:<\/style\s*>|$)/gi;

/** Three views of one response, from narrowest to widest. */
function views(html) {
  const noComments = stripComments(html);
  const withoutTags = noComments
    .replace(SCRIPT_BLOCK, " ")
    .replace(STYLE_BLOCK, " ")
    .replace(/<[^>]+>/g, " ");
  const rendered = squash(decodeEntities(withoutTags));
  const withScripts = squash(decodeEntities(
    noComments.replace(STYLE_BLOCK, " ").replace(/<[^>]+>/g, " "),
  ));
  return { rendered, withScripts, flight: squash(jsonUnescape(withScripts)) };
}

function sentences(text) {
  return [...new Set(text.split(/(?<=[.!?])\s+/).map((line) => line.trim())
    .filter((line) => line.length >= minSentence && line.length <= maxSentence))];
}

function urlFor(route, level) {
  return `${base}${route}${level === "NONE" ? "" : `?spoilers=${level.toLowerCase()}`}`;
}

/**
 * Positive control for one detector: plant a withheld sentence in exactly one
 * place and require the matching view to see it. `rendered` must stay blind to a
 * script-only plant, otherwise the narrow view is not actually narrow.
 */
function control(html, sentence) {
  const planted = {
    rendered: html.replace("</body>", `<p>${sentence}</p></body>`),
    withScripts: html.replace("</body>", `<script>var planted = "${sentence}";</script></body>`),
    flight: html.replace("</body>", `<script>self.__next_f.push([1,"{\\"planted\\":\\"${sentence}\\"}"])</script></body>`),
    // R42 / D48: two evasions CodeQL found in the first version of this matcher.
    spacedEndTag: html.replace("</body>", `<script>var planted = "${sentence}";</script ></body>`),
    unterminated: html.replace("</body>", `<script>var planted = "${sentence}";`),
  };
  const needle = squash(sentence);
  return {
    rendered: views(planted.rendered).rendered.includes(needle),
    withScripts: views(planted.withScripts).withScripts.includes(needle),
    flight: views(planted.flight).flight.includes(needle),
    renderedBlindToScript: !views(planted.withScripts).rendered.includes(needle),
    spacedEndTagStillRead: views(planted.spacedEndTag).withScripts.includes(needle),
    renderedBlindToSpacedEndTag: !views(planted.spacedEndTag).rendered.includes(needle),
    unterminatedStillRead: views(planted.unterminated).withScripts.includes(needle),
    renderedBlindToUnterminated: !views(planted.unterminated).rendered.includes(needle),
  };
}

const report = {
  revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  playwright: require("playwright-core/package.json").version,
  base, routes, levels, sentenceWindow: { min: minSentence, max: maxSentence },
  results: [], failures: [],
};

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

function fail(name, details) {
  report.failures.push({ name, details });
  console.log(workflowError(`${name} ${JSON.stringify(details)}`));
}

try {
  for (const route of routes) {
    const raw = {};
    const dom = {};
    const domText = {};
    for (const level of levels) {
      const url = urlFor(route, level);
      const response = await fetch(url);
      if (!response.ok) {
        fail(`${route} ${level}: response not OK`, { status: response.status });
        continue;
      }
      raw[level] = await response.text();
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(1200);
      domText[level] = collapse(await page.evaluate(() => document.querySelector("main")?.innerText ?? document.body.innerText));
      dom[level] = squash(domText[level]);
      await page.close();
    }
    if (!raw.FULL) continue;

    // Sentences come from the reader's own FULL view, so "withheld" means
    // "a sentence the reader can read at FULL", not an artifact of tag stripping.
    const fullSentences = sentences(domText.FULL);
    for (const level of levels) {
      if (!raw[level]) continue;
      const levelViews = views(raw[level]);
      const hidden = fullSentences.filter((sentence) => !dom[level].includes(squash(sentence)));
      const found = { rendered: [], withScripts: [], flight: [] };
      for (const sentence of hidden) {
        for (const key of Object.keys(found)) {
          if (levelViews[key].includes(squash(sentence))) found[key].push(sentence);
        }
      }
      const row = {
        route, level,
        bytes: raw[level].length,
        domChars: domText[level].length,
        fullSentences: fullSentences.length,
        hiddenSentences: hidden.length,
        leaked: { rendered: found.rendered.length, withScripts: found.withScripts.length, flight: found.flight.length },
        samples: found.flight.slice(0, 5).map((sentence) => sentence.slice(0, 200)),
      };
      if (level !== "FULL") {
        // A level with nothing withheld proves nothing; and a level that renders
        // more than FULL would mean the boundary is inverted.
        if (hidden.length === 0) fail(`${route} ${level}: nothing withheld — vacuous check`, row);
        if (dom[level].length > dom.FULL.length) fail(`${route} ${level}: renders more than FULL`, row);
        const probe = hidden[0];
        const checks = control(raw[level], probe);
        row.controls = checks;
        for (const [name, ok] of Object.entries(checks)) {
          if (!ok) fail(`${route} ${level}: detector control failed — ${name}`, { probe: probe.slice(0, 120) });
        }
      }
      for (const [view, list] of Object.entries(found)) {
        if (list.length > 0) fail(`${route} ${level}: ${list.length} withheld sentences present in ${view}`, { samples: row.samples });
      }
      report.results.push(row);
      console.log(
        `${route} ${level} bytes=${row.bytes} dom=${row.domChars} hidden=${row.hiddenSentences}`
        + ` leaks=${row.leaked.rendered}/${row.leaked.withScripts}/${row.leaked.flight}`
        + `${row.controls ? ` controls=${Object.values(row.controls).every(Boolean) ? "ok" : "FAILED"}` : ""}`,
      );
    }
  }
} finally {
  await browser.close();
}

mkdirSync(out, { recursive: true });
writeFileSync(`${out}/summary.json`, JSON.stringify(report, null, 2));
const checked = report.results.reduce((total, row) => total + row.hiddenSentences, 0);
console.log(`\n${report.results.length} route×level rows, ${checked} withheld sentences searched, ${report.failures.length} failures.`);
process.exitCode = report.failures.length > 0 ? 1 : 0;
