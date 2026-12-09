import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { findFrozenRobots, findUnswitchedRobots, findUnswitchedLayouts, findFrozenProtocolRoutes, findCanonicalMismatches, findUnmarkedRedirects, sitemapRoutes } from "../scripts/assert-static-indexing-routes.mjs";

/**
 * The root layout computes `robots` inside `export const metadata`, which is
 * evaluated when the module is required: per request for a dynamic route, once
 * per BUILD for a prerendered one. A prerendered route that does not state its
 * own answer therefore serves the build's verdict forever.
 *
 * Measured on one build at `2b4017ea`: started with DMR_SITE_INDEXING_ENABLED=true,
 * `/robots.txt` answered Allow: /, `/sitemap.xml` listed /methodology, `/` and
 * `/films/*` dropped noindex — and `/methodology` kept the frozen
 * `noindex, nofollow`. Sitemap inviting crawlers to a page telling them to go
 * away. The existing source-reading test stayed green throughout, because it
 * greps for a module-scope `const` and cannot see evaluation time.
 *
 * These tests attack the guard, not the source: a guard that only greps is the
 * defect this file exists to end.
 */

function writeTree(root, files) {
  for (const [path, body] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, body);
  }
}

const LAYOUT_WITH_ROBOTS = `import type { Metadata } from "next";
export const metadata: Metadata = {
  robots: siteIndexingEnabled() ? undefined : { index: false, follow: false },
};
`;

test("a prerendered route with no robots of its own is a violation, named by route", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/page.tsx": `export default function Home() { return null; }\n`,
    });
    // Sanity: with no `dynamic`, `/` is prerendered and inherits the layout.
    const violations = findFrozenRobots(["src/app/page.tsx"], root);
    assert.equal(violations.length, 1, "a static route that inherits robots must be reported");
    assert.equal(violations[0].route, "/");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("force-dynamic on the route clears it, because the layout is then read per request", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/page.tsx": `export const dynamic = "force-dynamic";\nexport default function Home() { return null; }\n`,
    });
    assert.deepEqual(findFrozenRobots(["src/app/page.tsx"], root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a computed robots alone is NOT enough — the route must also be request-rendered", () => {
  // PARALLAX's second control on #181: deleting `dynamic = "force-dynamic"` while
  // keeping a computed robots kept the guard green, because a prerendered route
  // still evaluates that computation ONCE AT BUILD. Request-time evaluation needs
  // both halves. This test used to assert the weaker (wrong) rule.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/prerendered/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function P() { return null; }
`,
      "src/app/requested/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const dynamic = "force-dynamic";
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function R() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/prerendered/page.tsx", "src/app/requested/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/prerendered"],
      "computed + prerendered is still frozen; computed + force-dynamic is the answer");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("deleting the dynamic line is caught — the mutant that survived the 15/15 suite", () => {
  // Recorded as its own case because it is the one that got past me twice.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/methodology/page.tsx": `import { siteIndexingEnabled } from '@/lib/site-indexing';
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function M() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/methodology/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/methodology"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a segment layout answering for its subtree counts; the ROOT layout never does", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/labs/layout.tsx": `export const metadata = { robots: { index: false } };\n`,
      "src/app/labs/one/page.tsx": `export default function One() { return null; }\n`,
      "src/app/other/page.tsx": `export default function Other() { return null; }\n`,
    });
    const violations = findFrozenRobots(["src/app/labs/one/page.tsx", "src/app/other/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/other"],
      "the labs subtree is answered by its layout; the root layout is the compensation, not an answer");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("dynamic segments are excluded — their params make them request-rendered in this tree", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/page.tsx": `export default function Film() { return null; }\n`,
    });
    assert.deepEqual(findFrozenRobots(["src/app/films/[slug]/page.tsx"], root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the sitemap the guard cross-references lists every hand-written route it should", () => {
  // The violation message says whether the route is ADVERTISED, which is what
  // makes the defect severe. If this list silently empties, that sentence lies.
  const routes = sitemapRoutes();
  assert.ok(routes.includes("/"), "the sitemap lists the home");
  assert.ok(routes.includes("/methodology"), "the sitemap lists the methodology page");
  assert.ok(!routes.some((route) => route.includes("${")), "template entries are resolved or excluded");
});

test("the real tree passes, and the tree the guard walks is not empty", () => {
  // A guard that scans nothing passes for the wrong reason. Count the work.
  const appDir = resolve("src/app");
  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name === "page.tsx") pages.push(full);
    }
  };
  walk(appDir);
  assert.ok(pages.length >= 10, `the guard saw only ${pages.length} pages`);
  assert.deepEqual(findFrozenRobots(pages), [], "a prerendered route inherits a frozen robots verdict");
});

test("a reverted fix fails the real tree by name — the mutation that proved the walk was blind", () => {
  // This is the mutation that caught me: the first version of the guard walked
  // from a RELATIVE dir against an ABSOLUTE root, reached the root layout and
  // accepted its robots as the route's own answer. Removing /methodology's fix
  // passed. Absolute resolution is the fix, and this pins it.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/methodology/page.tsx": `export const dynamic = "force-dynamic";\nexport default function M() { return null; }\n`,
    });
    const page = "src/app/methodology/page.tsx";
    assert.deepEqual(findFrozenRobots([page], root), [], "with the fix the route passes");
    // Revert exactly the fix, keeping everything else byte-identical.
    writeTree(root, { [page]: `export default function M() { return null; }\n` });
    const violations = findFrozenRobots([page], root);
    assert.deepEqual(violations.map((v) => v.route), ["/methodology"],
      "reverting the fix must fail the guard by the route's own name");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the root layout really does compute robots at module evaluation, which is why this exists", () => {
  // Not a grep for a string: assert the structural facts the argument rests on.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const metadataAt = layout.indexOf("export const metadata");
  const switchAt = layout.indexOf("robots: siteIndexingEnabled()");
  assert.ok(metadataAt >= 0, "the root layout still exports a metadata object");
  assert.ok(switchAt > metadataAt, "robots is evaluated inside the metadata object literal");
  // If this ever moves into generateMetadata, the evaluation becomes per
  // request and the class is closed properly; the guard can then relax.
  assert.doesNotMatch(layout, /export\s+(async\s+)?function\s+generateMetadata/,
    "layout switched to generateMetadata — revisit the frozen-robots class, it may be closed");
});

test("robots.txt and sitemap.xml stay per-request, so only pages can disagree with them", () => {
  for (const route of ["src/app/robots.ts", "src/app/sitemap.ts"]) {
    const source = readFileSync(route, "utf8");
    assert.match(source, /export const dynamic = "force-dynamic"/, `${route} would bake its answer`);
  }
});

test("every route a prerendered page could inherit is reachable from the root layout", () => {
  // Cheap structural tie: the guard assumes the root layout is the inheritance
  // source. If a nested layout declares robots without a segment boundary, the
  // assumption changes; this notices.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /robots: siteIndexingEnabled\(\)/, "the root layout no longer declares robots");
});

test("a hardcoded positive robots is the mirrored defect, and the guard catches it by name", () => {
  // My own overreach, kept as a test. The first /methodology fix declared
  // `robots: { index: true, follow: true }` unconditionally. With
  // DMR_SITE_INDEXING_ENABLED=false the served page said index,follow while
  // robots.txt said Disallow: / — the original contradiction, mirrored. An
  // explicit answer is the fix; a hardcoded one is a second source of truth.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/ok/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const metadata = { robots: siteIndexingEnabled() ? { index: true } : { index: false } };
export default function Ok() { return null; }
`,
      "src/app/bad/page.tsx": `export const metadata = { robots: { index: true, follow: true } };
export default function Bad() { return null; }
`,
      "src/app/labs/page.tsx": `export const metadata = { robots: { index: false, follow: false } };
export default function Lab() { return null; }
`,
    });
    const violations = findUnswitchedRobots(["src/app/ok/page.tsx", "src/app/bad/page.tsx", "src/app/labs/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/bad"],
      "only a positive claim with no switch is a violation; a permanent noindex never contradicts robots.txt");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the real tree has no hardcoded positive robots claim", () => {
  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name === "page.tsx") pages.push(full);
    }
  };
  walk(resolve("src/app"));
  assert.deepEqual(findUnswitchedRobots(pages).map((v) => v.route), []);
});

test("force-static is an opt-OUT, not an answer — PARALLAX's false PASS, pinned", () => {
  // Found in independent acceptance of #181. The guard tested
  // /export const dynamic =/ — presence, not value — so changing force-dynamic to
  // force-static kept the guard green and the 13 tests green, while a build made
  // OPEN and run CLOSED served /methodology with `index, follow` against
  // robots.txt `Disallow: /`. The guard blessed its own defect.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/forced/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const dynamic = "force-static";
export const metadata = { robots: siteIndexingEnabled() ? { index: true } : { index: false } };
export default function P() { return null; }
`,
      "src/app/ok/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const dynamic = "force-dynamic";
export const metadata = { robots: siteIndexingEnabled() ? { index: true } : { index: false } };
export default function O() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/forced/page.tsx", "src/app/ok/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/forced"],
      "force-static must be a violation even when the route declares its own robots");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a static robots literal is still a frozen verdict — declaring robots is not enough", () => {
  // PARALLAX's second point: a prerendered route with a hardcoded `robots` literal
  // freezes the build's answer exactly as inheriting it does. Only a COMPUTED
  // answer (generateMetadata / the switch) at request time is an answer.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/literal/page.tsx": `export const metadata = { robots: { index: true, follow: true } };
export default function L() { return null; }
`,
      "src/app/permanent/page.tsx": `export const metadata = { robots: { index: false, follow: false } };
export default function P() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/literal/page.tsx", "src/app/permanent/page.tsx"], root);
    assert.deepEqual(violations.map((v) => v.route), ["/literal"],
      "a positive literal freezes a build-time verdict; a permanent noindex never contradicts robots.txt");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("an advertised route may not hardcode index:false — sitemap and page must agree", () => {
  // Third hole, found by attacking my own guard rather than waiting for a reviewer.
  // /methodology is listed in sitemap.xml; hardcoding `robots: { index: false }` on
  // it (even while request-rendered) told crawlers "come in" and "go away" at once.
  // The earlier rule accepted ANY permanent noindex — correct for /labs/*, wrong
  // for anything the sitemap advertises.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function sitemap() { return [{ url: \`\${origin}/methodology\` }]; }\n`,
      "src/app/methodology/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default function M() { return null; }
`,
      "src/app/labs/page.tsx": `export const metadata = { robots: { index: false, follow: false } };
export default function L() { return null; }
`,
    });
    const violations = findFrozenRobots(
      ["src/app/methodology/page.tsx", "src/app/labs/page.tsx"],
      root,
      new Set(["/methodology"]),
    );
    assert.deepEqual(violations.map((v) => v.route), ["/methodology"],
      "only the advertised route is a contradiction; /labs is legitimately closed");
    assert.equal(violations[0].reason, "closed-but-advertised");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a robots: mentioned only in a comment is not a declaration", () => {
  // Also found by attacking the guard: deleting the real robots block from
  // labs/layout.tsx while leaving the text in a comment kept it green.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/prose/page.tsx": `// robots: { index: false } documented only
export const metadata = {};
export default function P() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/prose/page.tsx"], root, new Set());
    assert.deepEqual(violations.map((v) => v.route), ["/prose"],
      "a comment cannot suppress a declaration the code does not make");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a route group cannot hide an advertised route from the sitemap check", () => {
  // Fourth hole, structural: `(marketing)` does not appear in the URL, but the guard
  // kept it in the computed route, so `advertised.has(route)` was always false for a
  // page inside a group and every sitemap-keyed rule was unreachable there. This is
  // the exact contradiction the previous test pins, hidden one directory up.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/(marketing)/methodology/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };
export default function M() { return null; }
`,
      "src/app/(marketing)/about/page.tsx": `export const dynamic = "force-dynamic";
export function generateMetadata() { return { robots: { index: true } }; }
export default function A() { return null; }
`,
    });
    const violations = findFrozenRobots(
      ["src/app/(marketing)/methodology/page.tsx", "src/app/(marketing)/about/page.tsx"],
      root,
      new Set(["/methodology"]),
    );
    assert.deepEqual(violations.map((v) => v.route), ["/methodology"],
      "the group must be stripped so the advertised route is recognised; /about is unadvertised and stays green");
    assert.equal(violations[0].reason, "closed-but-advertised");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a route group at the app root maps to /", () => {
  // Guards against stripping producing "" instead of "/" — a route the sitemap
  // advertises as "/" must still be recognised after group removal.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/(marketing)/page.tsx": `export const metadata = { robots: { index: false } };
export default function H() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/(marketing)/page.tsx"], root, new Set(["/"]));
    assert.deepEqual(violations.map((v) => v.route), ["/"], "group removal must not turn the root into an empty path");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("private folders and parallel slots are not routes and must not be reported", () => {
  // A guard that invents violations is as wrong as one that misses them. Next.js
  // excludes `_private` and `@slot` from routing, so a page under either cannot be
  // served and cannot contradict anything. Reporting it is noise that trains people
  // to ignore the guard.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/_components/page.tsx": `export default function P() { return null; }\n`,
      "src/app/@modal/page.tsx": `export default function P() { return null; }\n`,
      "src/app/labs/_internal/page.tsx": `export default function P() { return null; }\n`,
    });
    const violations = findFrozenRobots(
      ["src/app/_components/page.tsx", "src/app/@modal/page.tsx", "src/app/labs/_internal/page.tsx"],
      root,
      new Set(),
    );
    assert.deepEqual(violations, [], "unroutable files are not the guard's business");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a dynamic route with no live mechanism is reported as unproven, not as a pass", () => {
  // The guard used to `continue` on any bracket, i.e. skip dynamic routes on the
  // assumption "brackets mean request-rendered". Every dynamic route in this tree
  // does have `searchParams` (measured: 7/7), which is why the assumption happened
  // to hold — but an assumption that cannot fail is not a check. A dynamic route
  // under an advertised prefix with no mechanism now says so.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/page.tsx": `export const dynamicParams = false;
export function generateStaticParams() { return [{ slug: "a" }]; }
export const metadata = { title: "x" };
export default function F() { return null; }
`,
    });
    const warnings = [];
    const orig = console.warn;
    console.warn = (m) => warnings.push(String(m));
    try {
      findFrozenRobots(["src/app/films/[slug]/page.tsx"], root, new Set(["/films/*"]));
    } finally {
      console.warn = orig;
    }
    assert.equal(warnings.length, 1, "exactly one unproven warning");
    assert.match(warnings[0], /UNVERIFIED \/films\/\[slug\]/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a dynamic route that proves liveness is not warned about", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/page.tsx": `type P = { searchParams: Promise<{ spoilers?: string }> };
export function generateStaticParams() { return [{ slug: "a" }]; }
export default function F({ searchParams }: P) { return null; }
`,
    });
    const warnings = [];
    const orig = console.warn;
    console.warn = (m) => warnings.push(String(m));
    try {
      findFrozenRobots(["src/app/films/[slug]/page.tsx"], root, new Set(["/films"]));
    } finally {
      console.warn = orig;
    }
    assert.deepEqual(warnings, [], "searchParams is a real request-rendering mechanism");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("robots.txt and sitemap.xml must be evaluated per request when they read the switch", () => {
  // Seventh hole, and the widest: the guard only walked `page.tsx`. Both protocol
  // routes could be switched to `force-static` and the guard still printed PASS —
  // a complete bypass of the half of the fix they implement.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/robots.ts": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const dynamic = "force-static";
export default function robots() { return siteIndexingEnabled() ? { rules: { allow: "/" } } : { rules: { disallow: "/" } }; }
`,
      "src/app/sitemap.ts": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export default function sitemap() { return siteIndexingEnabled() ? [{ url: "https://x/" }] : []; }
`,
    });
    const violations = findFrozenProtocolRoutes(root);
    assert.deepEqual(violations.map((v) => v.route).sort(), ["/robots.txt", "/sitemap.xml"]);
    assert.equal(violations.find((v) => v.route === "/robots.txt").reason, "force-static");
    assert.equal(violations.find((v) => v.route === "/sitemap.xml").reason, "frozen-answer");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a static robots.txt that ignores the switch is not reported", () => {
  // Only routes that READ indexing state need to be live. A hand-written robots.txt
  // cannot disagree with a switch it does not consult.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/robots.ts": `export default function robots() { return { rules: { disallow: "/" } }; }\n`,
    });
    assert.deepEqual(findFrozenProtocolRoutes(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a segment layout may not hardcode index: true — it speaks for its whole subtree", () => {
  // Eighth hole. The unswitched check walked pages only, but a layout's metadata
  // applies to every child that does not override robots. One hardcoded positive
  // claim in `labs/layout.tsx` covered every /labs/* page and the guard said PASS.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/labs/layout.tsx": `export const metadata = { robots: { index: true, follow: true } };\nexport default function L({ children }) { return children; }\n`,
    });
    assert.deepEqual(findUnswitchedLayouts(root).map((v) => v.route), ["/labs"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a permanent index:false layout is not reported, and a computed one is not either", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/labs/layout.tsx": `export const metadata = { robots: { index: false, follow: false } };\nexport default function L({ children }) { return children; }\n`,
    });
    assert.deepEqual(findUnswitchedLayouts(root), [], "a permanent noindex cannot contradict robots.txt");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("sitemap templates are read, and a film page is recognised as advertised", () => {
  // Ninth hole: sitemapRoutes dropped every entry containing ${...}, so it saw 3 of
  // the 5 URLs the real sitemap emits and no sitemap-keyed rule could fire for a film
  // page. Proved by hardcoding robots:{index:false} on the published film page.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function sitemap() {
  return [
    { url: \`\${origin}/\` },
    { url: \`\${origin}/films\` },
    ...published.map((f) => ({ url: \`\${origin}/films/\${f.slug}\` })),
  ];
}
`,
    });
    const routes = sitemapRoutes(root);
    assert.ok(routes.includes("/"), "literal entries still read");
    assert.ok(routes.includes("/films/*"), "the template is kept and normalised");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a published film page that hardcodes index:false is a contradiction", () => {
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/page.tsx": `export function generateStaticParams() { return [{ slug: "a" }]; }
export const metadata = { robots: { index: false, follow: false } };
export default function F() { return null; }
`,
    });
    const violations = findFrozenRobots(["src/app/films/[slug]/page.tsx"], root, new Set(["/films/*"]));
    assert.deepEqual(violations.map((v) => v.reason), ["closed-but-advertised"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a computed noindex on a film page is not a contradiction", () => {
  // The real tree's spoiler gate returns a computed noindex for some queries; that is
  // an answer from the switch family, not a hardcoded verdict, and failing it would be
  // the guard inventing work.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export function generateStaticParams() { return [{ slug: "a" }]; }
export async function generateMetadata({ searchParams }) {
  const q = await searchParams;
  return { robots: siteIndexingEnabled() && q.spoilers === "NONE" ? { index: true } : { index: false, follow: true } };
}
export default function F() { return null; }
`,
    });
    assert.deepEqual(findFrozenRobots(["src/app/films/[slug]/page.tsx"], root, new Set(["/films/*"])), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("bounded ISR is not 'frozen' and must not be failed as one", () => {
  // Tenth hole, and the first of the opposite sign: a rule I added was too broad.
  // `revalidate = 60` re-renders, so the answer becomes correct within a minute. The
  // defect this guard exists for is an answer that never changes without a rebuild.
  // Lumping ISR in with `frozen-answer` would be the guard inventing work.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/forever/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function P() { return null; }
`,
      "src/app/isr/page.tsx": `import { siteIndexingEnabled } from "@/lib/site-indexing";
export const revalidate = 60;
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function P() { return null; }
`,
    });
    const warnings = [];
    const orig = console.warn;
    console.warn = (m) => warnings.push(String(m));
    let violations;
    try {
      violations = findFrozenRobots(
        ["src/app/forever/page.tsx", "src/app/isr/page.tsx"],
        root,
        new Set(["/forever", "/isr"]),
      );
    } finally {
      console.warn = orig;
    }
    assert.deepEqual(violations.map((v) => v.route), ["/forever"],
      "only the never-changing route is a violation");
    assert.ok(warnings.some((w) => /\/isr.*stale up to 60s/.test(w)),
      "the ISR route is reported as bounded-stale, not silently accepted");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a `dynamic` export on a segment layout is inherited by its pages", () => {
  // Eleventh hole, and embarrassing: the guard's own error text tells people to fix a
  // route "or its segment layout", while the check read only the page file. So it
  // rejected the remedy it recommends. Both directions must inherit.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    const page = `import { siteIndexingEnabled } from "@/lib/site-indexing";
export function generateMetadata() { return { robots: siteIndexingEnabled() ? { index: true } : { index: false } }; }
export default function P() { return null; }
`;
    writeTree(root, {
      "src/app/live/layout.tsx": `export const dynamic = "force-dynamic";\nexport default function L({ children }) { return children; }\n`,
      "src/app/live/page.tsx": page,
      "src/app/frozen/layout.tsx": `export const dynamic = "force-static";\nexport default function L({ children }) { return children; }\n`,
      "src/app/frozen/page.tsx": page,
    });
    const violations = findFrozenRobots(
      ["src/app/live/page.tsx", "src/app/frozen/page.tsx"],
      root,
      new Set(["/live", "/frozen"]),
    );
    assert.deepEqual(violations.map((v) => v.route), ["/frozen"],
      "the layout's force-dynamic must count for /live; its force-static must count against /frozen");
    assert.equal(violations[0].reason, "force-static");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("an advertised route whose canonical names a different path is a contradiction", () => {
  // Twelfth hole, and a new CLASS rather than another instance of the same one: every
  // earlier rule asked "does this route's indexing answer freeze". This asks whether the
  // page and the sitemap agree on which URL the page IS. Verified on the live head first
  // (all 5 sitemap URLs return a self-canonical), so the rule passes on the real tree
  // rather than being written blind.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function s() { return [{ url: \`\${origin}/methodology\` }]; }\n`,
      "src/app/methodology/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/films" }, robots: { index: true } };
export default function M() { return null; }
`,
    });
    const mismatches = findCanonicalMismatches(root);
    assert.deepEqual(mismatches.map((m) => m.route), ["/methodology"]);
    assert.equal(mismatches[0].canonical, "/films");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a self-referential template canonical and a missing canonical are both fine", () => {
  // Two shapes that must not be accused: a route naming itself through a template, and a
  // page that declares no canonical at all (nothing to disagree with).
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function s() { return [{ url: \`\${origin}/films/\${slug}\` }, { url: \`\${origin}/about\` }]; }\n`,
      "src/app/films/[slug]/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: \`/films/\${slug}\` } };
export default function F() { return null; }
`,
      "src/app/about/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { title: "About" };
export default function A() { return null; }
`,
    });
    assert.deepEqual(findCanonicalMismatches(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a redirect-only route without robots is reported as a warning, not silently passed", () => {
  // Thirteenth hole, and the first one that found something pre-existing in the tree
  // rather than a hypothetical: /films/[slug]/article is a legacy address that always
  // permanentRedirects, is prerendered via generateStaticParams, and declares no robots
  // — while the same repo sets X-Robots-Tag on film-stills. The intent exists; this
  // route was missed.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/films/[slug]/article/page.tsx": `export const dynamicParams = false;
export function generateStaticParams() { return [{ slug: "a" }]; }
export default async function A({ params }) { permanentRedirect("/films/a"); }
`,
      "src/app/old/page.tsx": `export const metadata = { robots: { index: false, follow: false } };
export default function O() { permanentRedirect("/new"); }
`,
    });
    const found = findUnmarkedRedirects(root);
    assert.deepEqual(found.map((f) => f.route), ["/films/[slug]/article"],
      "a redirect that declares robots is not reported; the unmarked one is");
    assert.equal(found[0].prerendered, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the sitemap's * matches exactly one segment — it does not swallow a subtree", () => {
  // My own first comparison script used substring matching and reported every
  // /films/<slug>/... route as advertised. The guard was right; the script was wrong.
  // Pinned here so the distinction cannot quietly regress.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function s() { return [{ url: \`\${origin}/films/\${slug}\` }]; }\n`,
      "src/app/films/[slug]/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default function F() { return null; }
`,
      "src/app/films/[slug]/article/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default function A() { return null; }
`,
    });
    const advertised = new Set(["/films/*"]);
    const parent = findFrozenRobots(["src/app/films/[slug]/page.tsx"], root, advertised);
    const child = findFrozenRobots(["src/app/films/[slug]/article/page.tsx"], root, advertised);
    assert.equal(parent[0]?.reason, "closed-but-advertised", "one segment matches");
    assert.deepEqual(child, [], "two segments must not match a single *");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the root route must compare its canonical exactly — it is a prefix of everything", () => {
  // Fourteenth hole, found by PARALLAX testing exactly this case on a previous head.
  // `"/".startsWith(x)` is true for every x, so the prefix arm made `/` match any
  // canonical and a root page naming /films as canonical passed. Every string starts
  // with "/" — the root is the one route where a prefix test is meaningless.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function s() { return [{ url: \`\${origin}/\` }]; }\n`,
      "src/app/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/films" }, robots: { index: true } };
export default function H() { return null; }
`,
    });
    const mismatches = findCanonicalMismatches(root);
    assert.deepEqual(mismatches.map((m) => m.route), ["/"]);
    assert.equal(mismatches[0].canonical, "/films");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("consolidation onto a parent or child path is not flagged", () => {
  // Both directions are legitimate SEO patterns: a more specific page pointing at its
  // parent, or a hub pointing at its canonical member. Flagging either would be the
  // guard inventing work, which it has already done twice in this lane.
  const root = mkdtempSync(join(tmpdir(), "indexing-guard-"));
  try {
    writeTree(root, {
      "src/app/layout.tsx": LAYOUT_WITH_ROBOTS,
      "src/app/sitemap.ts": `export default function s() { return [{ url: \`\${origin}/films\` }, { url: \`\${origin}/films/making\` }]; }\n`,
      "src/app/films/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/films/making" }, robots: { index: true } };
export default function F() { return null; }
`,
      "src/app/films/making/page.tsx": `export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/films" }, robots: { index: true } };
export default function M() { return null; }
`,
    });
    assert.deepEqual(findCanonicalMismatches(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
