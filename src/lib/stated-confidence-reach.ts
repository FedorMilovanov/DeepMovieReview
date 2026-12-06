/**
 * What a reader actually meets, level by level.
 *
 * Two different questions get confused in review, and the confusion has cost
 * two rounds: how many stated grades a package *contains*, and how many a
 * reader *reaches*. A claim is reachable only if the spoiler level reveals the
 * module it sits in, and only if that module's view prints the grade at all.
 *
 * The counts below are therefore not a summary of the data. They are a
 * statement about the page, and the regression suite proves the one part of
 * them that lives outside this file — which views print a stated grade — by
 * rendering every module twice with different grades and diffing the markup.
 */
import { auditFilmEvidence, type UngradedSupportRow } from "@/lib/evidence-audit";
import { projectArticleSections } from "@/lib/film-article";
import { projectFilmModules } from "@/lib/film-module-projection";
import type { Confidence, FilmPackage } from "@/lib/film-package";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";

/**
 * Module kinds whose claims state a confidence their view never prints — as a
 * fact about today's views, for readers of this file. It is not an input: every
 * caller derives the set with `silentModuleKindsFrom`, because a list that is
 * only checked is a list that can be believed after it stops being true.
 *
 * On the published film this is `permission` (six claims) and `autopsy` (one):
 * `permission` prints the narrative state of a scene, `autopsy` its anchors,
 * and neither surfaces the grade stored beside them. Seven claims are silent
 * this way, which is why an inventory counted from the data overstates what the
 * reader is shown. Both directions are proven against a real render in
 * `tests/evidence-reliability.test.ts`.
 */
export const documentedSilentModuleKinds: readonly string[] = ["permission", "autopsy"];

/**
 * The same question, answered from the views instead of from a list.
 *
 * A hard-coded set is right until a surface changes, and one is changing:
 * `arena/e81caa50` deletes every printed grade, after which «permission and
 * autopsy are the silent ones» becomes «all of them are» — and a stale list
 * makes the report claim 37 grades reach a reader who meets none. The merge
 * would be green and the number wrong, which is worse than a failing test.
 *
 * So the caller supplies each view's source and the answer is derived: a view
 * that never mentions `confidenceLabels` cannot print a stated grade. Proven
 * against rendering in `tests/evidence-reliability.test.ts`, which renders
 * every module twice with different grades and diffs the markup — source
 * says what is intended, the render says what happens, and the test requires
 * them to agree.
 */
export function silentModuleKindsFrom(viewSources: ReadonlyMap<string, string>): ReadonlySet<string> {
  const silent = new Set<string>();
  for (const [kind, source] of viewSources) {
    if (!/confidenceLabels\[/.test(source)) silent.add(kind);
  }
  return silent;
}

/**
 * What the article surface publishes, and what it says about it.
 *
 * The counts above describe the dossier page. ENG's reader rewrite (`d25774b`,
 * confirmed deliberate in 7258619791) makes the article the main reader
 * surface and files the dossier in an appendix, which splits a question this
 * module had been answering with one number: a claim can be published on one
 * surface while its reading is printed on another. Measured on this branch,
 * the article page renders 0 readings and 0 grades at every spoiler level,
 * while the dossier page renders 37 — so «the grades are published» is true of
 * the package and false of the surface a reader is sent to.
 *
 * `supported` counts article regions that cite evidence: a paragraph, or an
 * item inside one. They state no confidence of their own — the ruling forbids
 * the article carrying a grade — so what is at stake is not a badge but
 * whether the reader is told that a check behind the sentence reads LOW.
 */
export type ArticleSurfaceReach = {
  level: SpoilerLevel;
  /** Article regions citing evidence that this level reveals. */
  supported: number;
  /** Of those, the ones the surface accompanies with a reading. */
  withReading: number;
  /** Published here, read elsewhere or nowhere. */
  unaccompanied: number;
};

/**
 * `readingsRendered` is a measured count, not a flag, and the distinction cost
 * a mutant: the first version of this function took a boolean «does the
 * article render the note component» and set coverage to 100% when it was
 * true. That is the same error this file was written against — a component
 * that exists somewhere in a tree says nothing about how many claims it
 * actually accompanies, because it returns null for a claim that cites
 * nothing. So the caller must count what a *rendered page* shows and pass the
 * number; the library refuses to infer it.
 */
/**
 * How many readings the article actually prints at a level.
 *
 * The report used to pass a literal `0` here, and the number that came out —
 * 119 citing regions «with no reading printed beside them» — described the page
 * as it was before the readings were added. The note mount is a property of the
 * view, so a constant is the one value that can never be wrong in a way the
 * suite notices: the test measured a real render while the script beside it
 * reported an older page, and both were green.
 *
 * This counts what `ClaimLedgerNote` renders, using its own gate: the note is
 * mounted only by a paragraph block and returns `null` when the support names no
 * record. Both halves are asserted by `tests/evidence-reliability.test.ts`,
 * which compares this number against a real `renderToStaticMarkup` at all five
 * levels, so the two cannot drift the way the report's constant did.
 *
 * Every citation on the published film resolves; an id that resolved nowhere
 * would already be a dangling reference the evidence audit reports.
 */
export function articleReadingsPrinted(pkg: FilmPackage, level: SpoilerLevel): number {
  if (!pkg.article) return 0;
  const { visibleSections } = projectArticleSections(pkg.article, level, { stills: false });
  let printed = 0;
  // Exactly the note's mount site: the paragraph case in `ArticleBlockView`.
  // Every block kind is walked rather than pre-filtered so that a second mount
  // site — if one is ever added — has to be added here too, and the render
  // comparison in the suite will say so.
  for (const section of visibleSections) {
    for (const block of section.blocks) {
      if (block.kind !== "paragraph") continue;
      if ((block.support?.evidenceIds.length ?? 0) === 0) continue;
      printed += 1;
    }
  }
  return printed;
}

export function articleSurfaceReach(
  pkg: FilmPackage,
  level: SpoilerLevel,
  readingsRendered: number,
): ArticleSurfaceReach {
  // Counted from the audit's own walk rather than a second traversal of the
  // article tree. Evidence hangs off five different block shapes — paragraph,
  // pullquote, measurement, timeline items, correction rows — and an inventory
  // that re-enumerated them would be wrong the first time a sixth appears.
  // `ungraded` is the whole population here: no article region states a
  // confidence, because the ruling forbids the article carrying a grade.
  const sections = pkg.article?.sections ?? [];
  const supported = auditFilmEvidence(pkg)
    .ungraded.filter((row) => {
      const index = Number(/^article\.sections\[(\d+)\]/.exec(row.path)?.[1] ?? NaN);
      const section = sections[index];
      return section ? canRevealSpoiler(level, section.spoilerLevel) : false;
    }).length;
  const withReading = Math.min(Math.max(readingsRendered, 0), supported);
  return { level, supported, withReading, unaccompanied: supported - withReading };
}

/**
 * How many notes each possible answer would cost.
 *
 * The contract ENG asked MAX1/SUPER for (7258619791) is usually argued as a
 * yes/no: does the article carry a caveat beside the thesis or only an address
 * in the appendix? It is not a yes/no, it is a cut line, and the counts differ
 * by a factor of five. Ruling 7256944353 rejected «61 абзац с бейджами»
 * because a note on every paragraph teaches scanning by colour; it did not
 * reject a note where the record is thin.
 *
 * The buckets below are the defensible cut lines, not an opinion about which
 * one is right. `approximate` is the one with a ruling already behind it:
 * question 2 of the same ruling fixed an approximate anchor at a LOW ceiling,
 * because the moment was never confirmed frame by frame — and that is a fact
 * about the record a reader of the sentence cannot otherwise discover.
 */
export type ArticleReadingPressure = {
  level: SpoilerLevel;
  /** Regions citing evidence at this level. */
  citing: number;
  /** Of those, the ones whose records read LOW. */
  low: number;
  /** Regions resting on an anchor the register marks approximate. */
  approximate: number;
  /** Regions resting on exactly one record. */
  singleRecord: number;
  /** LOW and leaning on one record. */
  lowSingleRecord: number;
  /** Approximate and leaning on one record: the narrowest honest set. */
  approximateSingleRecord: number;
};

/**
 * The rows the article publishes at a level, as rows.
 *
 * Exported because counts cannot prove membership. ENG's review of `a0979720`
 * (7259293256) made the point precisely: `approximate <= low` holds whenever
 * the two sets are the same size, including when an approximate region reads
 * MEDIUM and some unrelated LOW row makes up the difference. A test that
 * wants «every approximate anchor reads LOW» has to walk the paths.
 */
export function articleEvidenceRows(pkg: FilmPackage, level: SpoilerLevel): UngradedSupportRow[] {
  const sections = pkg.article?.sections ?? [];
  return auditFilmEvidence(pkg).ungraded.filter((row) => {
    const index = Number(/^article\.sections\[(\d+)\]/.exec(row.path)?.[1] ?? NaN);
    const section = sections[index];
    return section ? canRevealSpoiler(level, section.spoilerLevel) : false;
  });
}

/**
 * Which regions cite the register — by name, not by number.
 *
 * The counts above were guarded for several rounds by five absolute ceilings,
 * and both times they fired it was on a merge where another branch had added
 * citations to paragraphs that previously had none. ENG settled the question
 * by comparing the two editions by `node.id` instead of by position
 * (7262709346): four regions added, none removed, and the dozens of apparent
 * changes a path-level diff reported were the same regions moved down the
 * tree.
 *
 * So the quantity worth defending was never the size of the surface. It is
 * the survival of each region in it: a paragraph that cited a record and
 * stopped is an editorial retreat somebody should have to confirm, while a
 * paragraph that starts citing one is the work going well. A count cannot
 * tell those apart — it moves in the same direction for a deletion as for a
 * rename, and in the opposite direction for an improvement.
 */
export function articleCitingRegionIds(pkg: FilmPackage): string[] {
  return articleEvidenceRows(pkg, "FULL")
    .map((row) => row.id)
    .filter((id): id is string => id !== null)
    .sort();
}

/** Citing regions the data leaves anonymous: invisible to any inventory. */
export function anonymousCitingRegions(pkg: FilmPackage): string[] {
  return articleEvidenceRows(pkg, "FULL")
    .filter((row) => row.id === null)
    .map((row) => row.path)
    .sort();
}

/** Every id anywhere under `pkg.article`, so a loss can be told from a move. */
export function articleRegionIds(pkg: FilmPackage): ReadonlySet<string> {
  const ids = new Set<string>();
  const seen = new Set<object>();
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const id = (node as { id?: unknown }).id;
    if (typeof id === "string") ids.add(id);
    for (const value of Object.values(node)) walk(value);
  };
  walk(pkg.article);
  return ids;
}

export type RegionInventoryDiff = {
  /** Recorded regions that no longer cite the register. */
  missing: string[];
  /** Of those, the ones whose region is gone from the article entirely. */
  deleted: string[];
  /** Of those, the ones still published — the citation alone was dropped. */
  stripped: string[];
  /** Citing regions the inventory does not record yet. */
  added: string[];
};

/**
 * The comparison, as a pure function over three sets.
 *
 * `deleted` and `stripped` are separated because the remedies differ and the
 * failure message is the only place a reader of a red build learns which one
 * happened: a deleted region means the prose went away and the inventory owes
 * an edit, a stripped one means the prose still makes the claim and has
 * quietly stopped showing its work.
 */
export function diffRegionInventory(
  recorded: readonly string[],
  citing: readonly string[],
  published: ReadonlySet<string>,
): RegionInventoryDiff {
  const citingSet = new Set(citing);
  const recordedSet = new Set(recorded);
  const missing = recorded.filter((id) => !citingSet.has(id)).sort();
  return {
    missing,
    deleted: missing.filter((id) => !published.has(id)),
    stripped: missing.filter((id) => published.has(id)),
    added: citing.filter((id) => !recordedSet.has(id)).sort(),
  };
}

/** The buckets, over rows supplied by the caller: pure, so a fixture can exercise it. */
export function articleReadingPressureOf(
  level: SpoilerLevel,
  rows: readonly UngradedSupportRow[],
): ArticleReadingPressure {
  const count = (predicate: (row: UngradedSupportRow) => boolean) => rows.filter(predicate).length;
  return {
    level,
    citing: rows.length,
    low: count((row) => row.derived === "LOW"),
    approximate: count((row) => row.approximate),
    singleRecord: count((row) => row.records === 1),
    lowSingleRecord: count((row) => row.derived === "LOW" && row.records === 1),
    approximateSingleRecord: count((row) => row.approximate && row.records === 1),
  };
}

export function articleReadingPressure(pkg: FilmPackage, level: SpoilerLevel): ArticleReadingPressure {
  return articleReadingPressureOf(level, articleEvidenceRows(pkg, level));
}

export type StatedConfidenceReach = {
  level: SpoilerLevel;
  /** Stated grades inside the modules this level reveals. */
  claims: number;
  /** Of those, the ones a view prints to the reader. */
  printed: number;
  /** Printed grades the ledger reads differently. */
  contradicted: number;
  /** Printed grades the ledger confirms. */
  agreeing: number;
  /** The longest stretch of identical stated grades in reading order. */
  longestRun: { length: number; stated: Confidence; from: string; to: string } | null;
};

/**
 * Whether the distance between stated and supported grades has left the page.
 *
 * Ruling 7256944353 kept the stored grades in place for one reason: the gap
 * must be *visible* — «разрыв, видимый только в приложении на 42 строках, для
 * читателя не существует». The report therefore refuses to treat 43
 * overstatements as a failure: they are published, not hidden.
 *
 * That reasoning has a hinge. If a surface stops printing stated grades
 * altogether — a defensible design, and the one `arena/e81caa50` argues for —
 * then nothing is published any more, and the same 43 rows become a silent
 * data defect. The gate has to move the moment the surface does, or the
 * decision to show the gap quietly becomes a decision to bury it.
 */
export function overstatementsAreHiddenFromReaders(
  pkg: FilmPackage,
  // Required, not defaulted. The default used to be a hand-written set, which
  // meant a caller who forgot the argument got a stale answer instead of a
  // compile error — the report passed the derived set, the test did not, and
  // the two could answer differently about the same tree.
  silentKinds: ReadonlySet<string>,
): boolean {
  return statedConfidenceReach(pkg, "FULL", silentKinds).printed === 0;
}

export function statedConfidenceReach(
  pkg: FilmPackage,
  level: SpoilerLevel,
  // Required for the same reason: see `overstatementsAreHiddenFromReaders`.
  silentKinds: ReadonlySet<string>,
): StatedConfidenceReach {
  const modules = projectFilmModules(pkg.modules ?? [], level);
  const claims = auditFilmEvidence({ ...pkg, modules }).claims;
  const printed = claims.filter((row) => !silentKinds.has(row.moduleKind));

  // A run is counted across sections on purpose: the reader scrolls, and
  // eleven identical grades split over three modules still read as a wall.
  let longestRun: StatedConfidenceReach["longestRun"] = null;
  let run = 0;
  let previous: Confidence | null = null;
  let from = "";
  for (const row of printed) {
    if (row.stored === previous) run += 1;
    else { run = 1; previous = row.stored; from = row.moduleKind; }
    if (run > (longestRun?.length ?? 0)) longestRun = { length: run, stated: row.stored, from, to: row.moduleKind };
  }

  return {
    level,
    claims: claims.length,
    printed: printed.length,
    contradicted: printed.filter((row) => row.verdict === "overstated" || row.verdict === "understated").length,
    agreeing: printed.filter((row) => row.verdict === "agrees").length,
    longestRun,
  };
}

/**
 * Is a mount reachable without opening something first?
 *
 * Ruling 7256944353 is explicit about where the gap may not live: «разрыв,
 * видимый только в приложении на 42 строках, для читателя не существует». A
 * closed `<details>` is that appendix with a nicer name, and this is not
 * hypothetical: on the head of PR #153 (`06c699a`) the unified film page puts
 * the whole dossier — 18 analysis modules, 27 stated grades — inside
 * `<details className="filmReadingAppendix">` with no `open`, so a reader who
 * never clicks the summary meets none of it.
 *
 * This lives beside the reach figures for the same reason round 24 derived
 * the silent views: a number that says «37 grades reach the reader» is false
 * on a tree where all 37 print behind a closed disclosure, and a report that
 * cannot see the disclosure states that falsehood confidently. The walk
 * survives indirection, because that is the shape the defect actually has —
 * the modules are built into a `const dossier` and the const is placed inside
 * the disclosure further down the file.
 *
 * Returns the identifier that filed the marker in a closed disclosure, or
 * `null` when the mount is reachable.
 */
export const closedDisclosureAround = (source: string, marker: string): string | null => {
  // A marker is a JSX opening tag as it is written in the source — `<Foo`.
  // Take the element name off the front rather than deleting a `<` from the
  // middle of a string: `marker.replace("<", "")` removes only the first one,
  // which is a different operation that happens to agree on this input.
  const markerName = marker.startsWith("<") ? marker.slice(1) : marker;
  const tag = /<(\/?)([A-Za-z][\w.-]*)((?:[^>"'{}]|"[^"]*"|'[^']*'|\{[^{}]*\})*?)(\/?)>/g;
  const closed: string[] = [];
  const stack: { name: string; closedDetails: boolean }[] = [];
  const holders = new Set<string>();

  // Identifiers whose JSX value contains the marker: `const dossier = (<>…</>)`.
  for (const match of source.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*\(/g)) {
    const from = match.index! + match[0].length;
    let depth = 1;
    let index = from;
    while (index < source.length && depth > 0) {
      if (source[index] === "(") depth += 1;
      else if (source[index] === ")") depth -= 1;
      index += 1;
    }
    if (source.slice(from, index).includes(marker)) holders.add(match[1]);
  }

  for (let m = tag.exec(source); m; m = tag.exec(source)) {
    const [, slash, name, attrs, selfClosing] = m;
    if (slash) { stack.pop(); continue; }
    const insideClosed = stack.some((level) => level.closedDetails);
    if (name === markerName && insideClosed) closed.push(marker);
    if (!selfClosing) {
      stack.push({ name, closedDetails: name === "details" && !/\bopen\b/.test(attrs) });
      continue;
    }
    if (insideClosed && [...holders].some((id) => attrs.includes(id))) closed.push(`{${[...holders]}}`);
  }

  // A `{dossier}` placement is an expression, not a tag: scan those too.
  for (const id of holders) {
    for (const match of source.matchAll(new RegExp(`\\{\\s*${id}\\s*\\}`, "g"))) {
      const before = source.slice(0, match.index!);
      const opens = [...before.matchAll(/<details\b([^>]*)>/g)];
      const closes = (before.match(/<\/details>/g) ?? []).length;
      if (opens.length > closes && !/\bopen\b/.test(opens[closes]?.[1] ?? "")) closed.push(id);
    }
  }
  return closed[0] ?? null;
};

/** Every `file: marker` pair whose mount is filed inside a closed disclosure. */
export function mountsBehindClosedDisclosure(
  sources: ReadonlyMap<string, string>,
  markers: readonly string[],
): string[] {
  const hidden: string[] = [];
  for (const [file, source] of sources) {
    for (const marker of markers) {
      if (!source.includes(marker)) continue;
      if (closedDisclosureAround(source, marker)) hidden.push(`${file}: ${marker}`);
    }
  }
  return hidden.sort();
}
