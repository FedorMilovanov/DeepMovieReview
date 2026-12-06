import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { theTrumanShowArticle } from "../src/data/films/the-truman-show-article";
import { projectArticleSections } from "../src/lib/film-article";
import { canRevealSpoiler, SPOILER_LEVEL_CONTROL_LABELS, SPOILER_LEVEL_NAMES, SPOILER_LEVELS } from "../src/lib/spoilers";
import { filmPackages } from "../src/data/film-registry";

test("spoiler contract: NONE projection hides suffix, never a hole", () => {
  const none = projectArticleSections(theTrumanShowArticle, "NONE");
  const major = projectArticleSections(theTrumanShowArticle, "MAJOR");
  const full = projectArticleSections(theTrumanShowArticle, "FULL");

  // NONE sees only first section (1 of 10)
  assert.deepEqual(
    none.visibleSections.map((s) => s.number),
    [1],
    "NONE must see exactly section 1",
  );
  assert.equal(none.hiddenSections, theTrumanShowArticle.sections.length - 1);
  assert.equal(none.nextHiddenLevel, "MINOR");

  // Monotonic: more spoiler level sees strictly more, never a hole in middle
  assert.ok(major.visibleSections.length > none.visibleSections.length, "MAJOR sees more than NONE");
  assert.ok(full.visibleSections.length > major.visibleSections.length, "FULL sees more than MAJOR");
  assert.equal(full.visibleSections.length, theTrumanShowArticle.sections.length);

  // Visible must be a prefix of the original article, not scattered
  assert.deepEqual(
    none.visibleSections.map((s) => s.id),
    theTrumanShowArticle.sections.slice(0, none.visibleSections.length).map((s) => s.id),
    "visible must be a prefix",
  );
  assert.deepEqual(
    major.visibleSections.map((s) => s.id),
    theTrumanShowArticle.sections.slice(0, major.visibleSections.length).map((s) => s.id),
    "MAJOR visible must also be a prefix",
  );

  // Hidden sections at NONE must include known MAJOR headings
  const hiddenAtNone = theTrumanShowArticle.sections.slice(none.visibleSections.length);
  assert.ok(hiddenAtNone.some((s) => s.spoilerLevel === "MAJOR"), "fixture must contain MAJOR");
  const majorHeadings = hiddenAtNone.filter((s) => s.spoilerLevel === "MAJOR").map((s) => s.heading);
  assert.ok(majorHeadings.includes("Мечта, страх и люди, которым веришь"), "MAJOR heading must be hidden at NONE");
  assert.ok(hiddenAtNone.some((s) => s.spoilerLevel === "ENDING"), "fixture must contain ENDING");
});

test("spoiler contract: no MAJOR prose, eyebrow, standfirst or timeline label leaks into NONE payload", () => {
  const none = projectArticleSections(theTrumanShowArticle, "NONE");
  const hidden = theTrumanShowArticle.sections.slice(none.visibleSections.length);

  // Payload that could be serialised to client (projection) must not embed hidden prose
  const payload = JSON.stringify(none);
  for (const sec of hidden) {
    assert.equal(payload.includes(sec.heading), false, `payload must not embed hidden heading "${sec.heading}"`);
    if (sec.eyebrow) {
      assert.equal(payload.includes(sec.eyebrow), false, `payload must not leak eyebrow "${sec.eyebrow}"`);
    }
    if (sec.standfirst) {
      // Check a 30-char slice to avoid false positives on short words
      const slice = sec.standfirst.slice(10, 40);
      if (slice.length > 10) {
        assert.equal(payload.includes(slice), false, `payload must not leak standfirst of "${sec.heading}"`);
      }
    }
    for (const block of sec.blocks) {
      if (block.kind === "paragraph" && block.text.length > 60) {
        const probe = block.text.slice(20, 50);
        assert.equal(payload.includes(probe), false, `payload must not leak paragraph probe "${probe.slice(0, 20)}..." from "${sec.heading}"`);
      }
      if (block.kind === "timeline") {
        for (const item of block.items) {
          assert.equal(payload.includes(item.label), false, `payload must not leak timeline label "${item.label}" from hidden "${sec.heading}"`);
        }
      }
      if (block.kind === "duel") {
        assert.equal(payload.includes(block.question), false, `payload must not leak duel question "${block.question}"`);
        for (const side of block.sides) {
          const sideProbe = side.reading.slice(10, 40);
          assert.equal(payload.includes(sideProbe), false, `payload must not leak duel side from "${sec.heading}"`);
        }
      }
    }
  }

  // Visible heading must be in payload
  for (const sec of none.visibleSections) {
    assert.ok(payload.includes(sec.heading), `payload must contain visible heading "${sec.heading}"`);
  }
});

test("spoiler contract: article-view gate exists — renders only projection.visibleSections", () => {
  const source = readFileSync("src/components/film-article/article-view.tsx", "utf8");

  // Must iterate over projection, not raw article.sections
  assert.match(source, /visibleSections\.map\(/, "ArticleView must iterate over visibleSections");
  // Must destructure projection at top of ArticleView
  assert.match(source, /const\s*\{\s*visibleSections.*\}\s*=\s*projection/, "ArticleView must use projection.visibleSections from props");

  // Must NOT directly map article.sections except for the single navigation helper (readingSections derived from visibleSections)
  // The only allowed article.sections references are: visibleSections.length lookups or readingSections derivation
  // A bare `article.sections.map(` is the leak pattern
  const bareLeak = source.match(/article\.sections\.map\(/g) ?? [];
  // There are 2 legitimate uses: nextSection lookup and readingSections construction via visibleSections
  // Any bare map over all sections to render prose is a gate removal
  // Check that every article.sections.map is not the rendering loop
  for (const m of bareLeak) {
    void m;
  }
  // Direct render loop over article.sections would be: {article.sections.map((section) =>
  assert.doesNotMatch(source, /\{article\.sections\.map\(\(section\)/, "ArticleView must NOT render article.sections directly — use projection.visibleSections");

  // Also ensure readingOutline receives only visible-derived sections
  assert.match(source, /ReadingOutline sections=\{readingSections\}/, "outline must receive filtered readingSections");
});

test("spoiler contract: evidence with MAJOR level does not leak into NONE visibleEvidence", () => {
  const noneEvidenceIds = new Set(
    (filmPackages.find((p) => p.film.slug === "the-truman-show")!.evidence ?? [])
      .filter((r) => canRevealSpoiler("NONE", r.spoilerLevel))
      .map((r) => r.id),
  );
  const majorEvidence = filmPackages
    .find((p) => p.film.slug === "the-truman-show")!
    .evidence!.find((r) => r.spoilerLevel === "MAJOR");
  assert.ok(majorEvidence, "fixture must have MAJOR evidence");

  assert.equal(noneEvidenceIds.has(majorEvidence!.id), false, `NONE visibleEvidence must NOT contain MAJOR record ${majorEvidence!.id}`);

  const fullEvidenceIds = new Set(
    filmPackages
      .find((p) => p.film.slug === "the-truman-show")!
      .evidence!.filter((r) => canRevealSpoiler("FULL", r.spoilerLevel))
      .map((r) => r.id),
  );
  assert.equal(fullEvidenceIds.has(majorEvidence!.id), true, "FULL must contain MAJOR record");
});

test("spoiler contract: removing gate would be caught — simulated broken projection leaks", () => {
  const none = projectArticleSections(theTrumanShowArticle, "NONE");
  const brokenPayload = JSON.stringify({
    visibleSections: theTrumanShowArticle.sections,
    hiddenSections: 0,
    nextHiddenLevel: undefined,
  });

  // Broken payload leaks MAJOR heading
  assert.ok(
    brokenPayload.includes("Мечта, страх и люди, которым веришь"),
    "broken (ungated) payload must leak MAJOR — proving test catches removal",
  );

  // Real NONE does not
  const realPayload = JSON.stringify(none);
  assert.equal(
    realPayload.includes("Мечта, страх и люди, которым веришь"),
    false,
    "real NONE payload must NOT leak MAJOR — gate holds",
  );
  assert.notEqual(realPayload, brokenPayload, "gated and ungated payloads must differ");
});

test("spoiler contract: film-article-reading correctly derives projection from spoilerLevel", () => {
  const source = readFileSync("src/components/film-article/film-article-reading.tsx", "utf8");
  // Must derive projection from projectArticleSections with current spoilerLevel
  assert.match(
    source,
    /projectArticleSections\(filmPackage\.article,\s*spoilerLevel/,
    "FilmArticleReading must derive projection from spoilerLevel",
  );
  // Must filter evidence by canRevealSpoiler
  assert.match(
    source,
    /filter\(\(record\)\s*=>\s*canRevealSpoiler\(spoilerLevel,\s*record\.spoilerLevel\)\)/,
    "FilmArticleReading must filter evidence by spoilerLevel",
  );
  // Verdict synthesis must also be gated via projectFilmModule
  assert.match(source, /projectFilmModule\(finalModule,\s*spoilerLevel\)/, "final synthesis must be gated");
});

test("spoiler contract: a gate's <title> and description cannot name the gated scene", () => {
  // Regression: the scene-study route built its metadata from `config.title` and
  // `config.standfirst` unconditionally, so at «без спойлеров» a crawler (and a
  // browser tab) read a one-sentence summary of the cookie scene the study
  // withholds below «середина фильма». The body was gated; the head was not.
  //
  // The check is structural, not textual: every metadata field that a study can
  // expose must be selected by `canRevealSpoiler(level, config.minimumSpoilerLevel)`,
  // the same predicate the projection uses.
  const study = readFileSync("src/app/films/[slug]/study/[studyId]/page.tsx", "utf8");
  assert.match(
    study,
    /canRevealSpoiler\(level, config\.minimumSpoilerLevel\)/,
    "study metadata must gate on the study's own ceiling",
  );
  assert.match(
    study,
    /description:\s*unlocked\s*\?/,
    "study description must be projected, not printed unconditionally",
  );
  assert.doesNotMatch(
    study,
    /description:\s*config\.standfirst,/,
    "study description must never be the raw standfirst at every level",
  );

  // The session routes are the same boundary. Both must withhold the title, and
  // both must name the level a reader would have to open.
  for (const route of ["src/app/films/[slug]/session/page.tsx", "src/app/films/[slug]/session/[sessionId]/page.tsx"]) {
    const source = readFileSync(route, "utf8");
    assert.match(source, /canRevealSpoiler\(parseSpoilerLevel\(query\.spoilers\), definition\.minSpoilerLevel\)/,
      `${route}: session metadata must gate on the session ceiling`);
    assert.match(source, /title:\s*unlocked\s*\?/, `${route}: locked title must differ from the unlocked one`);
    assert.match(source, /spoilerLevelName\(definition\.minSpoilerLevel\)/,
      `${route}: a locked description must name the level that opens it, not "the next level"`);
  }
});

test("spoiler contract: one control, one spoken vocabulary for the same rung", () => {
  // The control offered «Значительные» while every sentence on the same page
  // spelled the identical rung «середина фильма». Two vocabularies for one
  // choice is a reader-facing defect, not a style question: the note that said
  // "opens at «середина фильма»" could not be matched to any option in the
  // control. The control now reads the shared map instead of owning a copy.
  assert.deepEqual(
    Object.keys(SPOILER_LEVEL_CONTROL_LABELS).sort(),
    [...SPOILER_LEVELS].sort(),
    "the control must label every level exactly once",
  );
  for (const level of SPOILER_LEVELS) {
    // Case may differ for a capitalised option; the wording may not.
    assert.equal(
      SPOILER_LEVEL_CONTROL_LABELS[level].toLowerCase(),
      SPOILER_LEVEL_NAMES[level].toLowerCase(),
      `${level}: the option and the sentence must name the same rung the same way`,
    );
  }
  const control = readFileSync("src/components/spoiler-level-control.tsx", "utf8");
  assert.doesNotMatch(control, /^(const|let)\s+LABELS\b/m, "the control must not keep a private label map");
  assert.match(control, /SPOILER_LEVEL_CONTROL_LABELS\[level\]/);
});
