export const SPOILER_LEVELS = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"] as const;

export type SpoilerLevel = (typeof SPOILER_LEVELS)[number];

/**
 * How a level is said to a reader. One map, because a level that is named
 * differently in the gate and in the article is two different promises.
 */
export const SPOILER_LEVEL_NAMES: Record<SpoilerLevel, string> = {
  NONE: "без спойлеров",
  MINOR: "ранние повороты",
  MAJOR: "середина фильма",
  ENDING: "финал",
  FULL: "весь фильм",
};

export function spoilerLevelName(level: SpoilerLevel): string {
  return SPOILER_LEVEL_NAMES[level];
}

/**
 * Compatibility alias, kept so a reader of the control still finds a name.
 *
 * There used to be a second map here with different words — «Небольшие»,
 * «Значительные», «Полный разбор» against «ранние повороты», «середина
 * фильма», «весь фильм» — so the same page offered an option and, a line
 * later, explained that option by a name that appears nowhere in the control.
 * A reader could not match them. There is one vocabulary now; the control is
 * uppercase by CSS (`.spoilerOption { text-transform: uppercase }`), so the
 * capitalisation that the alias used to carry is not lost.
 */
export const SPOILER_LEVEL_CONTROL_LABELS: Record<SpoilerLevel, string> = SPOILER_LEVEL_NAMES;

const SPOILER_RANK: Record<SpoilerLevel, number> = {
  NONE: 0,
  MINOR: 1,
  MAJOR: 2,
  ENDING: 3,
  FULL: 4,
};

export const SPOILER_QUERY_KEY = "spoilers";

export function isSpoilerLevel(value: unknown): value is SpoilerLevel {
  return typeof value === "string" && SPOILER_LEVELS.includes(value.toUpperCase() as SpoilerLevel);
}

export function parseSpoilerLevel(value: string | string[] | undefined | null): SpoilerLevel {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate) return "NONE";
  const normalized = candidate.toUpperCase();
  return isSpoilerLevel(normalized) ? normalized : "NONE";
}

export function canRevealSpoiler(current: SpoilerLevel, required: SpoilerLevel): boolean {
  return SPOILER_RANK[current] >= SPOILER_RANK[required];
}

export type SpoilerScoped = {
  spoilerLevel: SpoilerLevel;
};

export function filterBySpoilerLevel<T extends SpoilerScoped>(
  items: readonly T[],
  current: SpoilerLevel,
): T[] {
  return items.filter((item) => canRevealSpoiler(current, item.spoilerLevel));
}

export function withSpoilerQuery(pathname: string, level: SpoilerLevel): string {
  const hashIndex = pathname.indexOf("#");
  const hash = hashIndex === -1 ? "" : pathname.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? pathname : pathname.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const path = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1));
  // Replace, rather than append, so a stale or duplicated higher level can never
  // override NONE (parseSpoilerLevel reads the first value).
  params.delete(SPOILER_QUERY_KEY);
  if (level !== "NONE") params.set(SPOILER_QUERY_KEY, level.toLowerCase());
  const query = params.toString();
  return `${path}${query ? `?${query}` : ""}${hash}`;
}
