import type { Edition } from "@/data/movie/project";
import { SPOILER_LEVELS, withSpoilerQuery } from "@/lib/spoilers";

export async function loadEdition(slug: string, access: number, signal: AbortSignal): Promise<Edition> {
  const url = withSpoilerQuery(`/films/${slug}/watch/edition`, SPOILER_LEVELS[access]);
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw Error("Edition unavailable");
  return response.json();
}
