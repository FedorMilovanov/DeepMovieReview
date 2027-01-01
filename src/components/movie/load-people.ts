import type { ReverseProp } from "./scene/reverse";
import type { PeopleStudy } from "@/data/movie/people";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";

export function decisionArt(name: string) {
  return "/movie/decisions/" + name + ".webp";
}

export function countershotPrint(angle: number) {
  return "/movie/objects/countershot" + (angle || "") + ".webp";
}

export function reversePrint(prop: ReverseProp, index: number) {
  return "/movie/objects/" + prop + "-" + index + ".webp";
}

export async function loadPeople(
  slug: string,
  level: SpoilerLevel,
  signal: AbortSignal,
): Promise<PeopleStudy> {
  const response = await fetch(withSpoilerQuery("/api/movie-people/" + encodeURIComponent(slug), level), {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw Error("Unavailable reading");
  const study: PeopleStudy = await response.json();
  if (study.slug !== slug || study.level !== level) throw Error("Invalid reading");
  return study;
}
