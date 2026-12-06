import { validateProductionDossierRegistry, type ProductionDossier } from "../../lib/production-dossier";
import { theTrumanShowProductionDossier } from "./the-truman-show-production";

/**
 * Production dossiers, keyed by film slug.
 *
 * Relative imports on purpose: the regression suite compiles this file outside
 * of Next's path aliases, and a dossier that cannot be validated by the tests is
 * just a very confident blog post.
 */
export const productionDossiers: Array<{ slug: string; dossier: ProductionDossier }> = [
  { slug: "the-truman-show", dossier: theTrumanShowProductionDossier },
];

// A test-only validator is not a publication gate. Validate before any route or
// article context resolver can consume the register, just like FilmPackage.
const errors = validateProductionDossierRegistry(productionDossiers);
if (errors.length > 0) throw new Error(`Invalid production dossier registry:\n${errors.join("\n")}`);

export function getProductionDossier(slug: string): ProductionDossier | undefined {
  return productionDossiers.find((entry) => entry.slug === slug)?.dossier;
}
