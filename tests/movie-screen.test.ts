import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { hasScreening, project, publication } from "@/data/movie/project";
import { SCREENING_SLUG, watchPath } from "@/lib/movie-path";
import { SPOILER_LEVELS, canRevealSpoiler } from "@/lib/spoilers";

test("the scene reader follows the locked, published article and no preview film", () => {
  assert(hasScreening(SCREENING_SLUG));
  for (const slug of ["pilot-film", "the-fast-and-the-furious", "other", "", "__proto__"]) {
    assert.equal(hasScreening(slug), false);
    assert.equal(watchPath(slug), null);
  }
  assert.equal(watchPath(SCREENING_SLUG), "/films/the-truman-show/watch");
  assert.deepEqual(publication().levels, [0, 1, 2, 2, 3, 3, 3, 3, 3, 4]);
});

for (const [i, level] of SPOILER_LEVELS.entries()) {
  test("movie projection at " + level + " contains only the permitted edition", () => {
    const { stops, images, records, joins } = project(level, true);
    const pairs = [[1, 2], [3, 5], [4, 8], [1, 10]];
    assert.deepEqual(
      joins.map(({ points }) => points.map(({ part }) => part + 1)),
      pairs.slice(0, [0, 1, 1, 3, 4][i]),
    );
    assert.deepEqual(project(level, false).joins, joins);
    for (const { points } of joins) {
      for (const { part, view } of points) {
        const cue = stops[part].cues[view];
        assert(cue.refs.length > 0);
        assert(images[cue.img].src.startsWith("/movie/objects/"));
      }
    }
    const pkg = getFilmPackageBySlug(SCREENING_SLUG)!;
    const visible = pkg.article!.sections.filter((s) => canRevealSpoiler(level, s.spoilerLevel));
    assert.deepEqual(
      stops.map((s) => s.id),
      visible.map((s) => s.id),
    );
    assert.equal(stops.length, [1, 2, 4, 9, 10][i]);
    assert.equal(Object.keys(records).length, [7, 20, 41, 52, 53][i]);
    assert.deepEqual(
      new Set(Object.keys(records)),
      new Set(pkg.evidence!.filter((e) => canRevealSpoiler(level, e.spoilerLevel)).map((e) => e.id)),
    );
    assert.equal(stops.filter((s) => s.appraisal).length, Number(level === "FULL"));
    for (const [j, s] of stops.entries()) {
      assert.equal(s.cues.length, 3);
      assert.deepEqual(
        s.manuscript.map((b) => b.text),
        visible[j].blocks.flatMap((b) => (b.kind === "paragraph" ? [b.text] : [])),
      );
      for (const cue of s.cues) {
        assert(images[cue.img]?.alt);
        if (cue.backdrop) assert(images[cue.backdrop]);
      }
      for (const key of s.pair?.ids ?? []) assert(images[key]?.src.startsWith("/film-stills/"));
      for (const id of [
        ...s.shots,
        ...s.cues.flatMap((c) => c.refs),
        ...s.manuscript.flatMap((b) => [...b.refs, ...b.counters]),
      ])
        assert(records[id], id);
    }
    for (const [key, image] of Object.entries(images)) {
      if (key.startsWith("truman-ev-")) assert(records[key]);
      else assert(existsSync("public" + image.src), image.src);
    }
  });
}
test("every observation can be read even when the frame service is disabled", () => {
  for (const enabled of [true, false]) {
    const { stops, records, images } = project("FULL", enabled);
    assert.equal(stops.flatMap((s) => s.prose).length, 40);
    assert.equal(stops.flatMap((s) => s.manuscript).length, 83);
    assert.equal(stops.at(-1)?.appraisal?.facets.length, 6);
    assert.equal(stops.filter((s) => s.pair).length, enabled ? 6 : 0);
    const windows = Object.values(records).filter((n) => n.detail);
    assert.equal(windows.length, enabled ? 6 : 0);
    for (const n of windows) {
      assert(images[n.id]);
      assert(n.detail!.scale > 1 && [n.detail!.x, n.detail!.y].every((v) => v >= 0 && v <= 100));
      if (n.detail!.reading) assert(n.commentary?.url.startsWith("https://"));
    }
    assert.equal(
      Object.values(images).filter((i) => i.src.startsWith("/film-stills/")).length,
      enabled ? 17 : 0,
    );
    assert.deepEqual(
      stops.filter((s) => s.object !== "plate").map((s) => s.object),
      ["lamp", "rain", "globe", "kitchen", "theatre", "projector", "seat", "television"],
    );
    const reachable = new Set(
      stops.flatMap((s) => [
        ...s.shots,
        ...s.cues.flatMap((c) => c.refs),
        ...s.manuscript.flatMap((b) => [...b.refs, ...b.counters]),
      ]),
    );
    assert.deepEqual(reachable, new Set(Object.keys(records)));
  }
});
