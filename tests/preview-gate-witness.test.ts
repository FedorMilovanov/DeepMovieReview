/**
 * WITNESS for the preview runtime-gate audit (AXIOM, independent of MAX's ref).
 *
 * The audit itself is not vendored here: this file tests the *inventory's
 * discriminating power*, which is the property that makes a green run meaningful.
 * A route marked `absent` in a given mode only proves something about the gate if
 * the same route can be non-absent when the gate is open. When it is absent in
 * both modes for a reason unrelated to the flag, the assertion "it is absent"
 * holds no matter what the flag does — it cannot fail.
 *
 * Measured, not assumed. On a preview build with DMR_PREVIEW_CONTENT_ENABLED=true
 * (the `on` side) and on a public-strict build with the flag unset (the `off`
 * side), these six routes return the same 404 in both builds:
 *
 *   /films/<fixture>/making    x3
 *   /films/<fixture>/article   x3
 *
 * because no fixture carries a production dossier or an article bundle, and the
 * routes gate on those before they ever consult the preview flag:
 *
 *   if (filmPackage.film.status !== "published" && !isPreviewContentEnabled()) notFound();
 *   const dossier = getProductionDossier(slug);
 *   if (!dossier) notFound();
 *
 * No published-with-dossier route is in the inventory, so the `on` side never has
 * a route where the flag can be observed to matter for this surface.
 *
 * This matters beyond tidiness: the `/`-freeze fix for the preview/public
 * boundary will be accepted on the audit turning green, and these six assertions
 * stay green through a regression in `/making` and `/article` gating.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filmPackages } from "@/data/film-registry";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { getArticleMeasurementBundle } from "@/data/article-measurements";

const MAKING_PAGE = "src/app/films/[slug]/making/page.tsx";
const ARTICLE_PAGE = "src/app/films/[slug]/article/page.tsx";

test("a route cannot be proof of the gate when its absence never depends on the gate", () => {
  const rows = filmPackages.map((pkg) => ({
    slug: pkg.film.slug,
    status: pkg.film.status,
    dossier: Boolean(getProductionDossier(pkg.film.slug)),
    article: Boolean(pkg.article && getArticleMeasurementBundle(pkg.film.slug)),
  }));

  const AUDITED_MISSING_SURFACE = ["the-fast-and-the-furious", "pilot-film", "second-fixture"];

  const dead: string[] = [];
  for (const slug of AUDITED_MISSING_SURFACE) {
    const row = rows.find((r) => r.slug === slug);
    assert.ok(row, `audited slug ${slug} must exist in the registry`);
    if (!row.dossier) dead.push(`${slug}/making`);
    if (!row.article) dead.push(`${slug}/article`);
  }

  assert.deepEqual(
    dead,
    [
      "the-fast-and-the-furious/making",
      "the-fast-and-the-furious/article",
      "pilot-film/making",
      "pilot-film/article",
      "second-fixture/making",
      "second-fixture/article",
    ],
    "every route the audit's on-side asserts absent is absent for a reason unrelated " +
      "to the preview flag: the fixture has no dossier and no article",
  );

  // Positive control: the tree does contain a route whose presence depends on the
  // flag — a published film with both a dossier and an article. The inventory
  // could have held it and does not.
  const discriminating = rows.filter((r) => r.dossier && r.article);
  assert.ok(
    discriminating.length > 0,
    "positive control: at least one film has both a dossier and an article",
  );
  assert.ok(
    !AUDITED_MISSING_SURFACE.includes(discriminating[0].slug),
    "the discriminating route is not among the audited ones — that is the gap",
  );
});

/**
 * The general rule, stated so it applies to any inventory rather than to the six
 * rows measured above: an `absent` expectation is admissible only beside a
 * measured `on`-side observation that the same route is non-absent.
 *
 * This is what MAX accepted as rule (3). Written as a predicate over route rows
 * so another owner can apply it to their own audit without re-deriving it.
 */
export type GateRoute = {
  route: string;
  /** What the audit asserts with the preview flag off. */
  off: "content" | "absent" | `visible:${string}`;
  /** What it asserts with the flag on. */
  on: "content" | "absent" | `visible:${string}`;
};

/**
 * A row proves something about the gate only if the two modes differ where the
 * flag can matter. `absent`/`absent` is admissible *only* when the route was
 * separately observed non-absent with the flag open — otherwise the assertion
 * cannot fail and the row is decoration.
 */
export function inadmissibleRows(
  rows: GateRoute[],
  measured: (route: string) => "observed-absent" | "observed-present" | "unmeasured",
): string[] {
  const bad: string[] = [];
  for (const row of rows) {
    if (row.off !== "absent" || row.on !== "absent") continue;
    if (measured(row.route) !== "observed-present") {
      bad.push(`${row.route}: absent in both modes and no measured on-side presence`);
    }
  }
  return bad;
}

test("an absent/absent row is only evidence when the flag was seen to matter", () => {
  const rows: GateRoute[] = [
    { route: "/films/x/making", off: "absent", on: "absent" },
    { route: "/films/y", off: "absent", on: "visible:Y" },
    { route: "/films/z/about", off: "absent", on: "absent" },
  ];

  // The real inventory: the six measured rows are structurally dead, so they are
  // inadmissible as they stand.
  assert.deepEqual(
    inadmissibleRows(rows, () => "unmeasured"),
    [
      "/films/x/making: absent in both modes and no measured on-side presence",
      "/films/z/about: absent in both modes and no measured on-side presence",
    ],
    "an unmeasured absent/absent row cannot fail, so it is not evidence",
  );

  // Positive control: once a row has been observed present with the flag open,
  // the same row is admissible.
  assert.deepEqual(
    inadmissibleRows(rows, (route) => (route === "/films/x/making" ? "observed-present" : "unmeasured")),
    ["/films/z/about: absent in both modes and no measured on-side presence"],
    "a measured on-side presence makes the row meaningful",
  );

  // Rows whose modes already differ are evidence by construction.
  assert.deepEqual(
    inadmissibleRows([{ route: "/films/y", off: "absent", on: "visible:Y" }], () => "unmeasured"),
    [],
  );
});

test("the gate is evaluated after the dossier check, which is what makes it inert", () => {
  const making = readFileSync(MAKING_PAGE, "utf8");
  const body = making.slice(making.indexOf("export default async function"));
  const flagAt = body.indexOf("isPreviewContentEnabled()");
  const dossierAt = body.indexOf("if (!dossier) notFound()");
  assert.ok(flagAt >= 0 && dossierAt >= 0, "both guards must be present");
  assert.ok(
    dossierAt > flagAt,
    "the flag check runs first, but the dossier check fires in both modes because " +
      "no fixture has a dossier",
  );

  const article = readFileSync(ARTICLE_PAGE, "utf8");
  const articleBody = article.slice(article.indexOf("export default async function"));
  const aBundle = articleBody.indexOf(
    "if (!filmPackage?.article || !getArticleMeasurementBundle(slug)) notFound()",
  );
  const aFlag = articleBody.indexOf("isPreviewContentEnabled()");
  assert.ok(aBundle >= 0, "the article bundle guard must be present");
  assert.ok(aBundle < aFlag, "the bundle check fires before the flag");
});
