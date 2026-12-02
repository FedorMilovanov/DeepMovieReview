/**
 * R54 / D66 — the lab route list is discovered, never remembered.
 *
 * The main accessibility audit hardcodes five routes and the six labs were in
 * none of them. Discovering the family from the source tree means a new lab is
 * scanned the day it is added, and an empty family is an error rather than an
 * empty pass.
 */
import { readdirSync } from "node:fs";

export function discoverLabs(dir = "src/app/labs") {
  const labs = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => readdirSync(`${dir}/${name}`).includes("page.tsx"))
    .sort();
  if (labs.length === 0) throw new Error(`No lab pages found in ${dir}: the audit refuses to report an empty pass`);
  return labs.map((name) => `/labs/${name}`);
}
