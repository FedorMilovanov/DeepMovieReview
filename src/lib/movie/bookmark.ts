/** A location only. The reader must still resolve it against the permitted film projection. */
export type StudyBookmark =
  | { slug: string; key: string; moment: number; side: number }
  | { slug: string; person: string };

function identifier(value: string) {
  return (
    typeof value === "string" &&
    value.length <= 128 &&
    value !== "constructor" &&
    value !== "prototype" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  );
}

function index(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= 2;
}

export function studyHash(b: StudyBookmark): string {
  if (!identifier(b.slug)) throw new TypeError("Invalid study slug");
  if ("person" in b) {
    if (!identifier(b.person)) throw new TypeError("Invalid portrait");
    return `#study/${b.slug}/portrait/${b.person}`;
  }
  if (!identifier(b.key) || !index(b.moment) || !index(b.side)) {
    throw new TypeError("Invalid meeting");
  }
  return `#study/${b.slug}/meeting/${b.key}/${b.moment + 1}/${b.side}`;
}

export function parseStudyHash(hash: string): StudyBookmark | null {
  if (typeof hash !== "string") return null;
  // Six fields at most. A seventh field makes even a trailing slash invalid.
  const parts = hash.split("/", 7);
  const [prefix, slug, kind, id, moment, side] = parts;
  if (prefix !== "#study" || !identifier(slug) || !identifier(id)) return null;
  if (kind === "portrait" && parts.length === 4) return { slug, person: id };
  if (kind === "meeting" && parts.length === 6 && /^[1-3]$/.test(moment) && /^[0-2]$/.test(side)) {
    return { slug, key: id, moment: Number(moment) - 1, side: Number(side) };
  }
  return null;
}
