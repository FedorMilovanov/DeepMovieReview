/** Types for scripts/lib/fragment-landing.mjs, used by tests/fragment-landing.test.ts. */
export type LandingSample = { top: number; expected: number; missing?: boolean } | { missing: true };
export declare function expectedLandingOffset(element: Element, view: Window): number;
export declare function landingVerdict(
  sample: LandingSample | null | undefined,
  tolerancePx?: number,
): { pass: boolean; missBy: number | null; reason: string | null };
