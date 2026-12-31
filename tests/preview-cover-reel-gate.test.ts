import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getCoverReel, getDraftCoverReelEntries } from "../src/data/cover-reel";
import { GET } from "../src/app/api/preview-cover-reel/route";

// Shape-(1) preview fix (docs/77): the static published projection of `/` is
// built once, at build time, so the only draft cards a reader can ever see must
// arrive per request through the runtime-gated handler. These tests pin both
// halves of that contract.

const DRAFT_SLUG = "the-fast-and-the-furious";

function productionWithFlag(flag: "true" | undefined) {
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  if (flag === undefined) delete process.env.DMR_PREVIEW_CONTENT_ENABLED;
  else process.env.DMR_PREVIEW_CONTENT_ENABLED = flag;
}

test("the static projection never carries a draft card, even with the gate wide open", () => {
  productionWithFlag("true");
  const reel = getCoverReel();
  assert.ok(reel.length >= 1, "the published card is always there");
  assert.equal(reel.some((entry) => entry.slug === DRAFT_SLUG), false,
    "a draft card in the static projection is the frozen build-time leak");
  for (const entry of reel) assert.ok(entry.href, "published cards link to their film");
});

test("the draft half exists, is marked as a draft, and links nowhere", () => {
  const drafts = getDraftCoverReelEntries();
  assert.deepEqual(drafts.map((entry) => entry.slug), [DRAFT_SLUG]);
  assert.equal(drafts[0].statusLabel, "В разработке");
  assert.equal(drafts[0].href, undefined);
});

test("the runtime gate is read per request, not per build", async () => {
  productionWithFlag(undefined);
  const closed = await GET();
  assert.deepEqual(await closed.json(), { entries: [] },
    "an opt-out runtime must return nothing");

  productionWithFlag("true");
  const open = await GET();
  const body = await open.json();
  assert.equal(body.entries.length, 1, "the open gate serves the draft layer");
  assert.equal(body.entries[0].slug, DRAFT_SLUG);
});

test("the projection module cannot read the runtime flag at all", () => {
  const source = readFileSync("src/data/cover-reel.ts", "utf8");
  assert.doesNotMatch(source, /isPreviewContentEnabled|process\.env/,
    "a flag read in this module reintroduces the frozen-build leak class");
});

// W04: public showcase artwork is a safe projection; draft material remains gated.
test("featured film projects original illustration only for published entries", () => {
  const published = getCoverReel();
  const truman = published.find(entry => entry.slug === "the-truman-show");
  assert.ok(truman?.featuredArt);
  assert.equal(truman.featuredArt.src, "/art/truman-home-hero.jpg");
  assert.match(truman.featuredArt.alt, /не кадр из фильма/);
  assert.ok(truman.teaser);
  for (const draft of getDraftCoverReelEntries()) {
    assert.equal(draft.href, undefined);
    assert.equal(draft.teaser, undefined);
    assert.equal(draft.featuredArt, undefined);
  }
});

test("the trust comparison keeps its two perspectives and provenance separate", () => {
  const released = getCoverReel()[0].parallel!;
  const candidate = getDraftCoverReelEntries()[0].parallel!;
  assert.equal(released.topic, candidate.topic);
  assert.equal(released.instrument, "camera");
  assert.equal(released.essay, undefined);
  assert.equal(candidate.instrument, "dial");
  assert.equal(candidate.provisional, true);
  assert.equal(candidate.essay?.views.length, 2);
  assert.equal(candidate.dive, "/films/the-fast-and-the-furious/dive?act=heist");
  assert.equal(released.readings.length, 3);
  assert.equal(candidate.readings.length, 3);
  assert(!JSON.stringify(released).includes("Брайан"));
  assert(candidate.notes.every(n => n.id.startsWith("ff-")));
  assert(released.notes.every(n => n.id.startsWith("truman-")));
});
