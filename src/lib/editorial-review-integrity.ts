/** Shared article/production signature contract; validates metadata, not authority. */
export type EditorialReviewMetadata = {
  draftedAt: unknown;
  reviewedAt?: unknown;
  signatureBasis?: unknown;
};

function isCanonicalDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Do not trim dates before checking and then compare untrimmed strings: only
 * canonical YYYY-MM-DD values have the lexical ordering used for chronology.
 * An unknown/non-string signature basis is not a recorded authority. Optional
 * unsigned drafts stay unsigned; this function cannot grant a human signature.
 */
export function validateEditorialReview(byline: EditorialReviewMetadata, path: string): string[] {
  const errors: string[] = [];
  if (!isCanonicalDate(byline.draftedAt)) errors.push(`${path}: draftedAt must be a valid YYYY-MM-DD date.`);
  if (byline.reviewedAt !== undefined) {
    if (!isCanonicalDate(byline.reviewedAt)) {
      errors.push(`${path}: reviewedAt must be a valid YYYY-MM-DD date.`);
    } else if (isCanonicalDate(byline.draftedAt) && byline.reviewedAt < byline.draftedAt) {
      errors.push(`${path}: reviewedAt cannot precede draftedAt.`);
    }
    if (byline.signatureBasis === undefined) errors.push(`${path}: reviewedAt requires signatureBasis ("HUMAN" or "DELEGATED").`);
  } else if (byline.signatureBasis !== undefined) {
    errors.push(`${path}: signatureBasis is meaningless without reviewedAt.`);
  }
  if (byline.signatureBasis !== undefined && byline.signatureBasis !== "HUMAN" && byline.signatureBasis !== "DELEGATED") {
    errors.push(`${path}: signatureBasis must be HUMAN or DELEGATED.`);
  }
  return errors;
}
