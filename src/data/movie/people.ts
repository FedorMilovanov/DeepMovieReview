import { getFilmPackageBySlug } from "@/data/film-registry";
import { projectFilmModules } from "@/lib/film-module-projection";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { SCREENING_SLUG } from "@/lib/movie-path";
import { homeMeetings, raceMeetings } from "./meetings";
import { portraits } from "./portraits";

// Keep the draft key, all late material and the joins on the server. An
// alternative film is a new reading with its own disclosure boundary.
const films = [
  { slug: SCREENING_SLUG, prefix: "truman", meetings: homeMeetings },
  { slug: "the-fast-and-the-furious", prefix: "ff", meetings: raceMeetings },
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
    const source = sources.find((s) => e.sourceIds?.includes(s.id));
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
  const people = cast.map((c) => {
    const portrait = level === "FULL" ? portraits[c.id] : undefined;
    if (level === "FULL" && (!portrait || !ids.has(portrait.other) || !portrait.evidence.length))
      throw Error("Missing portrait: " + c.id);
    portrait?.evidence.forEach(check);
    return { id: c.id, name: c.name.split(" / ")[0], portrait };
  });
  return {
    slug,
    title: pkg.film.title,
    level,
    provisional,
    people,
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
