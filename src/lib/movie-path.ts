/** Only this published edition has authored staging. Keep client links independent
 * of the server-only catalogue and its later scenes. */
export const SCREENING_SLUG = "the-truman-show";
// The clapper and its fragment address must name the same editorial scene.
export const SLATE_SCENE = 4;
export const SLATE_NUMBER = String(SLATE_SCENE).padStart(2, "0");
export function watchPath(slug: string): string | null {
  return slug === SCREENING_SLUG ? `/films/${slug}/watch` : null;
}
