import type {
  ArticleBlock,
  ArticleCorrectionRow,
  ArticleMeasurementRef,
  ArticleMeasurementMetadata,
  ArticleSection,
  ClaimSupport,
  EvidenceRecord,
  FilmEditionLock,
  FilmSceneRecord,
  FilmArticle,
} from "@/lib/film-package";
import { canRevealSpoiler, isSpoilerLevel, type SpoilerLevel } from "./spoilers";

/**
 * Article integrity.
 *
 * The article is prose, and prose is where a film site usually starts lying.
 * These rules exist so the readable layer cannot drift away from the locked
 * edition:
 *
 *   1. an article may only exist for a LOCKED edition, and it must name that
 *      edition's source id and measured runtime;
 *   2. every timestamp in the article is a `timeline` item whose number is
 *      *identical* to the cited evidence record's number — prose may not carry
 *      a timecode at all;
 *   3. every measured number is a `measurement` / `measurement-table` reference
 *      into the committed dataset — prose may not carry a number the master
 *      measured;
 *   4. every correction cites either evidence, a measurement, or an explicit
 *      `absentFromMaster` declaration;
 *   5. spoiler levels are monotone across sections, so the reader's level hides
 *      a suffix of the article instead of punching holes in it;
 *   6. a published article needs a human signature the build cannot supply.
 */

const ABSENCE_BASES = new Set([
  "master-audit",
  "frame-sweep",
  "audio-audit",
  "running-time",
]);
const ABSENCE_MODALITIES = new Set(["picture", "sound"]);

const PROSE_MAX_LENGTH = 1200;
const PROSE_MIN_TOTAL = 2000;
const PROSE_MAX_TOTAL = 60000;
const SECTION_MIN = 3;
const SECTION_MAX = 14;
const BLOCK_MIN = 1;
const BLOCK_MAX = 30;

const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** "12:34" / "123:45" — a clock reading, which belongs to a timeline block. */
const CLOCK_READING = /(?<![\d:])\d{1,3}:\d{2}(?![\d:])/;

const proseKinds = new Set(["paragraph", "subhead", "pullquote", "aside"]);

function isBlank(value: string | undefined | null): boolean {
  return !value || value.trim().length === 0;
}

function isIsoCalendarDate(value: string | undefined): boolean {
  const normalized = value?.trim();
  if (!normalized || !ISO_CALENDAR_DATE.test(normalized)) return false;
  const [year, month, day] = normalized.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const found = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) found.add(value);
    seen.add(value);
  }
  return [...found];
}

function blockIds(section: ArticleSection): string[] {
  const ids: string[] = [];
  for (const block of section.blocks) {
    ids.push(block.id);
    if (block.kind === "timeline") ids.push(...block.items.map((item) => item.id));
    if (block.kind === "measurement-table") ids.push(...block.rows.map((row) => row.id));
    if (block.kind === "corrections") ids.push(...block.rows.map((row) => row.id));
    if (block.kind === "duel") ids.push(...block.sides.map((side) => side.id));
  }
  return ids;
}

function blockText(block: ArticleBlock): string {
  switch (block.kind) {
    case "illustration":
      return block.caption;
    case "paragraph":
    case "aside":
    case "subhead":
    case "pullquote":
    case "measurement":
      return block.text;
    case "timeline":
      return block.items.map((item) => item.label).join(" ");
    case "measurement-table":
      return block.caption;
    case "corrections":
      return block.caption;
    case "duel":
      return [block.question, ...block.sides.map((side) => side.reading), block.open].join(" ");
  }
}

export type ArticleIntegrityContext = {
  evidenceById: Map<string, EvidenceRecord>;
  sceneById: Map<string, FilmSceneRecord>;
  edition?: FilmEditionLock;
  /** A real film (not a fixture): claims need canonical evidence. */
  realFilm: boolean;
  published: boolean;
  /** `editorialRevision` of the package's sources-method module, when present. */
  editorialRevision?: string;
  /** Resolves a measurement reference against the committed dataset. */
  resolveMeasurement?: (ref: ArticleMeasurementRef) => ArticleMeasurementMetadata | undefined;
  /** Spoiler level of every module in the package, keyed by module id. */
  moduleLevels?: Map<string, SpoilerLevel>;
  /** Historical/idea sources are distinct from canonical film evidence. */
  contextSourceIds?: ReadonlySet<string>;
  /**
   * Digit strings the master measured (1019, 6177.792, 124.75 …). Prose may not
   * contain any of them: measured numbers are rendered from the dataset so they
   * cannot drift.
   */
  measuredValues?: readonly string[];
  /**
   * Resolves an illustration by asset id. Returns what the picture is and
   * where it came from, so the validator can refuse anything that is not an
   * original illustration.
   */
  resolveIllustration?: (assetId: string) =>
    | { alt: string; sourceKind: string; role: string }
    | undefined;
};

function checkSupport(
  support: ClaimSupport | undefined,
  path: string,
  level: SpoilerLevel,
  context: ArticleIntegrityContext,
  errors: string[],
  required: boolean,
) {
  if (!support) {
    if (required) errors.push(`${path}: real-film article claims require canonical evidence support.`);
    return;
  }
  if (support.evidenceIds.length === 0) {
    errors.push(`${path}: evidenceIds must not be empty.`);
    return;
  }
  const refs = [...support.evidenceIds, ...(support.counterevidenceIds ?? [])];
  for (const id of duplicates(refs)) errors.push(`${path}: duplicate evidence reference "${id}".`);
  for (const id of refs) {
    const evidence = context.evidenceById.get(id);
    if (!evidence) {
      errors.push(`${path}: unknown evidence id "${id}".`);
      continue;
    }
    if (context.realFilm && !canRevealSpoiler(level, evidence.spoilerLevel)) {
      errors.push(
        `${path}: support evidence "${id}" spoiler level "${evidence.spoilerLevel}" exceeds section level "${level}".`,
      );
    }
  }
}

/** Authored text and dataset labels have separate editorial ceilings. */
function checkContentLevel(value: unknown, path: string, sectionLevel: SpoilerLevel, errors: string[]) {
  if (!isSpoilerLevel(value) || value !== String(value).toUpperCase()) {
    errors.push(`${path}: valid content spoiler metadata is required.`);
  } else if (!canRevealSpoiler(sectionLevel, value)) {
    errors.push(`${path}: content spoiler level "${value}" exceeds section level "${sectionLevel}".`);
  }
}

function checkMeasurementRef(
  ref: ArticleMeasurementRef,
  path: string,
  sectionLevel: SpoilerLevel,
  context: ArticleIntegrityContext,
  errors: string[],
) {
  if (isBlank(ref.id)) {
    errors.push(`${path}: measurement id is required.`);
    return;
  }
  if (!context.resolveMeasurement) {
    errors.push(`${path}: article measurements require a measurement dataset to resolve against.`);
    return;
  }
  const metadata = context.resolveMeasurement(ref);
  if (!metadata) {
    errors.push(`${path}: unknown ${ref.table} measurement "${ref.id}".`);
    return;
  }
  checkContentLevel(metadata.spoilerLevel, `${path}/display`, sectionLevel, errors);
  const range = metadata.context;
  if (!range || (ref.table === "totals" ? range.kind !== "aggregate" : range.kind !== "span")) {
    errors.push(`${path}: measurement needs valid aggregate or span context metadata.`);
    return;
  }
  if (range.kind === "span") {
    if (!Number.isFinite(range.from) || !Number.isFinite(range.to) || range.from < 0 || range.to <= range.from) {
      errors.push(`${path}: measurement span must have finite, increasing nonnegative bounds.`);
      return;
    }
    // Check all intersected scenes, including intermediate ones: endpoints alone
    // are insufficient when a window crosses more than two scene boundaries.
    const scenes = [...context.sceneById.values()].filter((scene) =>
      scene.endTimestampSeconds !== undefined && scene.startTimestampSeconds < range.to && scene.endTimestampSeconds > range.from,
    ).sort((a, b) => a.startTimestampSeconds - b.startTimestampSeconds);
    let coveredUntil = range.from;
    for (const scene of scenes) {
      if (scene.startTimestampSeconds > coveredUntil + 1e-6) break;
      coveredUntil = Math.max(coveredUntil, scene.endTimestampSeconds ?? coveredUntil);
      if (!canRevealSpoiler(sectionLevel, scene.spoilerLevel)) {
        errors.push(`${path}: context scene "${scene.id}" spoiler level "${scene.spoilerLevel}" exceeds section level "${sectionLevel}".`);
      }
    }
    if (coveredUntil + 1e-6 < range.to) errors.push(`${path}: measurement span is not fully covered by scene context.`);
  }
}

function checkProse(
  text: string,
  path: string,
  context: ArticleIntegrityContext,
  errors: string[],
  scriptureRefs: string[] = [],
) {
  if (isBlank(text)) {
    errors.push(`${path}: text is required.`);
    return;
  }
  if (text.length > PROSE_MAX_LENGTH) {
    errors.push(`${path}: prose exceeds ${PROSE_MAX_LENGTH} characters; split it into paragraphs.`);
  }
  let withoutScripture = text;
  for (const ref of scriptureRefs) {
    if (!text.includes(ref)) {
      errors.push(`${path}: declared Scripture reference "${ref}" does not appear in the text.`);
      continue;
    }
    withoutScripture = withoutScripture.split(ref).join(" ");
  }
  const clock = withoutScripture.match(CLOCK_READING);
  if (clock) {
    errors.push(
      `${path}: prose contains the clock reading "${clock[0]}"; timecodes belong to a timeline block that cites evidence.`,
    );
  }
  for (const value of context.measuredValues ?? []) {
    // The value comes from the measured dataset, so it is escaped as a whole
    // rather than dot-by-dot: a future value with a parenthesis or a plus sign
    // must not turn into a regex operator.
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(?<![\\d.,])${escaped}(?![\\d])`);
    if (pattern.test(text)) {
      errors.push(
        `${path}: prose contains the measured value "${value}"; measured numbers are rendered from the dataset, not typed into prose.`,
      );
    }
  }
}

export function checkCorrectionRow(
  row: ArticleCorrectionRow,
  path: string,
  sectionLevel: SpoilerLevel,
  context: ArticleIntegrityContext,
  errors: string[],
) {
  if (isBlank(row.commonClaim)) errors.push(`${path}: commonClaim is required.`);
  if (isBlank(row.onScreen)) errors.push(`${path}: onScreen is required.`);
  checkContentLevel(row.contentSpoilerLevel, `${path}/content`, sectionLevel, errors);
  const refs = [...(row.evidenceId ? [row.evidenceId] : []), ...(row.evidenceIds ?? [])];
  if (row.evidenceIds && row.evidenceIds.length === 0) errors.push(`${path}: evidenceIds must not be empty.`);
  // A declaration that a beat is absent is an assertion, not a citation for
  // itself. The old code counted `absentFromMaster` as one of the "cited"
  // grounds, so a row could assert "this is not in the master" and be accepted
  // on the strength of that same assertion. What backs the assertion has to be
  // recorded somewhere: the ledger entry that established the master has no
  // such beat, or a measurement that combed the range.
  const cited = [refs.length ? "evidence" : null, row.measurement ? "measurement" : null].filter(Boolean);

  // The type narrows these at compile time; this validator also runs on data
  // that did not come through the type checker — a JSON import, a fixture, a
  // producer written against an older package. SEXTANT's synthetic boundary
  // screen showed `absenceBasis: "unicorn"` and `absenceOf: "silence"` passing
  // every runtime check, so membership is verified here rather than assumed.
  if (row.absenceBasis !== undefined && !ABSENCE_BASES.has(row.absenceBasis)) {
    errors.push(
      `${path}: absenceBasis ${JSON.stringify(row.absenceBasis)} is not a known basis (${[...ABSENCE_BASES].join(", ")}).`,
    );
  }
  if (row.absenceOf !== undefined && !ABSENCE_MODALITIES.has(row.absenceOf)) {
    errors.push(
      `${path}: absenceOf ${JSON.stringify(row.absenceOf)} is not a known modality ("picture", "sound").`,
    );
  }

  if (row.absentFromMaster) {
    if (cited.length > 0) {
      errors.push(`${path}: a correction for an absent beat cannot also cite evidence or a measurement.`);
    } else if (!row.absenceBasis) {
      errors.push(
        `${path}: a correction for an absent beat must record how its absence was established (absenceBasis).`,
      );
    } else {
      // A picture sweep is not evidence about sound. `frame-sweep` watches the
      // image and never hears the track, so it cannot establish that a line,
      // a cue or a noise is missing — an off-screen voice leaves every frame
      // untouched. This was accepted as proof of a silent beat before the
      // modality was named, which is the same defect as citing an assertion
      // to support itself, one level down.
      if (!row.absenceOf) {
        errors.push(
          `${path}: an absent beat must say what is missing (absenceOf: "picture" | "sound").`,
        );
      }
      if (row.absenceOf === "sound" && row.absenceBasis === "frame-sweep") {
        errors.push(
          `${path}: a frame sweep cannot establish that sound is absent — it never examines the track.`,
        );
      }
      if (row.absenceOf === "picture" && row.absenceBasis === "audio-audit") {
        errors.push(
          `${path}: an audio audit cannot establish that a picture is absent.`,
        );
      }

      // `running-time` is the one basis the tree can resolve on its own: the
      // locked edition carries a measured runtime, so "this beat does not fit
      // the duration" is checkable against a committed number instead of being
      // taken on the row's word. A claim that an interval lies beyond the
      // measured runtime must actually lie beyond it.
      if (row.absenceBasis === "running-time") {
        const measured = context.edition?.state === "MASTER_IDENTIFIED"
          ? context.edition.measuredRuntimeSeconds
          : undefined;
        if (measured === undefined) {
          errors.push(
            `${path}: running-time absence needs a locked edition with a measured runtime; this package has none.`,
          );
        } else if (row.absenceSource?.kind === "measurement") {
          const metadata = context.resolveMeasurement?.(row.absenceSource.measurement);
          if (!metadata) {
            errors.push(`${path}: absenceSource names a measurement that did not resolve.`);
          } else if (metadata.context.kind === "span" && metadata.context.from < measured) {
            errors.push(
              `${path}: a beat inside the measured runtime (${metadata.context.from}s < ${measured}s) cannot be absent for running-time reasons.`,
            );
          }
        }
      }

      // The other two bases name the records that would back them. When a source
      // is present it has to resolve; when the basis is resolvable and no source
      // is given, the row is a declaration and the reader is told so elsewhere.
      if (row.absenceSource?.kind === "measurement" && row.absenceBasis !== "running-time") {
        if (!context.resolveMeasurement?.(row.absenceSource.measurement)) {
          errors.push(`${path}: absenceSource names a measurement that did not resolve.`);
        }
      }
      if (row.absenceSource?.kind === "master-audit-record" && isBlank(row.absenceSource.recordId)) {
        errors.push(`${path}: a master-audit-record absenceSource needs a record id.`);
      }
    }
  } else if (cited.length === 0) {
    errors.push(`${path}: a correction must cite evidence or a measurement.`);
    return;
  }
  for (const id of duplicates(refs)) errors.push(`${path}: duplicate evidence reference "${id}".`);
  for (const id of refs) {
    const evidence = context.evidenceById.get(id);
    if (!evidence) errors.push(`${path}: unknown evidence id "${id}".`);
    else if (!canRevealSpoiler(sectionLevel, evidence.spoilerLevel)) {
      errors.push(`${path}: evidence "${id}" spoiler level "${evidence.spoilerLevel}" exceeds section level "${sectionLevel}".`);
    }
  }
  if (row.measurement) checkMeasurementRef(row.measurement, `${path}/measurement`, sectionLevel, context, errors);
}

function checkBlock(
  block: ArticleBlock,
  sectionLevel: SpoilerLevel,
  path: string,
  context: ArticleIntegrityContext,
  errors: string[],
) {
  if (block.kind === "paragraph" && block.contextSourceIds?.length) {
    if (!context.contextSourceIds) errors.push(`${path}: context source registry is required.`);
    for (const id of duplicates(block.contextSourceIds)) errors.push(`${path}: duplicate context source id "${id}".`);
    for (const id of block.contextSourceIds) {
      if (!id.trim()) errors.push(`${path}: context source id must not be blank.`);
      else if (context.contextSourceIds && !context.contextSourceIds.has(id)) errors.push(`${path}: unknown context source id "${id}".`);
    }
  }

  if (proseKinds.has(block.kind)) {
    checkProse(
      blockText(block),
      path,
      context,
      errors,
      block.kind === "paragraph" || block.kind === "aside" ? block.scriptureRefs : undefined,
    );
    // An aside may never cite film evidence: it is a note about conviction,
    // not a claim about what is on screen. Unsupported prose is free to stand,
    // but an aside that starts citing the master is a category error.
    if (block.kind === "aside" && "support" in block) {
      errors.push(`${path}: an aside may not carry evidence; it is not a reading of the film.`);
    }
    checkSupport(
      "support" in block ? block.support : undefined,
      path,
      sectionLevel,
      context,
      errors,
      false,
    );
    return;
  }

  switch (block.kind) {
    case "illustration": {
      if (!context.resolveIllustration) {
        errors.push(`${path}: an illustration requires the illustration registry.`);
        break;
      }
      const asset = context.resolveIllustration(block.assetId);
      if (!asset) {
        errors.push(`${path}: unknown illustration "${block.assetId}".`);
        break;
      }
      if (asset.role !== "illustration") {
        errors.push(
          `${path}: "${block.assetId}" has role "${asset.role}"; only an illustration may sit in the article.`,
        );
      }
      if (asset.sourceKind !== "generated") {
        errors.push(
          `${path}: "${block.assetId}" is not an original illustration; stills require the scene-quotation path.`,
        );
      }
      if (isBlank(asset.alt)) errors.push(`${path}: "${block.assetId}" has no alternative text.`);
      if (isBlank(block.caption)) errors.push(`${path}: an illustration needs a caption.`);
      else if (!/не кадр/.test(block.caption)) {
        errors.push(`${path}: the caption must say the picture is not a frame of the film.`);
      }
      break;
    }
    case "timeline": {
      if (block.items.length === 0) errors.push(`${path}: a timeline needs at least one item.`);
      for (const item of block.items) {
        const itemPath = `${path}/${item.id}`;
        if (isBlank(item.label)) errors.push(`${itemPath}: label is required.`);
        const evidence = context.evidenceById.get(item.evidenceId);
        if (!evidence) {
          errors.push(`${itemPath}: unknown evidence id "${item.evidenceId}".`);
          continue;
        }
        if (evidence.timestampSeconds !== item.timestampSeconds) {
          errors.push(
            `${itemPath}: timestamp ${item.timestampSeconds}s does not match evidence "${item.evidenceId}" at ${String(evidence.timestampSeconds)}s.`,
          );
        }
        const scene = evidence.sceneId ? context.sceneById.get(evidence.sceneId) : undefined;
        if (!scene) {
          errors.push(`${itemPath}: evidence "${item.evidenceId}" has no verified scene.`);
        } else if (scene.verificationState !== "VERIFIED") {
          errors.push(`${itemPath}: evidence "${item.evidenceId}" belongs to unverified scene "${scene.id}".`);
        }
        if (item.still) {
          const frame = item.still;
          if (context.edition?.state !== "LOCKED" || frame.sourceId !== context.edition.sourceId ||
              String(frame.masterDigest).toLowerCase() !== context.edition.masterDigest?.toLowerCase()) {
            errors.push(`${itemPath}: still must reference the locked edition metadata.`);
          }
          if (!/^\/film-stills\/[a-z0-9-]+\.jpg$/.test(frame.src) || !/^[a-f0-9]{64}$/.test(frame.imageSha256) ||
              frame.avifSrc !== frame.src.replace(/\.jpg$/, ".avif") || !/^[a-f0-9]{64}$/.test(frame.avifSha256)) {
            errors.push(`${itemPath}: still needs a local JPEG and SHA-256.`);
          }
          if (!Number.isFinite(frame.sampleTimeSeconds) || !scene || scene.endTimestampSeconds === undefined ||
              frame.sampleTimeSeconds - 15 < scene.startTimestampSeconds || frame.sampleTimeSeconds + 15 > scene.endTimestampSeconds ||
              Math.abs(frame.sampleTimeSeconds - item.timestampSeconds) > 15) {
            errors.push(`${itemPath}: still must show the cited scene near its anchor; disclose its approximate time.`);
          }
          if (!Number.isInteger(frame.width) || !Number.isInteger(frame.height) || frame.width < 1 ||
              frame.height < 1 || frame.width > 1280 || frame.height > 720 ||
              isBlank(frame.alt) || isBlank(frame.caption) || isBlank(frame.credit) || frame.use !== "critical-review") {
            errors.push(`${itemPath}: still needs bounded dimensions, alt, caption, credit and critical-review use.`);
          }
          if (frame.samplingKind === "grid") {
            if (frame.samplingIntervalSeconds !== 30 || frame.sampleTimeSeconds % 30 !== 0 || frame.clip !== undefined) {
              errors.push(`${itemPath}: grid still needs declared 30s sampling and a nominal grid time.`);
            }
          } else if (frame.samplingKind === "clip") {
            const clip = frame.clip;
            if (!clip || frame.samplingIntervalSeconds !== undefined ||
                !/^[a-z0-9-]+\.mp4$/.test(clip.file) || !/^[a-f0-9]{64}$/.test(clip.sha256) ||
                !Number.isFinite(clip.sourceStartSeconds) || clip.sourceStartSeconds < 0 ||
                !Number.isFinite(clip.sourceEndSeconds) || clip.sourceEndSeconds <= clip.sourceStartSeconds ||
                !Number.isFinite(clip.offsetSeconds) || clip.offsetSeconds < 0 ||
                clip.sourceStartSeconds + clip.offsetSeconds >= clip.sourceEndSeconds ||
                Math.abs(frame.sampleTimeSeconds - (clip.sourceStartSeconds + clip.offsetSeconds)) > 0.001) {
              errors.push(`${itemPath}: clip still needs a file, SHA-256, valid manifest range and matching approximate offset.`);
            }
          } else if (frame.samplingKind === "direct") {
            // Direct original-master FFmpeg input seek, not a historical 30s grid
            // or derivative clip. The nominal seek offset is not certified PTS.
            if (!Number.isInteger(frame.sampleTimeSeconds) || frame.sampleTimeSeconds < 0 ||
                frame.samplingIntervalSeconds !== undefined || frame.clip !== undefined) {
              errors.push(`${itemPath}: direct-master still needs a nonnegative seek second with no grid/clip metadata.`);
            }
          } else {
            errors.push(`${itemPath}: still needs a declared sampling kind.`);
          }
        }
        if (context.realFilm && !canRevealSpoiler(sectionLevel, evidence.spoilerLevel)) {
          errors.push(
            `${itemPath}: evidence "${item.evidenceId}" spoiler level "${evidence.spoilerLevel}" exceeds section level "${sectionLevel}".`,
          );
        }
      }
      if (duplicates(block.items.map((item) => item.evidenceId)).length > 0) {
        errors.push(`${path}: duplicate timeline evidence reference.`);
      }
      return;
    }
    case "measurement": {
      checkContentLevel(block.contentSpoilerLevel, `${path}/content`, sectionLevel, errors);
      checkMeasurementRef(block.measurement, `${path}/measurement`, sectionLevel, context, errors);
      checkProse(block.text, `${path}/text`, context, errors);
      checkSupport(block.support, path, sectionLevel, context, errors, false);
      return;
    }
    case "measurement-table": {
      checkContentLevel(block.contentSpoilerLevel, `${path}/content`, sectionLevel, errors);
      if (isBlank(block.caption)) errors.push(`${path}: caption is required.`);
      if (block.rows.length === 0) errors.push(`${path}: a measurement table needs at least one row.`);
      for (const row of block.rows) {
        const rowPath = `${path}/${row.id}`;
        if (isBlank(row.label)) errors.push(`${rowPath}: label is required.`);
        checkContentLevel(row.contentSpoilerLevel, `${rowPath}/content`, sectionLevel, errors);
        checkMeasurementRef(row.measurement, `${rowPath}/measurement`, sectionLevel, context, errors);
      }
      return;
    }
    case "duel": {
      if (isBlank(block.label)) errors.push(`${path}: a duel needs a label.`);
      if (block.sides.length < 2) errors.push(`${path}: a duel needs at least two sides.`);
      if (isBlank(block.open)) {
        errors.push(`${path}: a duel must state what the film leaves open; a comparison without it is a verdict.`);
      }
      for (const id of duplicates(block.sides.map((side) => side.id))) {
        errors.push(`${path}: duplicate duel side id "${id}".`);
      }
      for (const side of block.sides) {
        const sidePath = `${path}/${side.id}`;
        if (isBlank(side.label)) errors.push(`${sidePath}: label is required.`);
        if (isBlank(side.reading)) errors.push(`${sidePath}: reading is required.`);
        checkProse(side.reading, sidePath, context, errors);
        checkSupport({ evidenceIds: side.evidenceIds }, sidePath, sectionLevel, context, errors, true);
      }
      checkProse(block.question, `${path}/question`, context, errors);
      checkProse(block.open, `${path}/open`, context, errors);
      return;
    }
    case "corrections": {
      checkContentLevel(block.contentSpoilerLevel, `${path}/content`, sectionLevel, errors);
      if (isBlank(block.caption)) errors.push(`${path}: caption is required.`);
      if (block.rows.length === 0) errors.push(`${path}: a corrections block needs at least one row.`);
      for (const row of block.rows) {
        checkCorrectionRow(row, `${path}/${row.id}`, sectionLevel, context, errors);
      }
      return;
    }
  }
}

export function validateFilmArticle(
  article: FilmArticle | undefined,
  context: ArticleIntegrityContext,
): string[] {
  if (!article) return [];
  const errors: string[] = [];
  const path = "article";

  if (isBlank(article.id)) errors.push(`${path}: id is required.`);
  if (isBlank(article.kicker)) errors.push(`${path}: kicker is required.`);
  if (isBlank(article.title)) errors.push(`${path}: title is required.`);
  if (isBlank(article.standfirst)) errors.push(`${path}: standfirst is required.`);

  // Metadata budgets are part of the document, not a presentation detail: a
  // title nobody finishes reading is a title that failed.
  if (article.seoTitle !== undefined) {
    if (isBlank(article.seoTitle)) errors.push(`${path}: seoTitle, when present, must not be blank.`);
    else if (article.seoTitle.length > 49) {
      errors.push(`${path}: seoTitle exceeds 49 characters (${article.seoTitle.length}).`);
    }
  }
  if (article.seoDescription !== undefined) {
    if (isBlank(article.seoDescription)) {
      errors.push(`${path}: seoDescription, when present, must not be blank.`);
    } else if (article.seoDescription.length > 160) {
      errors.push(
        `${path}: seoDescription exceeds 160 characters (${article.seoDescription.length}).`,
      );
    }
  }

  // 1. Edition binding. An article is a reading of one measured file.
  const edition = context.edition;
  if (!edition) {
    errors.push(`${path}: an article requires a declared edition.`);
  } else if (edition.state !== "LOCKED") {
    errors.push(`${path}: an article requires a LOCKED edition; found "${edition.state}".`);
  } else {
    if (article.edition.sourceId !== edition.sourceId) {
      errors.push(
        `${path}/edition: source id "${article.edition.sourceId}" does not match the locked source "${edition.sourceId}".`,
      );
    }
    if (article.edition.measuredRuntimeSeconds !== edition.measuredRuntimeSeconds) {
      errors.push(
        `${path}/edition: measured runtime ${article.edition.measuredRuntimeSeconds}s does not match the locked master's ${edition.measuredRuntimeSeconds}s.`,
      );
    }
  }

  // 2. Byline.
  if (isBlank(article.byline.author)) errors.push(`${path}/byline: author is required.`);
  if (isBlank(article.byline.editorialRevision)) {
    errors.push(`${path}/byline: editorialRevision is required.`);
  } else if (context.editorialRevision && article.byline.editorialRevision !== context.editorialRevision) {
    errors.push(
      `${path}/byline: editorialRevision "${article.byline.editorialRevision}" does not match the sources-method revision "${context.editorialRevision}".`,
    );
  }
  if (!isIsoCalendarDate(article.byline.draftedAt)) {
    errors.push(`${path}/byline: draftedAt must be a valid YYYY-MM-DD date.`);
  }
  if (article.byline.reviewedAt !== undefined) {
    if (!isIsoCalendarDate(article.byline.reviewedAt)) {
      errors.push(`${path}/byline: reviewedAt must be a valid YYYY-MM-DD date.`);
    } else if (
      isIsoCalendarDate(article.byline.draftedAt) &&
      article.byline.reviewedAt < article.byline.draftedAt
    ) {
      errors.push(`${path}/byline: reviewedAt cannot precede draftedAt.`);
    }
  }
  // A signature is a claim about an editorial act, so it has to say on whose
  // authority it was issued. A date with no basis is an unsigned text wearing a
  // date; a basis with no date is a promise.
  if (article.byline.reviewedAt !== undefined && article.byline.signatureBasis === undefined) {
    errors.push(`${path}/byline: reviewedAt requires signatureBasis ("HUMAN" or "DELEGATED").`);
  }
  if (article.byline.signatureBasis !== undefined && article.byline.reviewedAt === undefined) {
    errors.push(`${path}/byline: signatureBasis is meaningless without reviewedAt.`);
  }
  if (context.published && article.byline.reviewedAt === undefined) {
    errors.push(
      `${path}/byline: a published article requires an editorial signature (reviewedAt).`,
    );
  }

  // 3. Sections.
  if (article.sections.length < SECTION_MIN) {
    errors.push(`${path}: an article needs at least ${SECTION_MIN} sections.`);
  }
  if (article.sections.length > SECTION_MAX) {
    errors.push(`${path}: an article may not exceed ${SECTION_MAX} sections.`);
  }
  const numbers = article.sections.map((section) => section.number);
  for (const duplicate of duplicates(numbers.map(String))) {
    errors.push(`${path}: duplicate section number ${duplicate}.`);
  }
  article.sections.forEach((section, index) => {
    if (section.number !== index + 1) {
      errors.push(`${path}/${section.id}: section numbers must run 1..n in reading order; found ${section.number} at position ${index + 1}.`);
    }
    if (index > 0 && article.sections[index - 1].spoilerLevel !== section.spoilerLevel) {
      const previous = article.sections[index - 1].spoilerLevel;
      if (!canRevealSpoiler(section.spoilerLevel, previous)) {
        errors.push(
          `${path}/${section.id}: spoiler level "${section.spoilerLevel}" may not drop below the previous section's "${previous}"; gating hides a suffix.`,
        );
      }
    }
  });

  const allIds = [...article.sections.map((section) => section.id), ...article.sections.flatMap(blockIds)];
  for (const duplicate of duplicates(allIds)) {
    errors.push(`${path}: duplicate article id "${duplicate}".`);
  }

  let proseLength = 0;
  for (const section of article.sections) {
    const sectionPath = `${path}/${section.id}`;
    if (isBlank(section.eyebrow)) errors.push(`${sectionPath}: eyebrow is required.`);
    if (isBlank(section.heading)) errors.push(`${sectionPath}: heading is required.`);
    if (section.blocks.length < BLOCK_MIN) errors.push(`${sectionPath}: a section needs at least one block.`);
    if (section.blocks.length > BLOCK_MAX) errors.push(`${sectionPath}: too many blocks (${section.blocks.length}).`);

    checkSupport(section.support, `${sectionPath}/support`, section.spoilerLevel, context, errors, false);

    // A section may point at the modules it reads alongside — but only at ones
    // the reader can open without being sent to a higher spoiler level.
    if (section.moduleIds !== undefined) {
      if (section.moduleIds.length === 0) {
        errors.push(`${sectionPath}: moduleIds must name at least one module when present.`);
      }
      const linked = new Set<string>();
      for (const moduleId of section.moduleIds) {
        if (isBlank(moduleId)) {
          errors.push(`${sectionPath}: moduleIds must not contain a blank id.`);
          continue;
        }
        if (linked.has(moduleId)) {
          errors.push(`${sectionPath}: module "${moduleId}" is linked twice.`);
          continue;
        }
        linked.add(moduleId);
        if (!context.moduleLevels) {
          errors.push(`${sectionPath}: module links require the package's module levels to resolve against.`);
          continue;
        }
        const moduleLevel = context.moduleLevels.get(moduleId);
        if (moduleLevel === undefined) {
          errors.push(`${sectionPath}: unknown module id "${moduleId}".`);
        } else if (!canRevealSpoiler(section.spoilerLevel, moduleLevel)) {
          errors.push(
            `${sectionPath}: module "${moduleId}" needs spoiler level "${moduleLevel}", above the section's "${section.spoilerLevel}".`,
          );
        }
      }
    }

    let supported = Boolean(section.support);
    for (const block of section.blocks) {
      if ("support" in block && block.support) supported = true;
      // A timeline cites the material it summarises. A corrections block does
      // not: "the beat is absent" with no recorded basis is the weakest claim in
      // the article, and it used to make its whole section count as supported.
      // A correction backed by evidence or a measurement still can.
      if (block.kind === "timeline") supported = true;
      if (block.kind === "corrections" && block.rows.some((row) => row.absenceBasis || row.evidenceId || row.evidenceIds?.length || row.measurement)) {
        supported = true;
      }
      checkBlock(block, section.spoilerLevel, `${sectionPath}/${block.id}`, context, errors);
      if (proseKinds.has(block.kind)) proseLength += blockText(block).length;
    }

    if (context.realFilm && !supported) {
      errors.push(
        `${sectionPath}: a real-film section needs at least one evidence-supported claim, timeline or correction.`,
      );
    }
  }

  if (article.closing) {
    checkProse(article.closing.text, `${path}/closing/text`, context, errors);
    if (isBlank(article.closing.heading)) errors.push(`${path}/closing: heading is required.`);
    checkSupport(
      article.closing.support,
      `${path}/closing`,
      article.sections.at(-1)?.spoilerLevel ?? "NONE",
      context,
      errors,
      false,
    );
    proseLength += article.closing.text.length;
  }

  if (context.published && proseLength < PROSE_MIN_TOTAL) {
    errors.push(`${path}: a published article needs at least ${PROSE_MIN_TOTAL} characters of prose; found ${proseLength}.`);
  }
  if (proseLength > PROSE_MAX_TOTAL) {
    errors.push(`${path}: prose exceeds ${PROSE_MAX_TOTAL} characters.`);
  }

  return errors;
}
