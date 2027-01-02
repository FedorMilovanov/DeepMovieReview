import { claimReliability } from "@/lib/evidence-reliability";
import { trumanDoorSession } from "@/data/films/the-truman-show-session";
import { chapterUrl } from "@/lib/scripture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { essayHash, parseEssayHash, withView } from "@/lib/movie/bookmark";
import { projectParallel } from "@/data/movie/parallel";
import { portraitIndex, portraitReading } from "@/data/movie/long-portraits";
import { projectPeople } from "@/data/movie/people";
import { project } from "@/data/movie/project";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { SPOILER_LEVELS, canRevealSpoiler } from "@/lib/spoilers";
import { projectFilmModules } from "@/lib/film-module-projection";
import { silhouettes } from "@/lib/movie/silhouettes";
import type { Portrait } from "@/data/movie/portraits";
import { motives } from "@/data/movie/motives";

const film = "the-truman-show";
const draft = "the-fast-and-the-furious";

test("a cover is independent of the protected portrait and only finished manuscripts have an address", () => {
  assert.deepEqual(portraitIndex(draft), []);
  assert.equal(portraitReading(film, "sylvia", "FULL"), undefined);
  assert.equal(portraitReading(draft, "marlon", "FULL"), undefined);
  const card = portraitIndex(film).find(item => item.person === "marlon")!;
  assert.equal("chapters" in card, false);
  const article = getFilmPackageBySlug(film)!.article!;
  assert(article.sections.some(section => section.blocks.some(block => block.id === card.anchor)));
  for (const level of SPOILER_LEVELS) {
    const item = portraitReading(film, card.person, level)!;
    const cast = projectPeople(film, level, false)!;
    assert(item.chapters.every(ch => canRevealSpoiler(level, ch.level)));
    if (!canRevealSpoiler(level, "MAJOR")) {
      assert.deepEqual(item.next, { id: "evening", level: "MAJOR" });
      assert.doesNotMatch(JSON.stringify(item), /truman-ev-|даёт слово|встречи с отцом/);
      continue;
    }
    assert.equal(item.next, undefined);
    assert.equal(cast.people.find(c => c.id === card.character)?.essay, "/films/" + film + "/heroes/marlon");
    const visits = item.chapters.flatMap(ch => ch.paragraphs.flatMap(block =>
      typeof block === "object" && "meeting" in block ? [block.meeting] : []));
    assert.deepEqual(visits, [0, 1, 2]);
    assert(visits.every(index => cast.moments?.[index]));
    for (const chapter of item.chapters) {
      for (const block of chapter.paragraphs) {
        if (typeof block === "object" && "reference" in block) assert(chapterUrl(block.reference));
      }
    }
  }
});

test("Christof has two disclosure boundaries and both visits exist at the level where they appear", () => {
  const card = portraitIndex(film).find(item => item.person === "christof")!;
  const article = getFilmPackageBySlug(film)!.article!;
  const source = article.sections.find(s => s.blocks.some(b => b.id === card.anchor));
  assert.equal(source?.spoilerLevel, "ENDING");
  assert.equal(portraitReading(draft, card.person, "FULL"), undefined);
  for (const level of SPOILER_LEVELS) {
    const item = portraitReading(film, card.person, level)!;
    const cast = projectPeople(film, level, false)!;
    const middle = canRevealSpoiler(level, "MAJOR");
    const final = canRevealSpoiler(level, "ENDING");
    assert.equal(item.chapters.length, final ? 6 : middle ? 3 : 1);
    assert.equal(item.next?.level, final ? undefined : middle ? "ENDING" : "MAJOR");
    assert.equal(!!item.warning, !final);
    if (!final) assert.doesNotMatch(JSON.stringify(item), /truman-ev-storm|Утро посреди ночи/);
    const visits = item.chapters.flatMap(ch => ch.paragraphs.flatMap(b =>
      typeof b === "object" && "meeting" in b ? [b] : []));
    assert.deepEqual(visits.map(v => v.key ?? "friend"), final ? ["friend", "power"] : middle ? ["friend"] : []);
    for (const v of visits) {
      const frame = cast.encounters.find(m => m.key === (v.key ?? "friend"));
      assert(frame);
      if (v.key === "power") assert.equal(frame.sides[v.side - 1].id, card.character);
      else assert(cast.moments?.[v.meeting]);
    }
    if (final) {
      assert.equal(cast.people.find(c => c.id === card.character)?.essay, "/films/" + film + "/heroes/christof");
      assert.equal(project(level).stops[6].cues[0].conversation?.label, card.name);
    }
  }
});

test("a complete portrait can end with the author’s reading without a personal question or passage", () => {
  const { title, moment, reading, caution, evidence, other } = projectPeople(film, "FULL", false)!.people[0].portrait!;
  const note: Portrait = { title, moment, reading, caution, evidence, other };
  assert.ok(note.reading && note.caution && note.evidence.length);
  assert.equal(note.reflection, undefined);
  assert.equal(note.passage, undefined);
});

test("each full portrait has its own pair of supported readings and a distinct optical solid", () => {
  const ids = [], shapes = new Set<string>();
  for (const slug of [film, draft]) {
    const full = projectPeople(slug, "FULL", true)!;
    for (const p of full.people) {
      ids.push(p.id);
      const { question, views } = p.portrait!.motive;
      assert(question.endsWith("?"));
      assert.equal(views.length, 2);
      assert.notEqual(views[0].figure, views[1].figure);
      assert.notEqual(views[0].label, views[1].label);
      assert.notEqual(views[0].reading, views[1].reading);
      const shape = views.map((v) => v.figure).sort().join("/");
      assert(!shapes.has(shape));
      shapes.add(shape);
      for (const v of views) {
        assert(Object.hasOwn(silhouettes, v.figure));
        assert(v.evidence.length > 0);
        for (const ref of v.evidence) {
          assert(full.records[ref]?.title);
          if (slug === draft) assert(full.records[ref].href);
        }
      }
    }
  }
  assert.deepEqual(ids.sort(), Object.keys(motives).sort());
});

test("motives and their sources cannot leak through the earlier character projections", () => {
  for (const slug of [film, draft])
    for (const level of SPOILER_LEVELS.filter((v) => v !== "FULL")) {
      const snapshot = JSON.stringify(projectPeople(slug, level, true));
      for (const { question, views } of Object.values(motives)) {
        assert(!snapshot.includes(question));
        for (const view of views) assert(!snapshot.includes(view.reading));
      }
    }
});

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
      assert.equal(data.encounters.length, [1, 3, 5, 6, 6][SPOILER_LEVELS.indexOf(l)]);
      assert.deepEqual(
        data.encounters.map((m) => m.key),
        Object.keys(data.levels).filter((key) => canRevealSpoiler(l, data.levels[key])),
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
      assert(note.reading.trim() && note.caution.trim());
      assert.notEqual(note.reading.trim(), note.caution.trim());
      if (note.reflection !== undefined) assert(note.reflection.trim());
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
    if (l === "FULL") {
      assert.deepEqual(notes.filter(n => n?.citation).map(n => n!.key), ["power"]);
      const bridge = edition.stops[7].cues[1].conversation;
      assert.equal(bridge?.key, "friend");
      assert.equal(bridge?.label, "Марлон");
      assert.equal(bridge?.moment, 1);
      assert.equal(bridge?.citation, undefined);
      assert.equal(meet.find(m => m.key === "friend")?.passage?.ref, "Ефесянам 4:20–25");
    }
  }
});
test("a draft profile must not disclose what happens in the final act", () => {
  const pkg = getFilmPackageBySlug(draft)!;
  const cast = projectFilmModules(pkg.modules, "MAJOR").flatMap((m) =>
    m.kind === "characters" ? m.characters : [],
  );
  const dom = cast.find((c) => c.id === "ff-ch-dom")!;
  assert(!("arcSummary" in dom));
  const study = projectPeople(draft, "MAJOR", true)!;
  assert.doesNotMatch(JSON.stringify([dom, study]), /ff-ev-keys|ff-rel-keys|ключи|вместо ареста|Римлянам 13/i);
  assert(!study.encounters.some((m) => m.key === "power"));
  const ending = projectPeople(draft, "ENDING", true)!;
  assert(ending.encounters.find((m) => m.key === "power")?.refs.includes("ff-ev-keys"));
  assert.deepEqual(ending.moments, study.moments);
  const mia = cast.find((c) => c.id === "ff-ch-mia")!;
  assert.doesNotMatch(mia.fears ?? "", /гибел|смерт|убийств/i);
});

test("Jesse's wager stays separate from the cross-film friendship", () => {
  const truman = projectPeople(film, "MAJOR", true)!;
  const fast = projectPeople(draft, "MAJOR", true)!;
  assert.deepEqual(truman.partner?.levels, fast.levels);
  assert.deepEqual(fast.partner?.levels, truman.levels);
  assert.equal(truman.levels.stake, undefined);
  assert.equal(fast.levels.stake, "MAJOR");
  const stake = fast.encounters.find((m) => m.key === "stake")!;
  assert.deepEqual(stake.sides.map((s) => s.id), ["ff-ch-jesse", null]);
  assert.deepEqual(stake.refs, ["ff-ev-race", "ff-ev-racewars"]);
  for (const study of [truman, fast]) {
    const friend = study.encounters.find((m) => m.key === "friend")!;
    assert.deepEqual(friend.sides, study.moments![1].sides);
    assert.equal(friend.question, study.moments![1].question);
    assert.equal(study.partner?.levels.friend, "MAJOR");
  }
});

for (const arc of [
  {
    slug: film,
    participants: ["truman-ch-truman", "truman-ch-marlon"],
    times: ["09:47", "57:39", "59:51"],
    refs: [["truman-ev-beer"], ["truman-ev-marlon", "truman-ev-marlon-retake"], ["truman-ev-reunion"]],
    hidden: /Марлон|Обещание|truman-ev-marlon|обнимает отца|К разговору о Фиджи/,
    options: ["Близость", "Рекламу", "И то и другое"],
  },
  {
    slug: draft,
    participants: ["ff-ch-brian", "ff-ch-dom"],
    times: [null, null, null],
    refs: [["ff-ev-rescue"], ["ff-ev-quarter", "ff-ev-father"], ["ff-ev-reveal"]],
    hidden: /ff-ev-(quarter|father|reveal|racewars)|Винс ранен|Оба мотива|К погоне после гонки/,
    options: ["Помощь", "Расчёт", "Оба мотива"],
  },
] as const) {
  test("friendship, its two viewpoints and reader responses unlock together for " + arc.slug, () => {
    for (const l of SPOILER_LEVELS) {
      const study = projectPeople(arc.slug, l, arc.slug === draft)!;
      assert.equal(study.storyLevel, "MAJOR");
      if (!canRevealSpoiler(l, "MAJOR")) {
        assert.equal(study.moments, undefined);
        assert.equal(study.story, undefined);
        assert.doesNotMatch(JSON.stringify(study), arc.hidden);
        continue;
      }
      const { moments, story } = study;
      assert(moments && story);
      assert.equal(story.reverse.prop, arc.slug === film ? "monitor" : "radio");
      assert.equal(new Set(moments.map(m => m.outside.title)).size, 3);
      for (const { outside } of moments) {
        assert(outside.question.endsWith("?"));
        assert(outside.reading.length > 50);
        assert(!JSON.stringify(projectPeople(arc.slug, "NONE", true)).includes(outside.title));
      }
      assert.deepEqual(moments.map((m) => m.ordinal), ["01", "02", "03"]);
      assert.deepEqual(moments.map((m) => m.time), arc.times);
      assert.deepEqual(moments.map((m) => m.refs), arc.refs);
      assert.deepEqual(
        moments.map((m) => m.passage?.ref),
        [undefined, arc.slug === film ? "Ефесянам 4:20–25" : undefined, undefined],
      );
      assert.equal(new Set(moments.map((m) => m.question)).size, 3);
      for (const m of moments) {
        assert.deepEqual(m.sides.map((s) => s.id), arc.participants);
        assert.notEqual(m.sides[0].text, m.sides[1].text);
        for (const ref of m.refs) {
          assert(study.records[ref]);
          if (study.provisional) assert.equal(study.records[ref].observation, undefined);
        }
      }
      assert(story.first && story.back && story.cost && story.limit);
      assert.deepEqual(story.options, arc.options);
      assert.equal(story.answers.length, story.options.length);
      assert.equal(new Set<string>(story.answers).size, story.options.length);
      for (const answer of story.answers) assert.match(answer, /\?$/);
      assert(!("module" in story || "beats" in story));
    }
  });
}
test("references remain optional, distinct from application and resolve to whole Synodal chapters", () => {
  for (const id of [film, draft]) {
    const study = projectPeople(id, "FULL", true)!;
    for (const paragraph of [...study.people.map((p) => p.portrait!), ...study.encounters]) {
      const { passage } = paragraph;
      if (!passage) continue;
      assert.ok(passage.context && passage.application && passage.context !== passage.application);
      for (const ref of passage.contextRefs ?? []) {
        assert(passage.context.includes(ref));
        assert(chapterUrl(ref));
      }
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

test("each second look has an accessible scene and supported details from MAJOR onward", () => {
  assert.equal(projectPeople(draft, "FULL", false), null);
  for (const slug of [film, draft]) {
    const story = projectPeople(slug, "FULL", true)!.secondLook!;
    assert.equal(new Set(story.options).size, 4);
    assert.equal(new Set(story.details.map((d) => d.image)).size, 2);
    for (const level of SPOILER_LEVELS) {
      const study = projectPeople(slug, level, true)!;
      if (!canRevealSpoiler(level, "MAJOR")) {
        assert.equal(study.secondLook, undefined);
        for (const d of story.details) assert(!JSON.stringify(study).includes(d.text));
        continue;
      }
      assert.deepEqual(study.secondLook, story);
      assert(study.encounters.some((m) => m.key === story.meeting));
      if (story.moment) assert(study.moments?.[story.moment]);
      for (const d of story.details) {
        assert(d.refs.length);
        for (const id of d.refs) {
          assert(study.records[id]?.title);
          if (slug === draft && level !== "FULL") assert.equal(study.records[id].href, undefined);
          if (slug === draft && level === "FULL") {
            const host = new URL(study.records[id].href!).hostname;
            assert.equal(host, id === "ff-ev-father" ? "www.vulture.com" : "www.carsforsale.com");
          }
        }
      }
    }
  }
});

test("only the garage offers an optional reading about hearing and doing", () => {
  assert.equal(projectPeople(film, "MAJOR", true)!.secondLook!.passage, undefined);
  const passage = projectPeople(draft, "MAJOR", true)!.secondLook!.passage!;
  assert.equal(passage.ref, "Иакова 1:18–27");
  assert.equal(chapterUrl(passage.ref), "https://bible.by/syn/45/1/");
  assert(!passage.context.includes("Доминик"));
});

test("opening invitations do not give away either protected conversation", () => {
  for (const slug of [film, draft]) {
    const offer = projectParallel(slug)!;
    assert.doesNotMatch(JSON.stringify(offer), /какао|гибели отца|Линдер|избиени|гаечн/i);
    assert(!JSON.stringify(offer).includes(projectPeople(slug, "MAJOR", true)!.secondLook!.question));
  }
});

test("angles can cite only admitted evidence and obey the stills switch", () => {
  const traces = (l: typeof SPOILER_LEVELS[number]) =>
    projectPeople(film, l, false)!.encounters.find((m) => m.key === "kitchen")?.traces;
  assert.equal(traces("MINOR"), undefined);
  const original = process.env.DMR_FILM_STILLS_ENABLED;
  try {
    process.env.DMR_FILM_STILLS_ENABLED = "false";
    const text = traces("MAJOR")!;
    assert.equal(text.length, 3);
    assert(text.every((t) => !t.still && t.caption && t.time));
    assert(text[0].words);
    assert.equal(new Set(text.map((t) => t.id)).size, 3);
    for (const t of text) assert(projectPeople(film, "MAJOR", false)!.records[t.id]);
  } finally {
    if (original === undefined) delete process.env.DMR_FILM_STILLS_ENABLED;
    else process.env.DMR_FILM_STILLS_ENABLED = original;
  }
});

test("each draft citation gives the reader a research note at the selected level", () => {
  for (const level of SPOILER_LEVELS) {
    const study = projectPeople(draft, level, true)!;
    const permitted = projectFilmModules(getFilmPackageBySlug(draft)!.modules, level)
      .flatMap((m) => m.kind === "sources-method" ? m.sources : []);
    for (const r of Object.values(study.records)) {
      assert(r.research);
      assert.equal(r.observation, undefined);
      for (const link of [r, ...r.additional]) if (link.href)
        assert(permitted.some((s) => s.href === link.href));
    }
  }
  const bio = projectPeople(draft, "FULL", true)!.records["ff-ev-father"];
  assert.equal(new URL(bio.href!).hostname, "www.vulture.com");
  assert(bio.additional.some((s) => s.href && new URL(s.href).hostname === "www.imdb.com"));
});

test("a viewpoint is a location, not arbitrary return navigation", () => {
  assert.deepEqual(parseEssayHash(essayHash(draft, "road")), { slug: draft, view: "road" });
  assert.equal(withView("/dive?act=heist&spoilers=major#x", "road"), "/dive?act=heist&spoilers=major&view=road#x");
  for (const h of ["#essay", "#essay/film/", "#essay/film/road/more", "#essay/film/https:%2f%2fx", "#essay/film/road?spoilers=full"])
    assert.equal(parseEssayHash(h), null);
});

test("the scene text and the judgment do not infer a location or an exhausted alternative from isolated moments", () => {
  const pkg = getFilmPackageBySlug(film)!;
  const verdicts = pkg.modules.flatMap((m) => m.kind === "moral-analysis" ? m.events : []);
  const s = verdicts.find((event) => event.id === "truman-moral-sylvia")!;
  const k = verdicts.find((event) => event.id === "truman-moral-knife")!;
  const scene = project("MAJOR", false).stops.find((stop) => stop.id === "truman-article-cast")!;
  const note = scene.prose.find((b) => b.id === "truman-article-cast-sylvia")!;
  assert.doesNotMatch(s.act + note.text, /в библиотеке/i);
  assert(s.support?.evidenceIds?.includes("truman-ev-fiji"));
  assert.ok(k.motive);
  assert.doesNotMatch(k.motive, /исчерпаны/);
  assert.notEqual(k.confidence, "HIGH");
});

test("the two bridge readings follow the relationship, the approved image and their own evidence", () => {
  for (const l of SPOILER_LEVELS) {
    const study = projectPeople(film, l, false)!;
    assert(!projectPeople(draft, l, true)!.moments?.some(m => m.lens));
    if (!canRevealSpoiler(l, "MAJOR")) {
      assert.doesNotMatch(JSON.stringify(study), /reunion-3591|Проверить повтор|рисунок монитора/i);
      continue;
    }
    const [opening, promise, reunion] = study.moments!;
    assert.equal(opening.lens, undefined);
    const sub = promise.lens, view = reunion.lens;
    assert(sub?.kind === "subtitle" && view?.kind === "monitor");
    assert.equal(sub.time, "00:57:44");
    assert(promise.refs.includes(sub.repeat) && promise.refs.includes(sub.source));
    assert(study.records[sub.source].observation?.includes(sub.excerpt));
    assert(reunion.refs.includes(view.source));
    assert.equal(view.time, "00:59:51");
    if (view.still) {
      assert.match(view.still.src, /truman-reunion-3591/);
      assert(view.still.alt && view.still.credit);
    }
  }
  const original = process.env.DMR_FILM_STILLS_ENABLED;
  try {
    process.env.DMR_FILM_STILLS_ENABLED = "false";
    const view = projectPeople(film, "MAJOR", false)!.moments![2].lens;
    assert(view?.kind === "monitor" && !view.still && view.before && view.after);
  } finally {
    if (original === undefined) delete process.env.DMR_FILM_STILLS_ENABLED;
    else process.env.DMR_FILM_STILLS_ENABLED = original;
  }
});

test("family and bridge judgments respect the edited evidence and leave personal culpability open", () => {
  const pkg = getFilmPackageBySlug(film)!;
  const records = new Map(pkg.evidence!.map(e => [e.id, e]));
  const family = pkg.modules.flatMap(m => m.kind === "family-youth" ? m.observations : []);
  const events = pkg.modules.flatMap(m => m.kind === "moral-analysis" ? m.events : []);
  const stance = pkg.modules.flatMap(m => m.kind === "permission" ? m.assessments : [])
    .find(s => s.id === "truman-perm-lies");
  assert(stance && family.length >= 8 && events.length >= 10);
  for (const claim of [...family, ...events, stance]) {
    const basis = claimReliability(claim.support, records);
    assert(basis);
    assert.equal(claim.confidence, basis.confidence, claim.id);
  }
  for (const id of ["drowning", "marlon", "mother", "meryl"])
    assert.equal(events.find(e => e.id === "truman-moral-" + id)?.culpability, "UNCERTAIN");
  assert.doesNotMatch(JSON.stringify(events), /последним удерживал|Тридцать лет фобии/);
  const album = family.find(o => o.id === "truman-fam-mother")!;
  assert(!album.support?.evidenceIds.includes("truman-ev-conception"));
  assert.doesNotMatch(album.claim, /по команде/);
});

test("care compares separate events and quotations only after the chosen ending", () => {
  for (const slug of [film, draft]) {
    const preview = slug === draft;
    for (const level of SPOILER_LEVELS) {
      const study = projectPeople(slug, level, preview)!;
      const frame = study.encounters.find(m => m.key === "power");
      if (!canRevealSpoiler(level, "ENDING")) {
        assert(!frame);
        assert(!study.encounters.some(m => m.pair || m.revisit));
        continue;
      }
      assert(frame?.revisit && frame.refs.includes(frame.revisit.ref));
      assert(study.records[frame.revisit.ref]);
      if (preview) {
        assert.equal(frame.pair, undefined);
        assert.equal(frame.revisit.ref, "ff-ev-hijack");
        continue;
      }
      assert(frame.pair);
      assert.equal(frame.revisit.ref, "truman-ev-ferry");
      assert.deepEqual(frame.pair.map(t => t.id), ["truman-ev-exit", "truman-ev-seahaven-design"]);
      assert.deepEqual(frame.pair.map(t => t.line.time), ["01:33:16", "01:07:59"]);
      for (const t of frame.pair) {
        assert(frame.refs.includes(t.id) && frame.refs.includes(t.line.id));
        assert(study.records[t.line.id].observation?.includes(t.line.excerpt));
        assert.notEqual(t.time, t.line.time);
        if (t.still) assert(t.still.credit && t.still.alt);
      }
    }
  }
  const original = process.env.DMR_FILM_STILLS_ENABLED;
  try {
    process.env.DMR_FILM_STILLS_ENABLED = "false";
    const frame = projectPeople(film, "ENDING", false)!.encounters.find(m => m.key === "power");
    assert(frame?.pair?.every(t => !t.still && t.caption && t.line.excerpt));
  } finally {
    if (original === undefined) delete process.env.DMR_FILM_STILLS_ENABLED;
    else process.env.DMR_FILM_STILLS_ENABLED = original;
  }
});

test("opening comparisons use distinct artwork and keep edition metadata out of reader citations", () => {
  const opening = projectParallel(film)!;
  const shop = projectParallel(draft)!;
  assert.notEqual(opening.illustration, shop.illustration);
  assert(opening.links.some(s => s.label === "Фильм «Шоу Трумана» (1998)"));
  assert(shop.links.length >= 2 && shop.links.every(s => s.href?.startsWith("https://")));
  const labels = [
    ...[...opening.links, ...shop.links].map(link => link.label),
    ...Object.values(project("FULL").records).map(record => record.source),
    ...[film, draft].flatMap(slug => Object.values(projectPeople(slug, "FULL", true)!.records)
      .flatMap(record => [record.source, ...record.additional.map(link => link.label)])),
  ];
  for (const label of labels) {
    if (label) assert.doesNotMatch(label, /Viewing master|BDRip|\bMKV\b|\(EN\)/i);
  }
});

test("the published portraits use reader prose and the draft includes the people at risk", () => {
  const book = projectPeople(film, "FULL", false)!;
  const evidence = getFilmPackageBySlug(film)!.evidence!;
  for (const person of book.people) {
    const note = person.portrait!;
    for (const id of [...note.evidence, ...note.motive.views.flatMap(v => v.evidence)]) {
      const row = evidence.find(e => e.id === id)!;
      const scene = book.records[id];
      if (row.readerText) assert.equal(scene.observation, row.readerText);
      assert.doesNotMatch(scene.title + scene.observation, /офлайн-распознавание|SRT|в журнале визуальной проверки/i);
    }
  }
  assert(book.people.some(c => !c.portrait?.reflection && !c.portrait?.passage));
  const garage = projectPeople(draft, "FULL", true)!;
  const dom = garage.people.find(p => p.id === "ff-ch-dom")!.portrait!;
  for (const key of ["ff-ev-father", "ff-ev-hijack", "ff-ev-heist"]) {
    assert.ok(dom.evidence.includes(key));
    assert.ok(garage.records[key].research && !garage.records[key].observation);
  }
  assert.equal(projectPeople(draft, "FULL", false), null);
});

test("Meryl's three kitchen moments unlock with the marriage section", () => {
  const card = portraitIndex(film).find(p => p.person === "meryl")!;
  const section = getFilmPackageBySlug(film)!.article!.sections.find(s => s.blocks.some(b => b.id === card.anchor));
  assert.equal(section?.spoilerLevel, "MAJOR");
  for (const level of SPOILER_LEVELS) {
    const allowed = canRevealSpoiler(level, "MAJOR");
    const reading = portraitReading(film, card.person, level)!;
    assert.equal(reading.chapters.length, allowed ? 5 : 1);
    assert.equal(reading.next?.level, allowed ? undefined : "MAJOR");
    const scene = projectPeople(film, level, false)!.encounters.find(m => m.key === "kitchen");
    assert.equal(scene?.traces?.length, allowed ? 3 : undefined);
    if (allowed) assert.equal(project(level).stops[3].cues[0].conversation?.label, card.name);
  }
});
