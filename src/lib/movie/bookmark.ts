/** A location only. The reader must still resolve it against the permitted film projection. */
export type StudyBookmark =
  | { slug: string; reconsider: true }
  | { slug: string; key: string; moment: number; side: number; backstage?: true }
  | { slug: string; person: string; reverse?: true };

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
  if ("reconsider" in b) return `#study/${b.slug}/reconsider`;
  if ("person" in b) {
    if (!identifier(b.person)) throw new TypeError("Invalid portrait");
    return `#study/${b.slug}/portrait/${b.person}` + (b.reverse === true ? "/reverse" : "");
  }
  if ((b.backstage && b.key !== "friend") || !identifier(b.key) || !index(b.moment) || !index(b.side)) {
    throw new TypeError("Invalid meeting");
  }
  return `#study/${b.slug}/${b.backstage ? "backstage" : "meeting"}/${b.key}/${b.moment + 1}/${b.side}`;
}

export function parseStudyHash(hash: string): StudyBookmark | null {
  if (typeof hash !== "string") return null;
  // Six fields at most. A seventh field makes even a trailing slash invalid.
  const parts = hash.split("/", 7);
  const [prefix, slug, kind, id, moment, side] = parts;
  if (prefix !== "#study" || !identifier(slug)) return null;
  if (kind === "reconsider" && parts.length === 3) return { slug, reconsider: true };
  if (!identifier(id)) return null;
  if (kind === "portrait" && parts.length === 4) return { slug, person: id };
  if (kind === "portrait" && parts.length === 5 && parts[4] === "reverse")
    return { slug, person: id, reverse: true };
  if ((kind === "meeting" || (kind === "backstage" && id === "friend")) && parts.length === 6 && /^[1-3]$/.test(moment) && /^[0-2]$/.test(side)) {
    return { slug, key: id, moment: Number(moment) - 1, side: Number(side), ...(kind === "backstage" && { backstage: true as const }) };
  }
  return null;
}

// An editorial viewpoint is shareable. No answers, access level or URL
// are ever accepted as a return destination.
export function essayHash(slug: string, view: string) {
  if (!identifier(slug) || !identifier(view)) throw new TypeError("Invalid viewpoint");
  return "#essay/" + slug + "/" + view;
}

export function parseEssayHash(hash: string) {
  const [prefix, slug, view, tail] = hash.split("/", 4);
  return prefix === "#essay" && identifier(slug) && identifier(view) && tail === undefined
    ? { slug, view } : null;
}

export function withView(href: string, view?: string) {
  if (!view) return href;
  if (!identifier(view)) throw new TypeError("Invalid viewpoint");
  const [path, fragment] = href.split("#");
  const [base, query] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("view", view);
  return base + "?" + params.toString() + (fragment ? "#" + fragment : "");
}
