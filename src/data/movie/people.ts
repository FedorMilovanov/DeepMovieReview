import { portraitIndex } from "./long-portraits";
import { readerSource } from "./reader-source";
import { filmStillsServable } from "@/data/site-config";
import { projectArticleSections } from "@/lib/film-article";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { projectFilmModules } from "@/lib/film-module-projection";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { SCREENING_SLUG } from "@/lib/movie-path";
import { type Trace, loyalty, homeMeetings, raceMeetings } from "./meetings";
import { formatTimecode } from "@/lib/timecode";
import { portraits } from "./portraits";
import { motives } from "./motives";
import { kitchen, garage } from "./reconsider";

// Keep the draft key, all late material and the joins on the server. An
// alternative film is a new reading with its own disclosure boundary.
const films = [
  { slug: SCREENING_SLUG, prefix: "truman", meetings: homeMeetings, story: loyalty.bridge, secondLook: kitchen },
  { slug: "the-fast-and-the-furious", prefix: "ff", meetings: raceMeetings, story: loyalty.garage, secondLook: garage },
];

function available(slug: string, preview: boolean) {
  const item = films.find((f) => f.slug === slug);
  if (!item) return;
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || (pkg.film.status !== "published" && !preview)) return;
  return { item, pkg };
}

// A draft can be discussed without treating a paraphrase as a verified
// observation or sending full-plot source pages into a lower edition.
const researchNotes: Record<string, string> = {
  "ff-ev-cover": "Знакомство в лавке происходит во время работы Брайана под прикрытием.",
  "ff-ev-team": "Мия работает в семейной лавке. Знакомство с ней сближает Брайана с окружением Доминика.",
  "ff-ev-race": "Брайан ставит на кон свою машину. Во время заезда на экране ноутбука появляется предупреждение.",
  "ff-ev-date": "Мия делает исключение из своего правила и идёт на свидание с Брайаном.",
  "ff-ev-bbq": "За семейным столом молится тот, кто первым протянул руку к еде.",
  "ff-ev-grace": "Джесси благодарит за детали двигателя. Летти отвечает шуткой о богах машин.",
  "ff-ev-letty": "Летти сама участвует в гонках. По её шутке нельзя судить о её вере.",
  "ff-ev-quarter": "Доминик говорит Брайану, что на короткое время заезда ему удаётся забыть обо всех заботах.",
  "ff-ev-father": "О гибели отца и нападении на Линдера мы узнаём из рассказа Доминика. Версии Линдера здесь нет.",
  "ff-ev-charger": "В гараже Доминик показывает машину, которую собирал вместе с отцом.",
  "ff-ev-rescue": "Когда появляется полиция, Брайан увозит Доминика на своей машине.",
  "ff-ev-racewars": "Джесси рискует отцовской машиной, хотя слышал предупреждение о сопернике.",
  "ff-ev-heist": "Во время последнего налёта водитель отстреливается. Винс повисает на грузовике, Доминик пытается его спасти.",
  "ff-ev-hijack": "При нападении на грузовик в опасности оказывается водитель.",
  "ff-ev-reveal": "Вызывая помощь раненому Винсу, Брайан при Доминике сообщает, что он полицейский.",
  "ff-ev-keys": "У переезда Брайан отдаёт Доминику ключи. О причинах этого решения приходится судить отдельно.",
  "ff-ev-heart": "Узнав о свидании, Доминик предупреждает Брайана, что заступится за сестру.",
  "ff-ev-jesse": "Джесси возвращается за помощью. Вскоре его убивают.",
};

// Reader headings can differ from the research ledger without changing its observations.
const sceneHeadings: Record<string, string> = {
  "truman-ev-marlon": "Слово Марлона",
  "truman-ev-sylvia": "Предупреждение Сильвии",
  "truman-ev-album": "Семейный альбом",
  "truman-ev-light-explanation": "Новость по радио",
  "truman-ev-knife-call": "Просьба о помощи",
  "truman-ev-cocoa-subtitles": "Рекламная пауза",
  "truman-ev-mococoa": "Мэрил на кухне",
  "ff-ev-heist": "Винс на двери грузовика",
};

type Citation = { label: string; href?: string };
type Basis = {
  title: string; observation?: string; research?: string;
  source?: string; href?: string; additional: Citation[];
};

export function projectPeople(slug: string, level: SpoilerLevel, preview: boolean) {
  const selected = available(slug, preview);
  if (!selected) return null;
  const { item, pkg } = selected;
  const other = films.find((f) => f.slug !== slug);
  const partner = other && available(other.slug, preview)?.pkg.film;
  const modules = projectFilmModules(pkg.modules, level);
  const cast = modules.flatMap((m) => (m.kind === "characters" ? m.characters : []));
  const sources = modules.flatMap((m) => (m.kind === "sources-method" ? m.sources : []));
  const ids = new Set(cast.map((c) => c.id));
  const provisional = pkg.research?.state === "SECONDARY_SOURCES";
  const records: Record<string, Basis> = {};
  const frames = new Map((pkg.article && filmStillsServable()
    ? projectArticleSections(pkg.article, level).visibleSections : []).flatMap((section) =>
      section.blocks.flatMap((block) => block.kind === "timeline"
        ? block.items.flatMap((i) => i.still ? [[i.evidenceId, i.still] as const] : []) : [])));
  function check(key: string) {
    if (records[key]) return key;
    const e = pkg.evidence?.find((r) => r.id === key);
    const scene = e && pkg.scenes?.find((s) => s.id === e.sceneId);
    if (
      !e ||
      !scene ||
      !canRevealSpoiler(level, e.spoilerLevel) ||
      !canRevealSpoiler(level, scene.spoilerLevel)
    )
      throw Error("Outside the selected reading: " + key);
    // The biographical article specifically documents Linder, unlike the general quote index.
    const source = (key === "ff-ev-father" && e.sourceIds?.includes("ff-src-vulture")
      ? sources.find((s) => s.id === "ff-src-vulture") : undefined) ??
      sources.find((s) => e.sourceIds?.includes(s.id));
    const research = provisional ? researchNotes[key] : undefined;
    if (provisional && !research && !source) throw Error("No readable basis for " + key);
    records[key] = {
      research,
      additional: sources.filter((s) => s !== source && e.sourceIds?.includes(s.id))
        .map(s => ({ label: readerSource(s, pkg.film), href: s.href })),
      title: sceneHeadings[key] ?? e.label,
      observation: provisional ? undefined : e.readerText ?? e.observation,
      source: source && readerSource(source, pkg.film),
      href: source?.href,
    };
    return key;
  }
  function articleStill(id: string) {
    const frame = frames.get(id);
    return frame && { src: frame.src, alt: frame.alt, credit: frame.credit };
  }
  const { module: moduleId, beats, ...invitation } = item.story;
  type Lens = Extract<(typeof beats)[number], { lens: unknown }>["lens"];
  function projectLens(lens: Lens, refs: string[]) {
    if (!refs.includes(lens.source)) throw Error("Uncited moment: " + lens.source);
    const record = pkg.evidence?.find((e) => e.id === lens.source);
    if (!record) throw Error("Missing record: " + lens.source);
    if (lens.kind === "subtitle") {
      const repeat = pkg.evidence?.find((e) => e.id === lens.repeat);
      if (!refs.includes(lens.repeat) || repeat?.basis?.material !== "subtitle-track" ||
        record.basis?.material !== "subtitle-track" || !record.observation?.includes(lens.excerpt))
        throw Error("Unsupported subtitle comparison");
      return { ...lens, time: formatTimecode(record.timestampSeconds) };
    }
    if (record.basis?.material !== "clip-frames") throw Error("Unverified monitor view");
    return { ...lens, time: formatTimecode(record.timestampSeconds), still: articleStill(lens.source) };
  }
  function projectTrace(refs: string[], { ref, caption, words }: Trace) {
    if (!refs.includes(ref)) throw Error("Uncited angle " + ref);
    const id = check(item.prefix + "-ev-" + ref);
    const evidence = pkg.evidence!.find((e) => e.id === id)!;
    return { id, caption, words, time: formatTimecode(evidence.timestampSeconds), still: articleStill(id) };
  }
  const encounters = item.meetings
    .filter((m) => canRevealSpoiler(level, m.level))
    .map((m) => {
      if (m.revisit && !m.refs.includes(m.revisit.ref)) throw Error("Uncited return " + m.revisit.ref);
      return {
        key: m.key,
        title: m.title,
        lead: m.lead,
        traces: m.traces?.map(t => projectTrace(m.refs, t)),
        pair: m.pair?.map(t => {
          if (!m.refs.includes(t.line.ref)) throw Error("Uncited line " + t.line.ref);
          const id = check(item.prefix + "-ev-" + t.line.ref);
          const record = pkg.evidence!.find(e => e.id === id)!;
          if (!record.observation?.includes(t.line.excerpt)) throw Error("Unverified line " + id);
          const line = { id, excerpt: t.line.excerpt, time: formatTimecode(record.timestampSeconds) };
          return { ...projectTrace(m.refs, t), line };
        }),
        revisit: m.revisit && { ...m.revisit, ref: check(item.prefix + "-ev-" + m.revisit.ref) },
        sides: m.sides.map(([suffix, name, text]) => {
          const id = item.prefix + "-ch-" + suffix;
          if (suffix !== "viewer" && !ids.has(id)) throw Error("Participant outside the reading: " + id);
          return { id: suffix === "viewer" ? null : id, name, text };
        }),
        question: m.question,
        passage: m.passage,
        refs: m.refs.map((s) => check(item.prefix + "-ev-" + s)),
      };
    });
  const relationship = modules.find((m) => m.kind === "relationship" && m.id === moduleId);
  const episode = encounters.find((m) => m.key === "friend");
  // Both the characters and the relationship need to be visible. A single
  // early act of kindness does not authorise the whole arc.
  const moments =
    relationship?.kind === "relationship" && episode
      ? beats.map((beat, index) => {
          if (!episode.sides.every((s) => s.id && relationship.participantCharacterIds?.includes(s.id)))
            throw Error("Mismatched relationship: " + moduleId);
          const event = relationship.events.find((e) => e.id === beat.id);
          if (!event || !canRevealSpoiler(level, event.spoilerLevel))
            throw Error("Event outside the selected reading: " + beat.id);
          const refs = event.support?.evidenceIds?.map(check);
          if (!refs?.length) throw Error("No permitted event: " + beat.id);
          const seconds = Math.min(
            ...refs.map((id) => pkg.evidence!.find((e) => e.id === id)!.timestampSeconds ?? Infinity),
          );
          if (!provisional && !Number.isFinite(seconds)) throw Error("Untimed event: " + beat.id);
          const alternate = "sides" in beat ? beat : undefined;
          return {
            lens: "lens" in beat ? projectLens(beat.lens, refs) : undefined,
            outside: beat.outside,
            label: beat.label,
            time: provisional ? null : formatTimecode(seconds).replace(/^00:/, ""),
            ordinal: "0" + (index + 1),
            title: alternate?.title ?? episode.title,
            question: alternate?.question ?? episode.question,
            lead: alternate?.lead ?? episode.lead,
            sides: episode.sides.map((s, i) => ({ ...s, text: alternate?.sides[i] ?? s.text })),
            passage: alternate ? undefined : episode.passage,
            refs,
          };
        })
      : undefined;
  const secondLook = canRevealSpoiler(level, "MAJOR") ? item.secondLook : undefined;
  if (secondLook) {
    if (!encounters.some((m) => m.key === secondLook.meeting) ||
      (secondLook.moment && !moments?.[secondLook.moment])) throw Error("Missing return scene");
    for (const detail of secondLook.details) {
      if (!detail.refs.length) throw Error("Missing basis for " + detail.label);
      detail.refs.forEach(check);
    }
  }
  const essays = portraitIndex(slug);
  const people = cast.map((c) => {
    const note = level === "FULL" ? portraits[c.id] : undefined;
    const motive = note && motives[c.id];
    const portrait = note && motive ? { ...note, motive } : undefined;
    if (level === "FULL" && (!portrait || !ids.has(portrait.other) || !portrait.evidence.length))
      throw Error("Missing portrait: " + c.id);
    portrait?.evidence.forEach(check);
    for (const view of portrait?.motive.views ?? []) {
      if (!view.evidence.length) throw Error("Unsupported reading: " + c.id);
      view.evidence.forEach(check);
    }
    const essay = essays.find(item => item.character === c.id);
    return { id: c.id, name: c.name.split(" / ")[0], portrait,
      essay: essay && "/films/" + slug + "/heroes/" + essay.person };
  });
  return {
    slug,
    title: pkg.film.title,
    level,
    provisional,
    people,
    secondLook,
    moments,
    story: moments ? invitation : undefined,
    storyLevel: item.meetings.find((m) => m.key === "friend")?.level,
    levels: Object.fromEntries(item.meetings.map((m) => [m.key, m.level] as const)),
    encounters,
    records,
    partner:
      partner && other
        ? {
            slug: partner.slug,
            title: partner.title,
            provisional: partner.status !== "published",
            levels: Object.fromEntries(other.meetings.map((m) => [m.key, m.level] as const)),
          }
        : undefined,
  };
}
export type PeopleStudy = NonNullable<ReturnType<typeof projectPeople>>;
