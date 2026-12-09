#!/usr/bin/env node
/**
 * Build-time assertion: a statically prerendered route must decide its own
 * indexing, because the root layout's decision is frozen into it.
 *
 * Why this exists
 * ---------------
 * `src/app/layout.tsx` computes `robots` inside `export const metadata`, an
 * object literal evaluated when the module is first required:
 *
 *   - for a **dynamic** route that is once per request, so a runtime
 *     `DMR_SITE_INDEXING_ENABLED` takes effect;
 *   - for a **static** route it is once per *build*, and the bytes are reused
 *     forever behind `x-nextjs-cache: HIT`.
 *
 * The second case is not hypothetical. On the same build, started with
 * `DMR_SITE_INDEXING_ENABLED=true`: `/robots.txt` answered `Allow: /`,
 * `/sitemap.xml` listed `https://origin/methodology`, and `/` and every
 * `/films/*` page dropped `noindex` — while `/methodology` kept serving the
 * `noindex, nofollow` frozen at build time. A sitemap inviting crawlers to a
 * page that tells them to go away. Every existing gate was green, including
 * the source-reading test that claims the switch is read "at one evaluation
 * time": it greps for `const` at module scope and cannot see which module is
 * evaluated per request.
 *
 * What counts as the defect
 * -------------------------
 * A prerendered route (a `page.tsx` with neither `export const dynamic` nor
 * `export const revalidate = 0`, not under a `[param]` segment) that does NOT
 * declare its own `robots` metadata. Such a route inherits a build-time
 * verdict it cannot react to. The fix is per route, and either shape is fine:
 *   - `export const dynamic = "force-dynamic"` — evaluated per request;
 *   - an explicit `robots` in that route's own `generateMetadata`/`metadata` —
 *     the route states its own answer regardless of evaluation time.
 * `/labs/*` passes through its layout, which declares `robots`; that is a route
 * answering for itself, so a segment `layout.tsx` with `robots` counts too.
 *
 * Exit 0 when nothing violates; exit 1 lists every violation with its fix.
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";

const APP_DIR = "src/app";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name === "page.tsx") out.push(full);
  }
  return out;
}

/** True when this file or one of its ancestor segment layouts declares robots. */
/**
 * Source text with comments removed, so a `robots:` mentioned in prose is not an
 * answer. Found by my own attack: deleting the real robots block from
 * `labs/layout.tsx` while leaving `// robots: { index: false }` in a comment kept
 * the guard green — the same representation-for-semantics defect the whole file
 * exists to catch, inside the file itself.
 */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function declaresOwnRobots(page, root) {
  // Absolute from the first step: a relative page path with an absolute
  // appRoot never compares equal, so the walk used to reach the root layout
  // and accept its `robots` as the route's own answer — the exact blindness
  // this check exists to avoid. (A mutant proved it: removing the fix passed.)
  let dir = dirname(resolve(root, page));
  const appRoot = resolve(root, APP_DIR);
  for (;;) {
    // The ROOT layout is the thing being compensated for, not an answer: its
    // `robots` is exactly the build-time verdict this check exists to catch.
    // A segment layout (`labs/layout.tsx`) IS an answer and counts.
    const atAppRoot = dir === appRoot;
    for (const name of ["page.tsx", "layout.tsx"]) {
      if (atAppRoot && name === "layout.tsx") continue;
      const candidate = join(dir, name);
      if (!existsSync(candidate)) continue;
      const source = stripComments(readFileSync(candidate, "utf8"));
      // A `robots` key alone is not an answer at request time. What matters is
      // whether it is COMPUTED when the route renders — a generateMetadata, or a
      // call to the switch — or a literal frozen at build. PARALLAX's point, and
      // it is correct: a static route carrying a literal robots is still the
      // defect, just a self-declared version of it.
      if (!/\brobots\s*:/.test(source)) continue;
      const computed =
        /export\s+(async\s+)?function\s+generateMetadata\s*\(/.test(source) ||
        /siteIndexingEnabled\s*\(/.test(source) ||
        /resolveIndexingRequest\s*\(/.test(source);
      // A permanent `index: false` is a different thing from a frozen verdict: it
      // can never contradict robots.txt, whatever the deployment does, because the
      // site never wants these routes indexed. The labs instrument is exactly that.
      // Only a positive claim or a missing claim depends on a build-time decision.
      const permanentlyClosed = /index\s*:\s*false/.test(source) && !/index\s*:\s*true/.test(source);
      return { declared: true, evaluated: computed, permanentlyClosed, at: candidate };
    }
    if (dir === appRoot || dir === root || dir === dirname(dir)) break;
    dir = dirname(dir);
  }
  return { declared: false };
}

/**
 * The routes a `sitemap.ts` can emit: everything the sitemap lists by hand.
 * Read from the source rather than duplicated, because a list that has to be
 * kept in sync is the same class of bug.
 */
export function sitemapRoutes(root = process.cwd()) {
  const path = join(root, "src", "app", "sitemap.ts");
  if (!existsSync(path)) return [];
  const source = readFileSync(path, "utf8");
  const routes = [...source.matchAll(/url:\s*`\$\{origin\}([^`]*)`/g)].map(match => match[1] || "/");
  // A template like /films/<slug> is not noise to be dropped - it is the shape of an
  // advertised URL, and dropping it made every sitemap-keyed rule blind to film pages.
  // Measured: the real sitemap emits 5 URLs, this function saw 3, so
  // closed-but-advertised could never fire for a film page. Proved by hardcoding
  // robots: { index: false } on a published film page: guard PASS.
  return routes.map((route) => (route.includes("${") ? route.replace(/\$\{[^}]*\}/g, "*") : route));
}

/**
 * A route that states its own `robots` must derive it from the ONE switch.
 *
 * Found by my own fix, not by a reviewer: the first version of the
 * /methodology change declared a hard `robots: { index: true }`. With
 * DMR_SITE_INDEXING_ENABLED=false that served `index, follow` on a page whose
 * robots.txt said `Disallow: /` — the same contradiction as the original
 * defect, mirrored. An explicit answer is right; a hardcoded one is a second
 * source of truth for a decision that already has one.
 */
export function findUnswitchedRobots(pages, root = process.cwd()) {
  const violations = [];
  const unproven = [];
  for (const given of pages) {
    const page = resolve(root, given);
    if (!existsSync(page)) continue;
    const source = stripComments(readFileSync(page, "utf8"));

    if (!/\brobots\s*:/.test(source)) continue;
    // The switch may be reached through the route's own import or a helper it
    // calls; require the family that eventually reads it.
    const derived =
      /siteIndexingEnabled\s*\(/.test(source) || /resolveIndexingRequest\s*\(/.test(source);
    if (derived) continue;
    // Only a POSITIVE claim is a second source of truth. A permanent `index:
    // false` (the labs instrument, an article's session view) can never
    // contradict robots.txt, and forcing the switch into it would be the wrong
    // fix. A positive claim with no switch is exactly the mirrored defect.
    const claimsIndexable = /index\s*:\s*true/.test(source);
    if (claimsIndexable) violations.push({ page, route: routeOf(resolve(root, APP_DIR), page) });
  }
  return violations;
}

/**
 * A segment `layout.tsx` speaking `robots` speaks for its whole subtree, so a
 * hardcoded positive claim there is the same second-source-of-truth defect as one in
 * a page — but wider, because it covers every child that does not override it. The
 * unswitched check walked pages only. Found by asking what else can declare robots
 * rather than what else can be written in a page. Eight hole.
 */
export function findUnswitchedLayouts(root = process.cwd()) {
  const violations = [];
  const appDir = resolve(root, APP_DIR);
  for (const layout of walkNamed(appDir, "layout.tsx")) {
    const source = stripComments(readFileSync(layout, "utf8"));
    if (!/\brobots\s*:/.test(source)) continue;
    if (/siteIndexingEnabled\s*\(/.test(source) || /resolveIndexingRequest\s*\(/.test(source)) continue;
    // Same rule as pages: only a positive claim is a contradiction. A permanent
    // `index: false` (the labs instrument) cannot disagree with robots.txt.
    if (!/index\s*:\s*true/.test(source)) continue;
    violations.push({
      page: layout,
      route: routeOf(appDir, layout).replace(/\/layout\.tsx$/, "").replace(/layout\.tsx$/, "") || "/",
    });
  }
  return violations;
}

function* walkNamed(dir, name) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walkNamed(full, name);
    else if (entry === name) yield full;
  }
}

function routeOf(appDir, page) {
  return "/" + relative(appDir, page).split("\\").join("/").replace(/\/page\.tsx$/, "").replace(/^page\.tsx$/, "");
}

/**
 * Does the sitemap advertise this concrete route? A template such as /films/* or
 * /films/*\/making matches any route of that shape; a literal entry matches only
 * itself. Without it, keeping the templates would have changed nothing.
 */
function isAdvertised(advertised, route) {
  // A source route says `[slug]`; the sitemap says `*`. Those are the same URL
  // position, and comparing them literally made the ninth hole invisible: the guard
  // saw the sitemap correctly and still matched nothing.
  const target = route.split("/").filter(Boolean).map((seg) => (/^\[.*\]$/.test(seg) ? "*" : seg));
  for (const entry of advertised) {
    if (entry === route) return true;
    const parts = entry.split("/").filter(Boolean);
    if (!parts.includes("*")) continue;
    if (parts.length !== target.length) continue;
    if (parts.every((part, i) => part === "*" || part === target[i])) return true;
  }
  return false;
}

/**
 * Every URL a sitemap advertises must be able to name itself as canonical, or the
 * sitemap is inviting crawlers to a page that points somewhere else. This is a
 * different question from "does it freeze" — the two defects can exist independently,
 * and only the second was being asked. Measured on this head first: all 5 sitemap URLs
 * return a self-referential canonical, so this rule passes on the real tree rather than
 * being a rule written in the blind.
 *
 * Reads the source rather than the served HTML because the guard runs before build.
 * A route with no `alternates.canonical` inherits none and is not a violation — only a
 * canonical that names a DIFFERENT path is.
 */
export function findCanonicalMismatches(root = process.cwd()) {
  const appDir = resolve(root, APP_DIR);
  const violations = [];
  const advertised = sitemapRoutes(root);
  for (const page of walk(appDir)) {
    const source = stripComments(readFileSync(page, "utf8"));
    const canonical = /canonical\s*:\s*[`"']([^`"']+)[`"']/.exec(source)?.[1];
    if (!canonical) continue;
    const route = routeOf(appDir, page);
    // A template canonical (`/films/${film.slug}`) is the route naming itself; compare
    // the literal prefix before any interpolation.
    const literal = canonical.split("${")[0].replace(/\/+$/, "");
    if (!literal) continue;
    // Fourteenth hole, found by PARALLAX testing the root: `"/".startsWith(...)` is true
    // for every string, so the third arm below made the ROOT route match any canonical.
    // A page naming a different path as canonical passed because every path starts with
    // "/". The root must compare exactly; only a real segment prefix may match loosely.
    const routePrefix = route.replace(/\[[^\]]+\]/g, "").replace(/\/+$/, "");
    const matches =
      route === literal ||
      (routePrefix !== "" && (route.startsWith(literal + "/") || literal.startsWith(routePrefix + "/"))) ||
      (routePrefix !== "" && literal === routePrefix);
    if (matches) continue;
    // Only report when the route is actually advertised; a canonical pointing elsewhere
    // on an unadvertised page is a different question, not this one.
    const advertisedHere = advertised.some((entry) => {
      const norm = entry.replace(/\*/g, "x");
      return norm === route || route.startsWith(norm) || norm.startsWith(route.replace(/\[[^\]]+\]/g, "x"));
    });
    if (advertisedHere) violations.push({ route, page, canonical });
  }
  return violations;
}

/**
 * A route that only redirects is a crawl surface too: a permanent redirect is itself a
 * stable URL that a crawler may have already recorded, and its 308 carries no metadata
 * of its own. This tree proves the intent exists elsewhere — `film-stills/[file]/route.ts`
 * sets `X-Robots-Tag: noindex, nofollow` — but `/films/[slug]/article` redirects with
 * neither `robots` nor a header, while still being prerendered via generateStaticParams.
 *
 * Reported as UNVERIFIED rather than fatal: whether a 308 alone is enough depends on the
 * crawler and on whether the address was ever published, and I have not measured that.
 * Silence would be the wrong answer either way.
 */
export function findUnmarkedRedirects(root = process.cwd()) {
  const appDir = resolve(root, APP_DIR);
  const found = [];
  for (const page of walk(appDir)) {
    const source = stripComments(readFileSync(page, "utf8"));
    if (!/permanentRedirect\s*\(|(^|[^.\w])redirect\s*\(/.test(source)) continue;
    if (/robots\s*:/.test(source)) continue;
    const prerendered = /export\s+function\s+generateStaticParams\s*\(/.test(source);
    found.push({ route: routeOf(appDir, page), page, prerendered });
  }
  return found;
}

export function findFrozenRobots(pages, root = process.cwd(), advertised = new Set(sitemapRoutes(root))) {
  const appDir = resolve(root, APP_DIR);
  const violations = [];
  const unproven = [];
  for (const given of pages) {
    // Root-relative throughout. A path read against cwd while `root` was used
    // only for the walk made the guard inspect a DIFFERENT file than the tree
    // under test — the same blindness as the relative-vs-absolute walk, one
    // level down. The test suite caught it with a synthetic tree.
    const page = resolve(root, given);
    const source = stripComments(readFileSync(page, "utf8"));
    let route = "/" + relative(appDir, page).split("\\").join("/").replace(/\/page\.tsx$/, "").replace(/^page\.tsx$/, "");
    // Route groups — `(marketing)` — do not appear in the URL. Leaving them in the
    // computed route meant the sitemap lookup never matched, so every rule keyed on
    // "is this route advertised?" was silently unreachable for any page inside a
    // group. Fourth false PASS, and the first one that is structural rather than an
    // ordering mistake: the guard was inspecting a route that does not exist.
    // Next.js route groups `(g)` vanish from the URL; private folders `_p` and
    // parallel slots `@s` are not routes at all. A private folder reported as a
    // violation is a guard inventing work — the mirror image of a false PASS, and
    // still wrong. Skipped rather than renamed, so the guard stays silent on files
    // that cannot be served.
    const rawSegments = route.split("/").filter(Boolean);
    if (rawSegments.some((seg) => /^[_@]/.test(seg))) continue;
    route = "/" + rawSegments.filter((seg) => !/^\(.*\)$/.test(seg)).join("/");
    if (route !== "/") route = route.replace(/\/+$/, "");
    if (route.includes("../")) route = "/";
    // Dynamic segments were skipped on an assumption — "a bracket means request
    // rendered". Measured on this head: /films/[slug] IS request-rendered (OPEN
    // inherits the layout, CLOSED says noindex, both /films/the-truman-show and
    // /making flip), so the skip happens to be right here. But it is right by
    // accident: the page uses generateStaticParams with dynamicParams = false and
    // declares no `dynamic`, so nothing in its source would have caught it if the
    // answer ever stopped changing. A skip that cannot fail is not a check. The
    // route is now proven by the A/B harness in docs/123-AXIOM/ab-head-a9fa72f/,
    // and this comment records that the guard does NOT verify it — the honest state
    // is "unchecked, verified out of band", not "checked".
    if (/\[[^\]]+\]/.test(route)) {
      // A dynamic segment is not automatically request-rendered, and skipping it on
      // sight made every sitemap-keyed rule unreachable for /films/<slug> — proved by
      // hardcoding `robots: { index: false }` on the published film page: guard PASS.
      // The advertised-closed contradiction is checked FIRST, regardless of how the
      // route renders; then the live-mechanism question decides only whether to warn.
      const advertisedUnder = isAdvertised(advertised, route);
      const declares = declaresOwnRobots(page, root);
      if (advertisedUnder && declares.declared && declares.permanentlyClosed && !declares.evaluated) {
        violations.push({ route, page, reason: "closed-but-advertised" });
        continue;
      }
      const live =
        /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/.test(source) ||
        /export\s+const\s+revalidate\s*=\s*0\b/.test(source) ||
        /searchParams/.test(source);
      if (advertisedUnder && !live) unproven.push({ route, page, why: "no force-dynamic, no revalidate = 0, no searchParams" });
      continue;
    }
    // The VALUE matters, not the presence of the declaration. PARALLAX found this
    // as a false PASS: changing `force-dynamic` to `force-static` kept the guard
    // green, because `/export const dynamic =/` matches both. `force-static` is
    // the exact failure this guard exists for — a route that opts OUT of request
    // rendering — so accepting it was the guard blessing its own defect.
    // A `dynamic` export on a SEGMENT LAYOUT applies to every route beneath it, and
    // reading only the page file missed that: `force-dynamic` in
    // methodology/layout.tsx was reported as `frozen-answer`. The guard's own error
    // message already told people to fix the route "or its segment layout", so it
    // was rejecting the remedy it recommends — eleventh hole, opposite sign.
    const dynamicValue =
      /export\s+const\s+dynamic\s*=\s*["']([^"']+)["']/.exec(source)?.[1] ??
      (() => {
        for (let dir = dirname(page); dir.startsWith(appDir); dir = dirname(dir)) {
          const layout = join(dir, "layout.tsx");
          if (!existsSync(layout)) {
            if (dir === appDir) break;
            continue;
          }
          const declared = /export\s+const\s+dynamic\s*=\s*["']([^"']+)["']/.exec(
            stripComments(readFileSync(layout, "utf8")),
          )?.[1];
          if (declared) return declared;
          if (dir === appDir) break;
        }
        return undefined;
      })();
    const optedOut = dynamicValue === "force-static" || dynamicValue === "error";
    const requestRendered = dynamicValue === "force-dynamic";
    const noCache = /export\s+const\s+revalidate\s*=\s*0\b/.test(source);
    // Bounded ISR is not the same property as a frozen build. A page re-rendering
    // every N seconds has an answer that becomes correct within N; the defect this
    // guard exists for is an answer that never changes without a rebuild. Lumping
    // them flagged legitimate ISR as 'frozen-answer' — a guard inventing work, which
    // is the failure mode I keep having to fix from the other side.
    const boundedIsr = /export\s+const\s+revalidate\s*=\s*([1-9]\d*)\b/.exec(source)?.[1];
    // A route that declares robots AND is request-rendered answers for itself at
    // request time. A route that declares a *static* robots literal still freezes
    // the build's answer, which is the defect — so `robots:` alone is not enough.
    const declares = declaresOwnRobots(page, root);
    // A COMPUTED robots is not sufficient on its own. Without `force-dynamic` the
    // route is still prerendered, so the computation runs once at build and the
    // result is frozen — PARALLAX's second control: deleting the dynamic line and
    // single-quoting the import kept this guard green while the served page said
    // index,follow against robots.txt Disallow: /. Request-time evaluation needs
    // BOTH a computed answer AND request rendering. A permanent noindex is the only
    // exception, because it cannot contradict robots.txt whatever the build did.
    // A permanent `index: false` is legitimate ONLY for a route the sitemap does
    // not advertise. Found by attacking my own guard: `/methodology` — which IS in
    // sitemap.xml — silently switched to a hardcoded `robots: { index: false }`
    // passed, because the earlier rule accepted any permanent noindex. A route the
    // sitemap invites crawlers to must derive its answer from the switch, or it is
    // the same contradiction from the other side.
    const advertisedHere = isAdvertised(advertised, route);
    const closedButAdvertised = declares.permanentlyClosed && advertisedHere;
    const answersAtRequestTime =
      declares.declared &&
      !closedButAdvertised &&
      (requestRendered || (!optedOut && declares.permanentlyClosed));
    // The advertised-and-hardcoded-noindex contradiction is independent of how the
    // route renders: a request-rendered page that always says noindex is still a
    // sitemap that invites crawlers to a page that refuses them. Checked BEFORE the
    // request-rendered shortcut, which is what hid it.
    if (closedButAdvertised) {
      violations.push({ route, page, reason: "closed-but-advertised" });
      continue;
    }
    if (requestRendered || noCache) continue;
    if (boundedIsr) {
      // Reported so nobody assumes it is live, and not fatal because it is not frozen.
      unproven.push({ route, page, why: `stale up to ${boundedIsr}s (revalidate), not frozen` });
      continue;
    }
    if (answersAtRequestTime) continue;
    violations.push({
      route,
      page,
      reason: optedOut
        ? "force-static"
        : declares.declared
          ? "frozen-answer" // it declares robots, but nothing makes it request-rendered
          : closedButAdvertised
            ? "closed-but-advertised"
            : "inherits",
    });
  }
  if (unproven.length) {
    // Printed, never fatal: these are routes the guard could not verify, not routes
    // it found broken. Silence would be a claim the guard has not earned.
    for (const u of unproven) console.warn(`static indexing assertion: UNVERIFIED ${u.route} — ${u.why} (${u.page})`);
  }
  return violations;
}

/**
 * `robots.ts` and `sitemap.ts` describe what is indexable NOW, so they must be
 * evaluated per request. The guard only walked `page.tsx` files, which meant both
 * could be switched to `force-static` and the guard would still print PASS — a
 * complete bypass of the fix they are the other half of. Found by asking "what does
 * this guard not look at?" instead of "what can I write inside a page?".
 */
export function findFrozenProtocolRoutes(root = process.cwd()) {
  const violations = [];
  for (const file of ["src/app/robots.ts", "src/app/sitemap.ts"]) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const source = stripComments(readFileSync(path, "utf8"));
    const value = /export\s+const\s+dynamic\s*=\s*["']([^"']+)["']/.exec(source)?.[1];
    const noCache = /export\s+const\s+revalidate\s*=\s*0\b/.test(source);
    const readsSwitch = /siteIndexingEnabled\s*\(/.test(source);
    // Only routes that read the switch need to be live; a static robots.txt that
    // ignores indexing state cannot contradict anything.
    if (!readsSwitch) continue;
    if (value === "force-dynamic" || noCache) continue;
    violations.push({ route: "/" + file.split("/").pop().replace(/\.ts$/, ".txt").replace("sitemap.txt", "sitemap.xml"), page: path, reason: value === "force-static" || value === "error" ? "force-static" : "frozen-answer" });
  }
  return violations;
}

const invokedDirectly = process.argv[1]?.endsWith("assert-static-indexing-routes.mjs");
if (invokedDirectly) {
  const pages = walk(APP_DIR);
  const violations = findFrozenRobots(pages);
  const unswitched = findUnswitchedRobots(pages);
  const protocol = findFrozenProtocolRoutes();
  const layoutClaims = findUnswitchedLayouts();
  const canonical = findCanonicalMismatches();
  const redirects = findUnmarkedRedirects();
  const advertised = new Set(sitemapRoutes());
  for (const { route, page } of unswitched) {
    console.error(
      `static indexing assertion: ${route} declares robots without the site switch (${page}).\n` +
        `  A hardcoded answer is a second source of truth: with indexing closed it would\n` +
        `  advertise a page that robots.txt disallows. Derive it from\n` +
        `  \`siteIndexingEnabled()\` like every other crawlable surface.`,
    );
  }
  for (const { route, page, reason } of protocol) {
    console.error(
      `static indexing assertion: ${route} ${reason === "force-static" ? 'is marked `dynamic = "force-static"`' : "declares no `dynamic`"} but reads the indexing switch (${page}).\n` +
        `  robots.txt and sitemap.xml describe what is indexable NOW; baked at build time they\n` +
        `  disagree with every page that reads the same switch per request.` +
        (reason === "force-static" ? "" : `\n  Add \`export const dynamic = "force-dynamic"\`.`),
    );
  }
  for (const { route, page } of layoutClaims) {
    console.error(
      `static indexing assertion: the layout at ${route} declares a hardcoded \`index: true\` (${page}).\n` +
        `  A segment layout speaks for its whole subtree, so this is a positive crawl claim\n` +
        `  with no site switch behind it: closed builds would advertise pages robots.txt\n` +
        `  disallows. Derive it from \`siteIndexingEnabled()\`.`,
    );
  }
  for (const { route, page, canonical: target } of canonical) {
    console.error(
      `static indexing assertion: ${route} advertises \`${target}\` as its canonical (${page}).\n` +
        `  The sitemap lists this route; a canonical naming a different path tells crawlers the\n` +
        `  two disagree about which URL is the page. Point it at the route's own path.`,
    );
  }
  for (const { route, page, prerendered } of redirects) {
    console.warn(
      `static indexing assertion: UNMARKED REDIRECT ${route}${prerendered ? " (prerendered)" : ""} redirects without declaring \`robots\` (${page}).\n` +
        `  A permanent redirect is a stable address with no metadata of its own. Either give it\n` +
        `  \`robots: { index: false }\` or set X-Robots-Tag on the response. Warning, not fatal:\n` +
        `  whether a bare 308 is enough depends on the crawler, which is not measured here.`,
    );
  }
  if (canonical.length > 0) process.exitCode = 1;
  if (layoutClaims.length > 0) process.exitCode = 1;
  if (protocol.length > 0) process.exitCode = 1;
  if (unswitched.length > 0) process.exitCode = 1;
  if (violations.length === 0) {
    console.log(
      "static indexing assertion: PASS — every prerendered route decides its own indexing",
    );
  } else {
    for (const { route, page, reason } of violations) {
      const listed = isAdvertised(advertised, route) ? " and is listed in sitemap.xml" : "";
      const because =
        reason === "frozen-answer"
          ? "declares robots but is still prerendered, so that answer is computed once at build"
          : reason === "closed-but-advertised"
            ? "is listed in sitemap.xml but hardcodes `index: false`, so the sitemap and the page disagree"
            : reason === "force-static"
              ? 'is marked `dynamic = "force-static"`, which opts out of request rendering'
              : "declares no robots";
      console.error(
        `static indexing assertion: ${route} ${because} (${page}).\n` +
          `  The root layout computes robots when its module is evaluated — at build time\n` +
          `  for a static route — so the build's answer is frozen into the served bytes and\n` +
          `  cannot follow a runtime DMR_SITE_INDEXING_ENABLED change.\n` +
          `  Either mark the route \`export const dynamic = "force-dynamic"\`, or give that\n` +
          `  route (or its segment layout) its own explicit \`robots\`.`,
      );
    }
    process.exitCode = 1;
  }
}
