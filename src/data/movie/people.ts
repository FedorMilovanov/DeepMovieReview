import { getFilmPackageBySlug } from "@/data/film-registry";
import { projectFilmModules } from "@/lib/film-module-projection";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { SCREENING_SLUG } from "@/lib/movie-path";
import { loyalty, homeMeetings, raceMeetings } from "./meetings";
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
  const records: Record<string, { title: string; observation?: string; source?: string; href?: string }> = {};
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
    records[key] = {
      title: e.label,
      observation: provisional ? undefined : e.observation,
      source: source?.label,
      href: source?.href,
    };
    return key;
  }
  const encounters = item.meetings
    .filter((m) => canRevealSpoiler(level, m.level))
    .map((m) => ({
      key: m.key,
      title: m.title,
      lead: m.lead,
      sides: m.sides.map(([suffix, name, text]) => {
        const id = item.prefix + "-ch-" + suffix;
        if (suffix !== "viewer" && !ids.has(id)) throw Error("Participant outside the reading: " + id);
        return { id: suffix === "viewer" ? null : id, name, text };
      }),
      question: m.question,
      passage: m.passage,
      refs: m.refs.map((s) => check(item.prefix + "-ev-" + s)),
    }));
  const { module: moduleId, beats, ...invitation } = item.story;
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
    return { id: c.id, name: c.name.split(" / ")[0], portrait };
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
