/**
 * Recognize an authored clock locator, not a measured timestamp or proof.
 * Both MM:SS and H[HH]:MM:SS occur in film tooling (including formatTimecode).
 * Match the complete three-field form before applying colon boundaries: a
 * two-field-only expression with those boundaries misses every HH:MM:SS value.
 * Callers remove explicitly declared Scripture references before using this.
 */
export function findClockReading(text: string): string | undefined {
  return text.match(/(?<![\d:])\d{1,3}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?(?![\d:])/)?.[0];
}
