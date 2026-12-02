/**
 * R54 / D66 — one axe contract, shared by every scan.
 *
 * `accessibility-audit.mjs` scans five routes; the six labs were scanned by
 * nothing. A second audit that re-typed the rule selection would drift from the
 * first, so the selection lives here and both read it. A gate asserts identity.
 *
 * The `label-content-name-mismatch` rule is tagged experimental in axe 4.11 and
 * is omitted by default even when wcag21a is selected; it stays explicitly on.
 */
export const AXE_TAGS = Object.freeze(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
export const AXE_RULES = Object.freeze({ "label-content-name-mismatch": Object.freeze({ enabled: true }) });

/** The options object passed to `axe.run` for a whole-document scan. */
export function axeScanOptions() {
  return { runOnly: { type: "tag", values: [...AXE_TAGS] }, rules: { "label-content-name-mismatch": { enabled: true } } };
}

/** The rule whose `incomplete` nodes the rendered pixel assessment resolves. */
export const CONTRAST_RULE = "color-contrast";
