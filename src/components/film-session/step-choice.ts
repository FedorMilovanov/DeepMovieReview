/**
 * A choice out of a short list, moved by the arrow keys.
 *
 * Two controls in the session ask for exactly one answer out of three: the
 * question at the threshold and the zone each witness stands in. A radio group
 * that answers the arrow keys is the only honest shape for that; this helper
 * keeps the arithmetic in one place so both controls move the same way.
 */
export function stepChoiceIndex(count: number, current: number, key: string): number {
  if (count === 0) return -1;
  const step =
    key === "ArrowDown" || key === "ArrowRight" ? 1 : key === "ArrowUp" || key === "ArrowLeft" ? -1 : 0;
  if (step === 0) return -1;
  // Nothing chosen yet: the first press chooses the first answer rather than
  // pretending a default was already there.
  if (current < 0) return 0;
  return (current + step + count) % count;
}
