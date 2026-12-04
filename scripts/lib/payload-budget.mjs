/**
 * R52 / D62 — the payload budget must cover every long-read, not one of them.
 *
 * `premium-audit.mjs` declares three size limits (PE01, PE06, PE07) and applies
 * them to a single URL: the Truman article with `?spoilers=full`. The making-of
 * long-read is the same editorial surface family and the largest document the
 * product serves, and nothing measured it at all.
 *
 * The numbers here are the declared ones, copied by value and never relaxed. An
 * auditor does not raise a budget to make a measurement pass: an overrun is a
 * finding for the owner, so this module reports it and the audit exits non-zero.
 *
 * Routes without a declared budget are `measured`, never `passed`: "not gated"
 * is not "fine". An unknown route family throws instead of being skipped, so a
 * new page cannot slip past the inventory unnoticed.
 */
import { extractScripts, stripScripts } from "./html-scan.mjs";

/** PE01 / PE06 / PE07 of premium-audit.mjs, unchanged. */
export const LONG_READ_BUDGET = Object.freeze({
  utf16CodeUnits: 300 * 1024,
  utf8Bytes: 450 * 1024,
  gzipBytes: 100 * 1024,
});

export const PAYLOAD_METRICS = Object.freeze(["utf16CodeUnits", "utf8Bytes", "gzipBytes"]);

/**
 * Route pattern → class. `long-read` carries the declared budget; `page` is
 * measured and reported without a verdict because the owner has not declared a
 * limit for it. Anything absent from this table is an error, not a free pass.
 */
export const ROUTE_CLASSES = Object.freeze({
  "/films/[slug]/article": "long-read",
  "/films/[slug]/making": "long-read",
  "/films/[slug]": "page",
  "/films": "page",
  "/": "page",
  "/methodology": "page",
  "/labs/living-frame": "page",
  "/labs/moral-lens": "page",
  "/labs/narrative-permission": "page",
  "/labs/relationship-observatory": "page",
  "/labs/scene-autopsy": "page",
  "/labs/six-lenses": "page",
});

export function classifyRoute(pattern) {
  if (typeof pattern !== "string" || pattern.length === 0) {
    throw new TypeError("A route pattern is required to classify a payload measurement");
  }
  const kind = ROUTE_CLASSES[pattern];
  if (!kind) {
    throw new Error(`Unclassified route family "${pattern}: add it to ROUTE_CLASSES with a declared budget or an explicit measured-only class`);
  }
  return { kind, budget: kind === "long-read" ? LONG_READ_BUDGET : null };
}

/**
 * Compare a measurement with a budget. Equality passes; one unit over fails.
 * A missing budget yields `measured`. A missing or non-finite metric throws:
 * an unmeasured number must never be reported as a pass.
 */
export function evaluatePayload(size, budget) {
  if (!size || typeof size !== "object") throw new TypeError("A payload measurement is required");
  for (const metric of PAYLOAD_METRICS) {
    if (!Number.isFinite(size[metric])) throw new TypeError(`Payload metric "${metric}" was not measured`);
  }
  if (budget === null || budget === undefined) return { verdict: "measured", overruns: [] };
  const overruns = [];
  for (const metric of PAYLOAD_METRICS) {
    const limit = budget[metric];
    if (!Number.isFinite(limit)) throw new TypeError(`Budget metric "${metric}" is not declared`);
    if (size[metric] > limit) {
      overruns.push({ metric, limit, actual: size[metric], excess: size[metric] - limit });
    }
  }
  return { verdict: overruns.length === 0 ? "pass" : "fail", overruns };
}

/**
 * How much of a document is markup the reader can see, and how much is the RSC
 * flight payload that ships the same prose a second time. Reported, not gated:
 * whether to change the rendering architecture is the owner's decision.
 */
export function splitDocument(html) {
  if (typeof html !== "string") throw new TypeError("HTML must be a string");
  const markup = stripScripts(html);
  // R59 / D81. `stripScripts` lowercases before it scans, so the markup side of
  // this split has always been case-insensitive; the flight side was not. Measured
  // on a planted document: `<SCRIPT>self.__next_f.push…</SCRIPT>` gave markupUtf16
  // 14 and flightUtf16 0 — the flight share silently read as zero while the markup
  // side correctly excluded the same bytes. Next.js emits lower case, so no
  // measured product number changes; the instrument was simply wrong in principle.
  // The closing tag also tolerates `</script >`, which `stripScripts` accepts.
  // Use the shared HTML raw-text scanner. It accepts whitespace and attributes
  // on end tags without using a regular expression as a tag filter.
  const scripts = extractScripts(html);
  const flight = scripts.filter((script) => script.includes("self.__next_f.push")).join("");
  const total = html.length;
  return {
    markupUtf16: markup.length,
    flightUtf16: flight.length,
    flightShare: total === 0 ? 0 : Number((flight.length / total).toFixed(4)),
  };
}

/**
 * Discover the public HTML routes from the build itself rather than a hardcoded
 * list: `.next/app-path-routes-manifest.json` declares every page family, and the
 * prerender manifest names the concrete published slugs. A draft package has no
 * prerendered making-of page, so it is excluded by the product's own policy
 * instead of by an auditor's guess.
 *
 * Both inputs are required. An empty slug set is an error, not an empty audit.
 */
export function discoverRoutes({ appPathRoutes, prerenderRoutes }) {
  if (!appPathRoutes || typeof appPathRoutes !== "object") throw new TypeError("app-path-routes-manifest.json is required");
  if (!Array.isArray(prerenderRoutes)) throw new TypeError("The prerender route list is required");
  const patterns = Object.entries(appPathRoutes)
    .filter(([key]) => key.endsWith("/page"))
    .map(([, pattern]) => pattern)
    .filter((pattern) => !pattern.startsWith("/_"))
    .sort();
  const slugs = [...new Set(prerenderRoutes
    .map((route) => /^\/films\/([^/]+)\/making$/.exec(route)?.[1])
    .filter(Boolean))].sort();
  if (patterns.some((pattern) => pattern.includes("[slug]")) && slugs.length === 0) {
    throw new Error("No published film slug found in the prerender manifest: the long-read coverage cannot be verified");
  }
  const routes = [];
  for (const pattern of patterns) {
    const { kind, budget } = classifyRoute(pattern);
    const concrete = pattern.includes("[slug]") ? slugs.map((slug) => pattern.replace("[slug]", slug)) : [pattern];
    for (const route of concrete) {
      // The article is rendered per spoiler tier; the declared budget is checked
      // on the largest tier, exactly as premium-audit.mjs does.
      const variants = pattern.endsWith("/article") ? ["", "?spoilers=full"] : [""];
      for (const variant of variants) {
        routes.push({
          route: route + variant,
          pattern,
          kind,
          // Only the tier the budget was declared for carries a verdict.
          budget: variant === "?spoilers=full" || !pattern.endsWith("/article") ? budget : null,
        });
      }
    }
  }
  return routes;
}
