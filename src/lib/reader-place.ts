import { isSpoilerLevel, spoilerLevelName, withSpoilerQuery, type SpoilerLevel } from "./spoilers";

/**
 * Where a reader stopped, kept between visits without keeping anything else.
 *
 * The owner's brief asks for one canonical longread whose state keeps the
 * reader's place ("Состояние сохраняет место"). The article is delivered as
 * independent projections — a spoiler level lives in the query, every chapter
 * beyond it is absent from the response — so nothing on the server can remember
 * a position without becoming a second, hidden projection. The browser can
 * remember it instead, and this module is the whole of that memory: a level, a
 * chapter id, the chapter's ordinal and when it was written.
 *
 * Three rules shape it.
 *
 * Spoiler safety comes before convenience. A stored place is never applied
 * automatically: the outline offers it as a labelled command, and the label
 * names the level ("финал", "середина фильма") so a second reader on the same
 * device sees what the next click would reveal before making it. No heading is
 * ever stored or printed, so a place saved at "финал" cannot leak a chapter
 * title into a view that has not reached it — the ordinal is all that is said.
 *
 * A place is data from outside the program: `localStorage` can hold a value
 * written by an older revision, by another site on the same origin, or by hand.
 * Everything is parsed, and a value that does not typecheck is dropped rather
 * than repaired — the reader loses a shortcut, not the article.
 *
 * Nothing here decides what is on the page. `resumeOffer` only answers whether
 * the stored place differs from the view being rendered; the caller keeps the
 * authority over where that answer is shown.
 */

export const READER_PLACE_VERSION = 1;

/** A place older than this is not "where you were" any more; it is history. */
export const READER_PLACE_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

/** Slack for clock skew between the writer and the reader of the value. */
const FUTURE_SKEW_MS = 5 * 60 * 1000;

const CHAPTER_ID = /^[a-z0-9][a-z0-9-]{0,120}$/;

export type ReaderPlace = {
  version: typeof READER_PLACE_VERSION;
  level: SpoilerLevel;
  chapterId: string;
  /** The chapter's printed ordinal, which is not a position in a filtered list. */
  number: number;
  updatedAt: number;
};

export type ReaderPlaceView = {
  level: SpoilerLevel;
  sections: readonly { id: string; number: number }[];
};

export type ReaderResumeOffer = {
  href: string;
  /** Says the level, never the chapter's title. */
  label: string;
};

/** One key per film: two films are two reading histories, not one. */
export function readerPlaceKey(filmSlug: string): string {
  return `caustics:reader-place:v${READER_PLACE_VERSION}:${filmSlug}`;
}

export function parseReaderPlace(raw: string | null | undefined, now: number = Date.now()): ReaderPlace | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== READER_PLACE_VERSION) return null;
  if (!isSpoilerLevel(candidate.level)) return null;
  if (typeof candidate.chapterId !== "string" || !CHAPTER_ID.test(candidate.chapterId)) return null;
  if (typeof candidate.number !== "number" || !Number.isInteger(candidate.number) || candidate.number < 1) return null;
  if (typeof candidate.updatedAt !== "number" || !Number.isFinite(candidate.updatedAt)) return null;
  if (candidate.updatedAt > now + FUTURE_SKEW_MS) return null;
  if (now - candidate.updatedAt > READER_PLACE_MAX_AGE_MS) return null;
  return {
    version: READER_PLACE_VERSION,
    level: candidate.level.toUpperCase() as SpoilerLevel,
    chapterId: candidate.chapterId,
    number: candidate.number,
    updatedAt: candidate.updatedAt,
  };
}

export function serializeReaderPlace(place: Omit<ReaderPlace, "version">): string {
  const value: ReaderPlace = {
    version: READER_PLACE_VERSION,
    level: place.level,
    chapterId: place.chapterId,
    number: place.number,
    updatedAt: place.updatedAt,
  };
  return JSON.stringify(value);
}

/**
 * Whether a stored place is worth offering in this view.
 *
 * Landing one chapter back at the very start of an unspoiled read is not a
 * place, it is the top of the page; offering it would be a button that does
 * what the reader's own scroll already did.
 */
export function resumeOffer(
  place: ReaderPlace | null,
  view: ReaderPlaceView,
  pathname: string,
): ReaderResumeOffer | null {
  if (!place) return null;
  const sameView = place.level === view.level;
  const knownHere = view.sections.some((section) => section.id === place.chapterId);
  if (sameView && knownHere && place.number <= 1) return null;
  return {
    href: `${withSpoilerQuery(pathname, place.level)}#${place.chapterId}`,
    label: `Продолжить: глава ${place.number} · ${spoilerLevelName(place.level)}`,
  };
}

/**
 * The chapter a persisted write should record, or `null` when the active
 * chapter is not one this view can name (a section that vanished between
 * revisions).
 */
export function placeForChapter(
  sections: readonly { id: string; number: number }[],
  chapterId: string,
  level: SpoilerLevel,
  now: number = Date.now(),
): ReaderPlace | null {
  const section = sections.find((candidate) => candidate.id === chapterId);
  if (!section) return null;
  return { version: READER_PLACE_VERSION, level, chapterId: section.id, number: section.number, updatedAt: now };
}

/** Reading and writing are guarded: a blocked store is not a broken article. */
export type ReaderPlaceStore = Pick<Storage, "getItem" | "setItem">;

export function readReaderPlace(store: ReaderPlaceStore | null | undefined, filmSlug: string, now?: number): ReaderPlace | null {
  if (!store) return null;
  try {
    return parseReaderPlace(store.getItem(readerPlaceKey(filmSlug)), now);
  } catch {
    return null;
  }
}

/** Returns whether the write happened, so callers can stay honest about it. */
export function writeReaderPlace(store: ReaderPlaceStore | null | undefined, filmSlug: string, place: ReaderPlace): boolean {
  if (!store) return false;
  try {
    store.setItem(readerPlaceKey(filmSlug), serializeReaderPlace(place));
    return true;
  } catch {
    return false;
  }
}

/**
 * The browser store, or nothing.
 *
 * Touching `localStorage` can throw on the property access itself when storage
 * is blocked by policy, so the lookup is guarded rather than the write alone.
 */
export function browserReaderPlaceStore(): ReaderPlaceStore | null {
  try {
    const store = (globalThis as { localStorage?: ReaderPlaceStore }).localStorage;
    return store && typeof store.getItem === "function" && typeof store.setItem === "function" ? store : null;
  } catch {
    return null;
  }
}
