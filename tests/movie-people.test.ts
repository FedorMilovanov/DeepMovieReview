import { trumanDoorSession } from "@/data/films/the-truman-show-session";
import { chapterUrl } from "@/lib/scripture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { projectPeople } from "@/data/movie/people";
import { project } from "@/data/movie/project";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { SPOILER_LEVELS, canRevealSpoiler } from "@/lib/spoilers";
import { projectFilmModules } from "@/lib/film-module-projection";

const film = "the-truman-show";
const draft = "the-fast-and-the-furious";

test("the public character reader cannot announce, project or cross into a draft", () => {
  for (const l of SPOILER_LEVELS) {
    for (const id of ["pilot-film", draft, "constructor", "__proto__", "unknown"]) {
      assert.equal(projectPeople(id, l, false), null);
    }
    const truman = projectPeople(film, l, false)!;
    assert.equal(truman.partner, undefined);
    assert.doesNotMatch(JSON.stringify(truman), /Форсаж|ff-ch-|the-fast-and-the-furious|Брайан/);
  }
});

for (const [slug, count] of [
  [film, 6],
  [draft, 5],
] as const) {
  test("meetings and full portraits follow both scene and character permissions for " + slug, () => {
    const pkg = getFilmPackageBySlug(slug)!;
    for (const l of SPOILER_LEVELS) {
      const data = projectPeople(slug, l, true)!;
      assert.equal(data.provisional, slug === draft);
      assert.equal(data.partner?.slug, slug === film ? draft : film);
      const cast = projectFilmModules(pkg.modules, l).flatMap((m) =>
        m.kind === "characters" ? m.characters : [],
      );
      assert.deepEqual(
        data.people.map((c) => c.id),
        cast.map((c) => c.id),
      );
      if (l !== "FULL") assert(!JSON.stringify(data).includes('"portrait"'));
      else assert.equal(data.people.length, count);
      for (const [id] of Object.entries(data.records)) {
        const e = pkg.evidence!.find((e) => e.id === id)!;
        const scene = pkg.scenes!.find((s) => s.id === e.sceneId)!;
        assert(canRevealSpoiler(l, e.spoilerLevel));
        assert(canRevealSpoiler(l, scene.spoilerLevel));
      }
      assert.equal(
        data.encounters.length,
        (slug === film ? [1, 3, 5, 6, 6] : [1, 3, 4, 5, 5])[SPOILER_LEVELS.indexOf(l)],
      );
      for (const m of data.encounters) {
        assert.equal(m.sides.length, 2);
        for (const s of m.sides) assert(s.id === null || cast.some((c) => c.id === s.id));
        for (const ref of m.refs) assert(data.records[ref]);
      }
    }
    const full = projectPeople(slug, "FULL", true)!;
    for (const [k, l] of Object.entries(full.partner!.levels)) {
      const peer = projectPeople(full.partner!.slug, l, true)!;
      assert(peer.encounters.some((m) => m.key === k));
      const lower = SPOILER_LEVELS[SPOILER_LEVELS.indexOf(l) - 1];
      if (lower) assert(!projectPeople(peer.slug, lower, true)!.encounters.some((m) => m.key === k));
    }
    for (const c of full.people) {
      const note = c.portrait!;
      assert(note.caution && note.reflection);
      assert(note.evidence.length > 0 && note.evidence.every((id) => full.records[id]));
      assert(full.people.some((x) => x.id === note.other && x.id !== c.id));
      assert(full.encounters.some((m) => m.sides.some((s) => s.id === c.id)));
      if (slug === film) {
        const [part, look] = note.scene!;
        assert(project("FULL").stops[part - 1].cues[look - 1].refs.some((id) => note.evidence.includes(id)));
      } else assert.equal(note.scene, undefined);
    }
  });
}
test("the selected marginal references lead to the matching permitted readings", () => {
  for (const l of SPOILER_LEVELS) {
    const edition = project(l);
    const meet = projectPeople(film, l, false)!.encounters;
    const notes = edition.stops.flatMap((s) => s.cues.map((c) => c.conversation));
    for (const n of notes) {
      if (!n) continue;
      const m = meet.find((frame) => frame.key === n.key);
      assert(m);
      if (n.citation)
        assert.equal(n.citation, m.passage?.ref.replace("Ефесянам", "Еф.").replace("Марк", "Мк."));
    }
    if (l === "FULL")
      assert.deepEqual(
        notes.filter((n) => n?.citation).map((n) => n!.key),
        ["power", "friend"],
      );
  }
});
test("a draft profile must not disclose what happens in the final act", () => {
  const pkg = getFilmPackageBySlug(draft)!;
  const cast = projectFilmModules(pkg.modules, "MAJOR").flatMap((m) =>
    m.kind === "characters" ? m.characters : [],
  );
  const dom = cast.find((c) => c.id === "ff-ch-dom")!;
  assert(!("arcSummary" in dom));
  const mia = cast.find((c) => c.id === "ff-ch-mia")!;
  assert.doesNotMatch(mia.fears ?? "", /гибел|смерт|убийств/i);
});

test("a friendship is a reading of three evidenced events, after permission only", () => {
  for (const l of SPOILER_LEVELS) {
    const study = projectPeople(film, l, false)!;
    if (!canRevealSpoiler(l, "MAJOR")) {
      assert.equal(study.moments, undefined);
      assert.doesNotMatch(JSON.stringify(study), /Марлон|Обещание|truman-ev-marlon|обнимает отца/);
      continue;
    }
    const moments = study.moments!;
    assert.deepEqual(
      moments.map((m) => m.time),
      ["09:47", "57:39", "59:51"],
    );
    assert.deepEqual(
      moments.map((m) => m.refs.length),
      [1, 2, 1],
    );
    assert.deepEqual(
      moments.map((m) => m.passage?.ref),
      [undefined, "Ефесянам 4:20–25", undefined],
    );
    for (const m of moments) {
      assert(m.refs.every((ref) => study.records[ref]));
      assert.deepEqual(
        m.sides.map((s) => s.id),
        ["truman-ch-truman", "truman-ch-marlon"],
      );
    }
  }
  assert.equal(projectPeople(draft, "FULL", true)?.moments, undefined);
});
test("references remain optional, distinct from application and resolve to whole Synodal chapters", () => {
  for (const id of [film, draft]) {
    const study = projectPeople(id, "FULL", true)!;
    for (const paragraph of [...study.people.map((p) => p.portrait!), ...study.encounters]) {
      const { passage } = paragraph;
      if (!passage) continue;
      assert.ok(passage.context && passage.application && passage.context !== passage.application);
      assert.match(chapterUrl(passage.ref)!, /^https:\/\/bible\.by\/syn\/\d+\/\d+\/$/);
    }
    for (const c of study.people.filter((c) =>
      ["truman-ch-mother", "truman-ch-meryl", "ff-ch-letty"].includes(c.id),
    ))
      assert.equal(c.portrait!.passage, undefined);
    assert.equal(study.encounters.find((m) => m.key === "kitchen")!.passage, undefined);
  }
  for (const s of project("FULL").stops) {
    for (const block of [...s.manuscript, ...s.prose, ...(s.aside ? [s.aside] : [])])
      for (const ref of block.scriptureRefs ?? []) {
        assert.ok(block.text.includes(ref));
        assert.ok(chapterUrl(ref));
      }
    for (const cue of s.cues)
      for (const ref of cue.scriptureRefs ?? []) {
        assert(cue.words.includes(ref));
        assert.ok(chapterUrl(ref));
      }
  }
  assert.equal(chapterUrl("Псалом 138:9–10"), "https://bible.by/syn/19/138/");
  assert.equal(chapterUrl("Иоанн 8:31–36"), "https://bible.by/syn/43/8/");
  assert.equal(chapterUrl("unknown:2"), undefined);
});

test("the session keeps the disciples' request and Christ's answer together", () => {
  const aside = trumanDoorSession.threshold.questions.find((q) => q.aside)?.aside;
  assert.ok(aside);
  assert.deepEqual(aside.scriptureRefs, ["Марк 10:35–45"]);
  assert.match(aside.text, /Иаков и Иоанн.*искупления многих.*Марк 10:35–45/);
  assert.equal(chapterUrl(aside.scriptureRefs[0]), "https://bible.by/syn/41/10/");
});
