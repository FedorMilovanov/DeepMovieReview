import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withSpoilerQuery } from "../src/lib/spoilers.ts";

/**
 * The production dossier is a second readable layer that ends with a link back
 * to the article. Two things about that link are easy to get wrong and both
 * were: it pointed at `/films/:slug/article` (a permanent redirect, so every
 * reader took an extra hop) and it dropped the spoiler level, so a reader who
 * had opened the full article was returned to a re-gated one.
 *
 * Source-level pins, because the behaviour is a server-rendered href and the
 * unit under test is the wiring rather than React itself.
 */

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const view = source("src/components/film-article/production-view.tsx");
const page = source("src/app/films/[slug]/making/page.tsx");

test("the dossier never links at the retired /article address", () => {
  assert.ok(!view.includes("/article`"), "production-view still builds a /article href");
  assert.ok(!view.includes("/article\""), "production-view still builds a /article href");
  // The route must remain a redirect, so anything still linking at it keeps working.
  const legacy = source("src/app/films/[slug]/article/page.tsx");
  assert.match(legacy, /permanentRedirect\(/, "the legacy /article address stopped redirecting");
});

test("the way back keeps the spoiler level the reader arrived with", () => {
  assert.match(view, /withSpoilerQuery\(`\/films\/\$\{filmSlug\}`, spoilerLevel \?\? "NONE"\)/);
  // Passed from the route, parsed with the shared helper rather than by hand.
  assert.match(page, /parseSpoilerLevel\(query\.spoilers\)/);
  assert.match(page, /spoilerLevel=\{parseSpoilerLevel\(query\.spoilers\)\}/);
});

test("the link format matches what the reader page itself emits", () => {
  assert.equal(withSpoilerQuery("/films/the-truman-show", "FULL"), "/films/the-truman-show?spoilers=full");
  assert.equal(withSpoilerQuery("/films/the-truman-show", "NONE"), "/films/the-truman-show");
  // NONE must not leave a dangling `?`, and a stale higher level must be replaced.
  assert.equal(
    withSpoilerQuery("/films/x?spoilers=full", "NONE"),
    "/films/x",
    "a stale level survived the rewrite",
  );
  assert.equal(
    withSpoilerQuery("/films/x?spoilers=full", "MINOR"),
    "/films/x?spoilers=minor",
  );
});
