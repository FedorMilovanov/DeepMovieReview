import type {
  ArticleMeasurementMetadata,
  ArticleMeasurementRef,
  CharactersModule,
  ClaimSupport,
  EvidenceRecord,
  FilmArticle,
  FilmComparison,
  FilmEditionLock,
  FilmModule,
  FilmModuleKind,
  FilmSceneRecord,
} from "@/lib/film-package";
import type {
  FilmInvestigation,
  InvestigationAct,
  InvestigationArticleDuelRef,
  InvestigationEpistemicKind,
  InvestigationMeasurementLink,
  InvestigationSynthesisReflection,
  InvestigationVisualRef,
} from "@/lib/film-investigation";
import type {
  ProductionClaimStatus,
  ProductionDossier,
  ProductionSourceTier,
} from "@/lib/production-dossier";
import { canRevealSpoiler, isSpoilerLevel, type SpoilerLevel } from "@/lib/spoilers";

const ROUTE_SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLOCK_READING = /\b\d{1,2}:\d{2}(?::\d{2})?\b/;
const REQUIRED_CLASSIFICATION_KINDS: readonly InvestigationEpistemicKind[] = [
  "OBSERVATION",
  "REPORT",
  "HYPOTHESIS",
];

export type ProductionClaimValidationMeta = {
  status: ProductionClaimStatus;
  sourceTiers: ReadonlyArray<ProductionSourceTier>;
};

export function productionClaimValidationMap(
  dossier: ProductionDossier | undefined,
): ReadonlyMap<string, ProductionClaimValidationMeta> | undefined {
  if (!dossier) return undefined;
  const tierBySourceId = new Map(dossier.sources.map((source) => [source.id, source.tier]));
  return new Map(
    dossier.claims.map((claim) => [
      claim.id,
      {
        status: claim.status,
        sourceTiers: claim.sourceIds.flatMap((sourceId) => {
          const tier = tierBySourceId.get(sourceId);
          return tier ? [tier] : [];
        }),
      },
    ]),
  );
}

export type InvestigationIntegrityContext = {
  evidenceById: ReadonlyMap<string, EvidenceRecord>;
  sceneById: ReadonlyMap<string, FilmSceneRecord>;
  moduleLevels: ReadonlyMap<string, SpoilerLevel>;
  /** Full module lookup enabling Wave 2 mechanic cross-checks (craft, relationships, decision, etc.). */
  modulesById?: ReadonlyMap<string, FilmModule>;
  article?: FilmArticle;
  comparison?: FilmComparison;
  edition?: FilmEditionLock;
  realFilm: boolean;
  published: boolean;
  research: boolean;
  resolveMeasurement?: (ref: ArticleMeasurementRef) => ArticleMeasurementMetadata | undefined;
  measuredValues?: readonly string[];
  resolveIllustration?: (assetId: string) =>
    | { alt: string; sourceKind: string; role: string }
    | undefined;
  productionClaimsById?: ReadonlyMap<string, ProductionClaimValidationMeta>;
};

function isBlank(value: string | undefined): boolean {
  return !value || value.trim().length === 0;
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) dupes.add(value);
    seen.add(value);
  }
  return [...dupes];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function checkProseDiscipline(
  text: string,
  path: string,
  context: InvestigationIntegrityContext,
  errors: string[],
  allowedScriptureRefs?: readonly string[],
) {
  if (isBlank(text)) {
    errors.push(`${path}: text is required.`);
    return;
  }
  let stripped = text;
  for (const ref of allowedScriptureRefs ?? []) {
    stripped = stripped.split(ref).join("");
  }
  const clock = stripped.match(CLOCK_READING);
  if (clock) {
    errors.push(
      `${path}: prose contains clock reading "${clock[0]}"; timestamps belong to linked evidence records, not hand-typed prose.`,
    );
  }
  for (const value of context.measuredValues ?? []) {
    const pattern = new RegExp(`(?<![\\d.,])${escapeRegExp(value)}(?![\\d.,])`);
    if (pattern.test(stripped)) {
      errors.push(
        `${path}: prose embeds measured value "${value}"; cite a measurementRef instead of retyping master figures.`,
      );
    }
  }
}

function checkEvidenceIds(
  ids: readonly string[],
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
  required: boolean,
) {
  if (required && ids.length === 0) {
    errors.push(`${path}: at least one evidence reference is required.`);
    return;
  }
  for (const duplicate of duplicates(ids)) {
    errors.push(`${path}: duplicate evidence reference "${duplicate}".`);
  }
  for (const id of ids) {
    const record = context.evidenceById.get(id);
    if (!record) {
      errors.push(`${path}: unknown evidence id "${id}".`);
      continue;
    }
    if (context.realFilm && !canRevealSpoiler(actLevel, record.spoilerLevel)) {
      errors.push(
        `${path}: evidence "${id}" spoiler level "${record.spoilerLevel}" exceeds act level "${actLevel}".`,
      );
    }
  }
}

function checkSupport(
  support: ClaimSupport | undefined,
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
  required: boolean,
) {
  if (!support) {
    if (required) errors.push(`${path}: canonical evidence support is required.`);
    return;
  }
  checkEvidenceIds(support.evidenceIds, `${path}/evidence`, actLevel, context, errors, true);
  if (support.counterevidenceIds?.length) {
    checkEvidenceIds(
      support.counterevidenceIds,
      `${path}/counterevidence`,
      actLevel,
      context,
      errors,
      false,
    );
  }
  const overlap = support.evidenceIds.filter((id) => support.counterevidenceIds?.includes(id));
  for (const id of overlap) {
    errors.push(`${path}: evidence "${id}" cannot appear in both evidenceIds and counterevidenceIds.`);
  }
}

function checkSynthesisReflection(
  reflection: InvestigationSynthesisReflection,
  path: string,
  context: InvestigationIntegrityContext,
  errors: string[],
) {
  checkProseDiscipline(reflection.heading, `${path}/heading`, context, errors);
  checkProseDiscipline(reflection.coreQuestion, `${path}/coreQuestion`, context, errors);
  if (reflection.epistemicTakeaways.length < 2) {
    errors.push(`${path}: at least two epistemicTakeaways are required.`);
  }
  for (const [takeawayIndex, takeaway] of reflection.epistemicTakeaways.entries()) {
    checkProseDiscipline(takeaway, `${path}/takeaway-${takeawayIndex + 1}`, context, errors);
  }
  checkProseDiscipline(reflection.openTension, `${path}/openTension`, context, errors);
}

function requireModuleOfKind<K extends FilmModuleKind>(
  moduleId: string,
  expectedKind: K,
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
): Extract<FilmModule, { kind: K }> | undefined {
  const level = context.moduleLevels.get(moduleId);
  if (!level) {
    errors.push(`${path}: unknown module id "${moduleId}".`);
    return undefined;
  }
  if (!canRevealSpoiler(actLevel, level)) {
    errors.push(`${path}: module "${moduleId}" (${level}) exceeds act level "${actLevel}".`);
  }
  const filmModule = context.modulesById?.get(moduleId);
  if (!filmModule) {
    errors.push(`${path}: module validation for "${moduleId}" requires modulesById in integrity context.`);
    return undefined;
  }
  if (filmModule.kind !== expectedKind) {
    errors.push(`${path}: module "${moduleId}" must be kind "${expectedKind}"; found "${filmModule.kind}".`);
    return undefined;
  }
  return filmModule as Extract<FilmModule, { kind: K }>;
}

function checkDuelRefs(
  duelRefs: readonly InvestigationArticleDuelRef[] | undefined,
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
) {
  if (!duelRefs?.length) return;
  for (const duplicate of duplicates(duelRefs.map((ref) => `${ref.articleSectionId}:${ref.blockId}`))) {
    errors.push(`${path}: duplicate duel reference "${duplicate}".`);
  }
  for (const ref of duelRefs) {
    const refPath = `${path}/duel/${ref.blockId}`;
    const section = context.article?.sections.find((candidate) => candidate.id === ref.articleSectionId);
    if (!section) {
      errors.push(`${refPath}: unknown article section "${ref.articleSectionId}".`);
      continue;
    }
    if (!canRevealSpoiler(actLevel, section.spoilerLevel)) {
      errors.push(
        `${refPath}: article section "${section.id}" (${section.spoilerLevel}) exceeds act level "${actLevel}".`,
      );
    }
    const block = section.blocks.find((candidate) => candidate.id === ref.blockId);
    if (!block) {
      errors.push(`${refPath}: unknown block "${ref.blockId}" in section "${section.id}".`);
    } else if (block.kind !== "duel") {
      errors.push(`${refPath}: block "${ref.blockId}" must have kind "duel"; found "${block.kind}".`);
    }
  }
}

function checkMeasurementLink(
  link: InvestigationMeasurementLink,
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
) {
  checkProseDiscipline(link.label, `${path}/label`, context, errors);
  checkProseDiscipline(link.interpretiveNote, `${path}/interpretiveNote`, context, errors);
  if (!context.resolveMeasurement) {
    errors.push(`${path}: investigation measurements require a measurement dataset resolver.`);
    return;
  }
  const metadata = context.resolveMeasurement(link.ref);
  if (!metadata) {
    errors.push(`${path}: unknown ${link.ref.table} measurement "${link.ref.id}".`);
    return;
  }
  if (!isSpoilerLevel(metadata.spoilerLevel) || !canRevealSpoiler(actLevel, metadata.spoilerLevel)) {
    errors.push(
      `${path}: measurement spoiler level "${metadata.spoilerLevel}" exceeds act level "${actLevel}".`,
    );
  }
  if (metadata.context.kind === "span") {
    const { from, to } = metadata.context;
    const intersected = [...context.sceneById.values()]
      .filter(
        (scene) =>
          scene.endTimestampSeconds !== undefined &&
          scene.startTimestampSeconds < to &&
          scene.endTimestampSeconds > from,
      )
      .sort((a, b) => a.startTimestampSeconds - b.startTimestampSeconds);
    let coveredUntil = from;
    for (const scene of intersected) {
      if (scene.startTimestampSeconds > coveredUntil + 1e-6) break;
      coveredUntil = Math.max(coveredUntil, scene.endTimestampSeconds ?? coveredUntil);
      if (!canRevealSpoiler(actLevel, scene.spoilerLevel)) {
        errors.push(
          `${path}: measurement span intersects scene "${scene.id}" (${scene.spoilerLevel}) exceeding act level "${actLevel}".`,
        );
      }
    }
    if (coveredUntil + 1e-6 < to) {
      errors.push(`${path}: measurement span is not fully covered by verified scene context.`);
    }
  }
}

function checkVisualRef(
  visual: InvestigationVisualRef,
  path: string,
  actLevel: SpoilerLevel,
  context: InvestigationIntegrityContext,
  errors: string[],
) {
  if (!ROUTE_SAFE_ID.test(visual.id)) {
    errors.push(`${path}: visual ref id "${visual.id}" must be route-safe kebab-case.`);
  }
  if (visual.kind === "diagram") {
    if (!ROUTE_SAFE_ID.test(visual.diagramKey)) {
      errors.push(`${path}: diagramKey "${visual.diagramKey}" must be route-safe kebab-case.`);
    }
    if (isBlank(visual.label)) errors.push(`${path}: diagram label is required.`);
    if (isBlank(visual.alt)) errors.push(`${path}: diagram alt text is required.`);
    if (isBlank(visual.provenanceNote)) {
      errors.push(`${path}: diagram provenanceNote distinguishing model from film frame is required.`);
    }
    return;
  }
  if (visual.kind === "illustration") {
    if (!isSpoilerLevel(visual.spoilerLevel) || !canRevealSpoiler(actLevel, visual.spoilerLevel)) {
      errors.push(
        `${path}: illustration spoiler level "${visual.spoilerLevel}" exceeds act level "${actLevel}".`,
      );
    }
    if (isBlank(visual.roleLabel)) errors.push(`${path}: illustration roleLabel is required.`);
    if (isBlank(visual.caption)) errors.push(`${path}: illustration caption is required.`);
    if (!context.resolveIllustration) {
      errors.push(`${path}: illustration references require resolveIllustration.`);
      return;
    }
    const facts = context.resolveIllustration(visual.assetId);
    if (!facts) {
      errors.push(`${path}: unknown illustration asset "${visual.assetId}".`);
    } else if (facts.sourceKind !== "generated" || facts.role !== "illustration") {
      errors.push(
        `${path}: asset "${visual.assetId}" is not an original generated illustration (found ${facts.sourceKind}/${facts.role}).`,
      );
    }
    return;
  }

  // kind === "timeline-still"
  if (isBlank(visual.roleLabel)) errors.push(`${path}: timeline-still roleLabel is required.`);
  if (isBlank(visual.usageNote)) errors.push(`${path}: timeline-still usageNote is required.`);
  const section = context.article?.sections.find((candidate) => candidate.id === visual.articleSectionId);
  if (!section) {
    errors.push(`${path}: unknown article section "${visual.articleSectionId}" for timeline-still.`);
    return;
  }
  if (!canRevealSpoiler(actLevel, section.spoilerLevel)) {
    errors.push(
      `${path}: article section "${section.id}" (${section.spoilerLevel}) exceeds act level "${actLevel}".`,
    );
  }
  const item = section.blocks
    .flatMap((block) => (block.kind === "timeline" ? block.items : []))
    .find((candidate) => candidate.id === visual.timelineItemId);
  if (!item) {
    errors.push(
      `${path}: unknown timeline item "${visual.timelineItemId}" inside section "${section.id}".`,
    );
    return;
  }
  if (!item.still) {
    errors.push(`${path}: timeline item "${item.id}" does not carry a verified film still.`);
  }
  const evidence = context.evidenceById.get(item.evidenceId);
  if (!evidence) {
    errors.push(`${path}: timeline still evidence "${item.evidenceId}" is not in the evidence graph.`);
  } else if (context.realFilm && !canRevealSpoiler(actLevel, evidence.spoilerLevel)) {
    errors.push(
      `${path}: timeline still evidence "${evidence.id}" (${evidence.spoilerLevel}) exceeds act level "${actLevel}".`,
    );
  }
}

function validateAct(
  act: InvestigationAct,
  index: number,
  previousActLevel: SpoilerLevel | undefined,
  context: InvestigationIntegrityContext,
  errors: string[],
) {
  const path = `investigation/${act.id || `act-${index + 1}`}`;

  if (!ROUTE_SAFE_ID.test(act.id)) {
    errors.push(`${path}: act id must use lowercase kebab-case.`);
  }
  if (!ROUTE_SAFE_ID.test(act.slug)) {
    errors.push(`${path}: act slug must use lowercase kebab-case.`);
  }
  if (act.order !== index + 1) {
    errors.push(`${path}: act order must be ${index + 1}; found ${act.order}.`);
  }
  if (!isSpoilerLevel(act.spoilerLevel) || act.spoilerLevel !== String(act.spoilerLevel).toUpperCase()) {
    errors.push(`${path}: invalid spoilerLevel "${String(act.spoilerLevel)}".`);
  } else if (previousActLevel && !canRevealSpoiler(act.spoilerLevel, previousActLevel)) {
    errors.push(
      `${path}: spoiler level "${act.spoilerLevel}" may not drop below previous act level "${previousActLevel}".`,
    );
  }
  if (isBlank(act.code)) errors.push(`${path}: code is required.`);
  checkProseDiscipline(act.title, `${path}/title`, context, errors);
  checkProseDiscipline(act.subtitle, `${path}/subtitle`, context, errors);
  checkProseDiscipline(act.question, `${path}/question`, context, errors);

  // Scenes
  if (context.realFilm && act.sceneIds.length === 0) {
    errors.push(`${path}: real-film act requires at least one scene reference.`);
  }
  for (const duplicate of duplicates(act.sceneIds)) {
    errors.push(`${path}: duplicate scene reference "${duplicate}".`);
  }
  const actSceneSet = new Set(act.sceneIds);
  for (const sceneId of act.sceneIds) {
    const scene = context.sceneById.get(sceneId);
    if (!scene) {
      errors.push(`${path}: unknown scene id "${sceneId}".`);
      continue;
    }
    if (context.realFilm && !context.research && scene.verificationState !== "VERIFIED") {
      errors.push(`${path}: canonical act cannot reference unverified scene "${sceneId}".`);
    }
    if (context.realFilm && !canRevealSpoiler(act.spoilerLevel, scene.spoilerLevel)) {
      errors.push(
        `${path}: scene "${sceneId}" spoiler level "${scene.spoilerLevel}" exceeds act level "${act.spoilerLevel}".`,
      );
    }
  }

  // Optional 6-lens scene binding
  if (act.lensSceneId !== undefined) {
    if (!actSceneSet.has(act.lensSceneId)) {
      errors.push(`${path}: lensSceneId "${act.lensSceneId}" must also be listed in sceneIds.`);
    }
    const lensScene = context.sceneById.get(act.lensSceneId);
    if (lensScene) {
      const visibleReadings = (lensScene.lensReadings ?? []).filter((reading) =>
        canRevealSpoiler(act.spoilerLevel, reading.spoilerLevel),
      );
      if (visibleReadings.length === 0) {
        errors.push(
          `${path}: lensSceneId "${act.lensSceneId}" has no lensReadings visible at act level "${act.spoilerLevel}".`,
        );
      }
    }
  }

  // Evidence and counterevidence
  checkEvidenceIds(act.evidenceIds, `${path}/evidence`, act.spoilerLevel, context, errors, context.realFilm);
  if (act.counterevidenceIds?.length) {
    checkEvidenceIds(
      act.counterevidenceIds,
      `${path}/counterevidence`,
      act.spoilerLevel,
      context,
      errors,
      false,
    );
  }

  // Modules
  if (act.moduleIds?.length) {
    for (const duplicate of duplicates(act.moduleIds)) {
      errors.push(`${path}: duplicate module reference "${duplicate}".`);
    }
    for (const moduleId of act.moduleIds) {
      const moduleLevel = context.moduleLevels.get(moduleId);
      if (!moduleLevel) {
        errors.push(`${path}: unknown module id "${moduleId}".`);
      } else if (!canRevealSpoiler(act.spoilerLevel, moduleLevel)) {
        errors.push(
          `${path}: module "${moduleId}" spoiler level "${moduleLevel}" exceeds act level "${act.spoilerLevel}".`,
        );
      }
    }
  }

  // Comparison (BATTLE)
  if (act.comparisonId !== undefined) {
    if (!context.comparison || context.comparison.id !== act.comparisonId) {
      errors.push(`${path}: unknown comparison id "${act.comparisonId}".`);
    } else if (!canRevealSpoiler(act.spoilerLevel, context.comparison.spoilerLevel)) {
      errors.push(
        `${path}: comparison "${act.comparisonId}" (${context.comparison.spoilerLevel}) exceeds act level "${act.spoilerLevel}".`,
      );
    }
  }

  // Article context links
  for (const link of act.articleLinks ?? []) {
    const linkPath = `${path}/articleLink/${link.sectionId}`;
    if (isBlank(link.label)) errors.push(`${linkPath}: label is required.`);
    const section = context.article?.sections.find((candidate) => candidate.id === link.sectionId);
    if (!section) {
      errors.push(`${linkPath}: unknown article section "${link.sectionId}".`);
      continue;
    }
    if (!canRevealSpoiler(act.spoilerLevel, section.spoilerLevel)) {
      errors.push(
        `${linkPath}: article section "${section.id}" (${section.spoilerLevel}) exceeds act level "${act.spoilerLevel}".`,
      );
    }
    if (link.blockId) {
      const hasBlock = section.blocks.some((block) => block.id === link.blockId);
      if (!hasBlock) {
        errors.push(`${linkPath}: unknown article block "${link.blockId}" in section "${section.id}".`);
      }
    }
  }

  // Visual references
  const visualIds = (act.visualRefs ?? []).map((visual) => visual.id);
  for (const duplicate of duplicates(visualIds)) {
    errors.push(`${path}: duplicate visual ref id "${duplicate}".`);
  }
  for (const visual of act.visualRefs ?? []) {
    checkVisualRef(visual, `${path}/visual/${visual.id}`, act.spoilerLevel, context, errors);
  }

  // Production dossier context links
  if (act.productionContext?.length) {
    for (const duplicate of duplicates(act.productionContext.map((item) => item.claimId))) {
      errors.push(`${path}: duplicate productionContext claimId "${duplicate}".`);
    }
    for (const item of act.productionContext) {
      const itemPath = `${path}/productionContext/${item.claimId}`;
      checkProseDiscipline(item.contextNote, `${itemPath}/contextNote`, context, errors);
      if (!isSpoilerLevel(item.spoilerLevel) || !canRevealSpoiler(act.spoilerLevel, item.spoilerLevel)) {
        errors.push(
          `${itemPath}: productionContext spoiler level "${item.spoilerLevel}" exceeds act level "${act.spoilerLevel}".`,
        );
      }
      if (!context.productionClaimsById) {
        errors.push(`${itemPath}: productionContext references require resolveProductionClaims.`);
        continue;
      }
      const meta = context.productionClaimsById.get(item.claimId);
      if (!meta) {
        errors.push(`${itemPath}: unknown production dossier claim "${item.claimId}".`);
        continue;
      }
      if (meta.status === "UNVERIFIED") {
        errors.push(`${itemPath}: UNVERIFIED production claim "${item.claimId}" cannot support an act.`);
      }
      const hasIndependentSource = meta.sourceTiers.some(
        (tier) => tier === "PRIMARY" || tier === "SECONDARY",
      );
      if (!hasIndependentSource) {
        errors.push(
          `${itemPath}: production claim "${item.claimId}" relies only on TERTIARY sources and cannot stand alone.`,
        );
      }
    }
  }

  // Master measurements
  for (const measurement of act.measurementRefs ?? []) {
    checkMeasurementLink(
      measurement,
      `${path}/measurement/${measurement.ref.table}:${measurement.ref.id}`,
      act.spoilerLevel,
      context,
      errors,
    );
  }

  // Open hypotheses (minimum 2, never scored)
  if (act.hypotheses.length < 2) {
    errors.push(`${path}: act requires at least two open hypotheses.`);
  }
  for (const duplicate of duplicates(act.hypotheses.map((item) => item.id))) {
    errors.push(`${path}: duplicate hypothesis id "${duplicate}".`);
  }
  for (const hypothesis of act.hypotheses) {
    const hPath = `${path}/hypothesis/${hypothesis.id}`;
    if (!ROUTE_SAFE_ID.test(hypothesis.id)) errors.push(`${hPath}: id must be route-safe kebab-case.`);
    checkProseDiscipline(hypothesis.label, `${hPath}/label`, context, errors);
    checkProseDiscipline(hypothesis.stanceSummary, `${hPath}/stanceSummary`, context, errors);
    checkProseDiscipline(hypothesis.whatItAssumes, `${hPath}/whatItAssumes`, context, errors);
    checkProseDiscipline(hypothesis.whatWouldChallengeIt, `${hPath}/whatWouldChallengeIt`, context, errors);
  }

  // Counterpoints
  if (act.counterpoints.length === 0) {
    errors.push(`${path}: act requires at least one counterpoint or boundary note.`);
  }
  for (const duplicate of duplicates(act.counterpoints.map((item) => item.id))) {
    errors.push(`${path}: duplicate counterpoint id "${duplicate}".`);
  }
  for (const counterpoint of act.counterpoints) {
    const cPath = `${path}/counterpoint/${counterpoint.id}`;
    if (!ROUTE_SAFE_ID.test(counterpoint.id)) errors.push(`${cPath}: id must be route-safe kebab-case.`);
    checkProseDiscipline(counterpoint.title, `${cPath}/title`, context, errors);
    checkProseDiscipline(counterpoint.claim, `${cPath}/claim`, context, errors);
    checkProseDiscipline(counterpoint.limit, `${cPath}/limit`, context, errors);
    if (counterpoint.support) {
      checkSupport(counterpoint.support, `${cPath}/support`, act.spoilerLevel, context, errors, false);
    }
    if (counterpoint.moduleId) {
      const moduleLevel = context.moduleLevels.get(counterpoint.moduleId);
      if (!moduleLevel) {
        errors.push(`${cPath}: unknown counterpoint module "${counterpoint.moduleId}".`);
      } else if (!canRevealSpoiler(act.spoilerLevel, moduleLevel)) {
        errors.push(
          `${cPath}: counterpoint module "${counterpoint.moduleId}" (${moduleLevel}) exceeds act level "${act.spoilerLevel}".`,
        );
      }
    }
  }

  // Mechanic validation
  const mechanic = act.mechanic;
  const mPath = `${path}/mechanic`;
  switch (mechanic.kind) {
    case "evidence-triangulation": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      if (mechanic.sceneContextEvidenceIds.length > 0) {
        checkEvidenceIds(
          mechanic.sceneContextEvidenceIds,
          `${mPath}/sceneContextEvidenceIds`,
          act.spoilerLevel,
          context,
          errors,
          false,
        );
      }
      if (mechanic.channels.length < 2) {
        errors.push(`${mPath}: evidence-triangulation requires at least two epistemic channels.`);
      }
      for (const duplicate of duplicates(mechanic.channels.map((c) => c.id))) {
        errors.push(`${mPath}: duplicate channel id "${duplicate}".`);
      }
      for (const channel of mechanic.channels) {
        const chPath = `${mPath}/channel/${channel.id}`;
        if (!ROUTE_SAFE_ID.test(channel.id)) errors.push(`${chPath}: id must be route-safe kebab-case.`);
        checkProseDiscipline(channel.title, `${chPath}/title`, context, errors);
        checkProseDiscipline(channel.summary, `${chPath}/summary`, context, errors);
        checkProseDiscipline(channel.verificationNote, `${chPath}/verificationNote`, context, errors);
        if (channel.isThoughtExperiment) {
          if (channel.evidenceIds && channel.evidenceIds.length > 0) {
            errors.push(`${chPath}: a thought-experiment channel must not cite film evidence as on-screen events.`);
          }
        } else {
          checkEvidenceIds(
            channel.evidenceIds ?? [],
            `${chPath}/evidence`,
            act.spoilerLevel,
            context,
            errors,
            context.realFilm,
          );
        }
        checkProseDiscipline(channel.depthReveal.heading, `${chPath}/depthReveal/heading`, context, errors);
        if (channel.depthReveal.layers.length < 2) {
          errors.push(`${chPath}/depthReveal: at least two depth layers are required.`);
        }
        for (const duplicate of duplicates(channel.depthReveal.layers.map((l) => l.id))) {
          errors.push(`${chPath}/depthReveal: duplicate layer id "${duplicate}".`);
        }
        for (const layer of channel.depthReveal.layers) {
          const lPath = `${chPath}/layer/${layer.id}`;
          checkProseDiscipline(layer.label, `${lPath}/label`, context, errors);
          checkProseDiscipline(layer.claim, `${lPath}/claim`, context, errors);
          checkProseDiscipline(layer.statusNote, `${lPath}/statusNote`, context, errors);
        }
      }

      if (mechanic.classificationCards.length < 3) {
        errors.push(`${mPath}: classificationCards requires at least three cards.`);
      }
      for (const duplicate of duplicates(mechanic.classificationCards.map((c) => c.id))) {
        errors.push(`${mPath}: duplicate classification card id "${duplicate}".`);
      }
      const presentKinds = new Set(mechanic.classificationCards.map((card) => card.epistemicKind));
      for (const kind of REQUIRED_CLASSIFICATION_KINDS) {
        if (!presentKinds.has(kind)) {
          errors.push(`${mPath}: classificationCards must cover epistemic kind "${kind}".`);
        }
      }
      for (const card of mechanic.classificationCards) {
        const cardPath = `${mPath}/card/${card.id}`;
        if (!ROUTE_SAFE_ID.test(card.id)) errors.push(`${cardPath}: id must be route-safe kebab-case.`);
        checkProseDiscipline(card.statement, `${cardPath}/statement`, context, errors);
        checkProseDiscipline(card.rationale, `${cardPath}/rationale`, context, errors);
        checkProseDiscipline(card.boundaryNote, `${cardPath}/boundaryNote`, context, errors);
        if (card.epistemicKind !== "HYPOTHESIS") {
          checkEvidenceIds(
            card.evidenceIds ?? [],
            `${cardPath}/evidence`,
            act.spoilerLevel,
            context,
            errors,
            context.realFilm,
          );
        } else if (card.evidenceIds?.length) {
          checkEvidenceIds(
            card.evidenceIds,
            `${cardPath}/evidence`,
            act.spoilerLevel,
            context,
            errors,
            false,
          );
        }
      }

      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }

    case "craft-telemetry": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      checkProseDiscipline(
        mechanic.measurementComparisonPrompt,
        `${mPath}/measurementComparisonPrompt`,
        context,
        errors,
      );
      const craftModule = requireModuleOfKind(
        mechanic.craftModuleId,
        "craft",
        `${mPath}/craftModule`,
        act.spoilerLevel,
        context,
        errors,
      );
      if (mechanic.craftObservationIds.length === 0) {
        errors.push(`${mPath}: craft-telemetry requires at least one craftObservationId.`);
      }
      for (const duplicate of duplicates(mechanic.craftObservationIds)) {
        errors.push(`${mPath}: duplicate craftObservationId "${duplicate}".`);
      }
      if (craftModule) {
        const obsById = new Map(craftModule.observations.map((obs) => [obs.id, obs]));
        for (const obsId of mechanic.craftObservationIds) {
          const obs = obsById.get(obsId);
          if (!obs) {
            errors.push(`${mPath}: unknown craft observation "${obsId}" in "${craftModule.id}".`);
          } else if (!canRevealSpoiler(act.spoilerLevel, obs.spoilerLevel)) {
            errors.push(
              `${mPath}: craft observation "${obsId}" (${obs.spoilerLevel}) exceeds act level "${act.spoilerLevel}".`,
            );
          }
        }
      }
      if (mechanic.environmentFactors.length < 2) {
        errors.push(`${mPath}: craft-telemetry requires at least two environmentFactors.`);
      }
      for (const duplicate of duplicates(mechanic.environmentFactors.map((f) => f.id))) {
        errors.push(`${mPath}: duplicate environmentFactor id "${duplicate}".`);
      }
      for (const factor of mechanic.environmentFactors) {
        const fPath = `${mPath}/factor/${factor.id}`;
        if (!ROUTE_SAFE_ID.test(factor.id)) errors.push(`${fPath}: id must be route-safe kebab-case.`);
        checkProseDiscipline(factor.label, `${fPath}/label`, context, errors);
        checkProseDiscipline(factor.question, `${fPath}/question`, context, errors);
        checkEvidenceIds(
          factor.evidenceIds,
          `${fPath}/evidence`,
          act.spoilerLevel,
          context,
          errors,
          context.realFilm,
        );
        if (factor.states.length < 2) {
          errors.push(`${fPath}: environment factor requires at least two states.`);
        }
        for (const duplicate of duplicates(factor.states.map((s) => s.id))) {
          errors.push(`${fPath}: duplicate factor state id "${duplicate}".`);
        }
        for (const state of factor.states) {
          const sPath = `${fPath}/state/${state.id}`;
          if (!ROUTE_SAFE_ID.test(state.id)) errors.push(`${sPath}: id must be route-safe kebab-case.`);
          checkProseDiscipline(state.label, `${sPath}/label`, context, errors);
          checkProseDiscipline(state.effectNote, `${sPath}/effectNote`, context, errors);
          checkProseDiscipline(state.boundaryNote, `${sPath}/boundaryNote`, context, errors);
        }
      }
      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }

    case "relationship-observatory": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      checkProseDiscipline(
        mechanic.perspectiveLensPrompt,
        `${mPath}/perspectiveLensPrompt`,
        context,
        errors,
      );
      if (mechanic.relationshipModuleIds.length === 0) {
        errors.push(`${mPath}: relationship-observatory requires at least one relationshipModuleId.`);
      }
      for (const duplicate of duplicates(mechanic.relationshipModuleIds)) {
        errors.push(`${mPath}: duplicate relationshipModuleId "${duplicate}".`);
      }
      for (const relId of mechanic.relationshipModuleIds) {
        const relModule = requireModuleOfKind(
          relId,
          "relationship",
          `${mPath}/relationship/${relId}`,
          act.spoilerLevel,
          context,
          errors,
        );
        if (relModule) {
          const visibleEvents = relModule.events.filter((event) =>
            canRevealSpoiler(act.spoilerLevel, event.spoilerLevel),
          );
          if (visibleEvents.length === 0) {
            errors.push(
              `${mPath}/relationship/${relId}: no events visible at act level "${act.spoilerLevel}".`,
            );
          }
        }
      }
      if (mechanic.characterIds.length === 0) {
        errors.push(`${mPath}: relationship-observatory requires at least one characterId.`);
      }
      for (const duplicate of duplicates(mechanic.characterIds)) {
        errors.push(`${mPath}: duplicate characterId "${duplicate}".`);
      }
      const characterMap = new Map<string, { profileLevel: SpoilerLevel }>();
      for (const mod of context.modulesById?.values() ?? []) {
        if (mod.kind !== "characters") continue;
        const charMod = mod as CharactersModule;
        for (const ch of charMod.characters) {
          characterMap.set(ch.id, { profileLevel: ch.profileSpoilerLevel ?? charMod.spoilerLevel });
        }
      }
      for (const chId of mechanic.characterIds) {
        const meta = characterMap.get(chId);
        if (!meta) {
          errors.push(`${mPath}: unknown characterId "${chId}" in package CharactersModule.`);
        } else if (!canRevealSpoiler(act.spoilerLevel, meta.profileLevel)) {
          errors.push(
            `${mPath}: character "${chId}" profileSpoilerLevel (${meta.profileLevel}) exceeds act level "${act.spoilerLevel}".`,
          );
        }
      }
      checkDuelRefs(mechanic.duelRefs, mPath, act.spoilerLevel, context, errors);
      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }

    case "decision-fog": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      const decisionModule = requireModuleOfKind(
        mechanic.decisionModuleId,
        "decision",
        `${mPath}/decisionModule`,
        act.spoilerLevel,
        context,
        errors,
      );
      if (mechanic.autopsyModuleId) {
        requireModuleOfKind(
          mechanic.autopsyModuleId,
          "autopsy",
          `${mPath}/autopsyModule`,
          act.spoilerLevel,
          context,
          errors,
        );
      }
      if (mechanic.permissionModuleId) {
        requireModuleOfKind(
          mechanic.permissionModuleId,
          "permission",
          `${mPath}/permissionModule`,
          act.spoilerLevel,
          context,
          errors,
        );
      }
      if (mechanic.creatorRelationshipModuleId) {
        requireModuleOfKind(
          mechanic.creatorRelationshipModuleId,
          "relationship",
          `${mPath}/creatorRelationshipModule`,
          act.spoilerLevel,
          context,
          errors,
        );
      }
      checkDuelRefs(mechanic.duelRefs, mPath, act.spoilerLevel, context, errors);

      if (mechanic.knowledgeLayers.length < 2) {
        errors.push(`${mPath}: decision-fog requires at least two knowledgeLayers.`);
      }
      for (const duplicate of duplicates(mechanic.knowledgeLayers.map((l) => l.id))) {
        errors.push(`${mPath}: duplicate knowledgeLayer id "${duplicate}".`);
      }
      const decisionFactsById = new Map((decisionModule?.facts ?? []).map((fact) => [fact.id, fact]));
      for (const layer of mechanic.knowledgeLayers) {
        const lPath = `${mPath}/knowledgeLayer/${layer.id}`;
        if (!ROUTE_SAFE_ID.test(layer.id)) errors.push(`${lPath}: id must be route-safe kebab-case.`);
        checkProseDiscipline(layer.label, `${lPath}/label`, context, errors);
        checkProseDiscipline(layer.summary, `${lPath}/summary`, context, errors);
        checkProseDiscipline(layer.blindSpotNote, `${lPath}/blindSpotNote`, context, errors);
        checkEvidenceIds(
          layer.evidenceIds,
          `${lPath}/evidence`,
          act.spoilerLevel,
          context,
          errors,
          context.realFilm,
        );
        if (layer.factIds.length === 0) {
          errors.push(`${lPath}: knowledgeLayer requires at least one DecisionModule factId.`);
        }
        for (const duplicate of duplicates(layer.factIds)) {
          errors.push(`${lPath}: duplicate factId "${duplicate}".`);
        }
        if (decisionModule) {
          for (const factId of layer.factIds) {
            const fact = decisionFactsById.get(factId);
            if (!fact) {
              errors.push(`${lPath}: unknown DecisionModule factId "${factId}".`);
            } else if (!canRevealSpoiler(act.spoilerLevel, fact.spoilerLevel)) {
              errors.push(
                `${lPath}: DecisionModule fact "${factId}" (${fact.spoilerLevel}) exceeds act level "${act.spoilerLevel}".`,
              );
            }
          }
        }
      }
      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }

    case "battle-arena": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      if (act.comparisonId && act.comparisonId !== mechanic.comparisonId) {
        errors.push(
          `${mPath}: mechanic comparisonId "${mechanic.comparisonId}" must match act.comparisonId "${act.comparisonId}".`,
        );
      }
      if (!context.comparison || context.comparison.id !== mechanic.comparisonId) {
        errors.push(`${mPath}: unknown comparison id "${mechanic.comparisonId}".`);
      } else {
        if (!canRevealSpoiler(act.spoilerLevel, context.comparison.spoilerLevel)) {
          errors.push(
            `${mPath}: comparison "${mechanic.comparisonId}" (${context.comparison.spoilerLevel}) exceeds act level "${act.spoilerLevel}".`,
          );
        }
        if (isBlank(context.comparison.limitation)) {
          errors.push(`${mPath}: comparison "${mechanic.comparisonId}" must state an explicit analogy limitation.`);
        }
        const sideIds = new Set(context.comparison.sides.map((side) => side.id));
        const [firstSide, secondSide] = mechanic.defaultPair;
        if (firstSide === secondSide) {
          errors.push(`${mPath}: defaultPair must select two distinct sides.`);
        }
        if (!sideIds.has(firstSide)) {
          errors.push(`${mPath}: unknown defaultPair side "${firstSide}".`);
        }
        if (!sideIds.has(secondSide)) {
          errors.push(`${mPath}: unknown defaultPair side "${secondSide}".`);
        }
        const sourceIds = new Set(context.comparison.sources.map((source) => source.id));
        if (mechanic.analogyBoundaries.length < 2) {
          errors.push(`${mPath}: battle-arena requires at least two explicit analogyBoundaries.`);
        }
        for (const duplicate of duplicates(mechanic.analogyBoundaries.map((b) => b.id))) {
          errors.push(`${mPath}: duplicate analogyBoundary id "${duplicate}".`);
        }
        for (const boundary of mechanic.analogyBoundaries) {
          const bPath = `${mPath}/analogyBoundary/${boundary.id}`;
          if (!ROUTE_SAFE_ID.test(boundary.id)) errors.push(`${bPath}: id must be route-safe kebab-case.`);
          checkProseDiscipline(boundary.title, `${bPath}/title`, context, errors);
          checkProseDiscipline(boundary.whatHolds, `${bPath}/whatHolds`, context, errors);
          checkProseDiscipline(boundary.whereAnalogyBreaks, `${bPath}/whereAnalogyBreaks`, context, errors);
          if (boundary.evidenceIds?.length) {
            checkEvidenceIds(
              boundary.evidenceIds,
              `${bPath}/evidence`,
              act.spoilerLevel,
              context,
              errors,
              false,
            );
          }
          for (const sourceId of boundary.sourceIds ?? []) {
            if (!sourceIds.has(sourceId)) {
              errors.push(`${bPath}: unknown comparison sourceId "${sourceId}".`);
            }
          }
        }
      }
      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }

    case "moral-synthesis": {
      checkProseDiscipline(mechanic.prompt, `${mPath}/prompt`, context, errors);
      requireModuleOfKind(
        mechanic.moralModuleId,
        "moral-analysis",
        `${mPath}/moralModule`,
        act.spoilerLevel,
        context,
        errors,
      );
      const biblicalModule = requireModuleOfKind(
        mechanic.biblicalModuleId,
        "biblical-synthesis",
        `${mPath}/biblicalModule`,
        act.spoilerLevel,
        context,
        errors,
      );
      requireModuleOfKind(
        mechanic.finalSynthesisModuleId,
        "final-synthesis",
        `${mPath}/finalSynthesisModule`,
        act.spoilerLevel,
        context,
        errors,
      );
      if (mechanic.permissionModuleId) {
        requireModuleOfKind(
          mechanic.permissionModuleId,
          "permission",
          `${mPath}/permissionModule`,
          act.spoilerLevel,
          context,
          errors,
        );
      }
      if (mechanic.theologicalGuardrails.length < 2) {
        errors.push(`${mPath}: moral-synthesis requires at least two theologicalGuardrails.`);
      }
      for (const duplicate of duplicates(mechanic.theologicalGuardrails.map((g) => g.id))) {
        errors.push(`${mPath}: duplicate theologicalGuardrail id "${duplicate}".`);
      }
      const allowedScriptures = new Set(biblicalModule?.scriptureRefs ?? []);
      for (const guardrail of mechanic.theologicalGuardrails) {
        const gPath = `${mPath}/guardrail/${guardrail.id}`;
        if (!ROUTE_SAFE_ID.test(guardrail.id)) errors.push(`${gPath}: id must be route-safe kebab-case.`);
        checkProseDiscipline(
          guardrail.temptation,
          `${gPath}/temptation`,
          context,
          errors,
          guardrail.scriptureRefs,
        );
        checkProseDiscipline(
          guardrail.correction,
          `${gPath}/correction`,
          context,
          errors,
          guardrail.scriptureRefs,
        );
        if (guardrail.scriptureRefs.length === 0) {
          errors.push(`${gPath}: theologicalGuardrail requires at least one canonical scriptureRef.`);
        }
        if (biblicalModule) {
          for (const ref of guardrail.scriptureRefs) {
            if (!allowedScriptures.has(ref)) {
              errors.push(
                `${gPath}: scriptureRef "${ref}" is not listed in "${biblicalModule.id}.scriptureRefs".`,
              );
            }
          }
        }
      }
      checkSynthesisReflection(mechanic.synthesisReflection, `${mPath}/synthesis`, context, errors);
      break;
    }
  }
}

export function validateFilmInvestigation(
  investigation: FilmInvestigation | undefined,
  context: InvestigationIntegrityContext,
): string[] {
  if (!investigation) return [];
  const errors: string[] = [];

  if (investigation.schemaVersion !== 1) {
    errors.push(`investigation: unsupported schemaVersion "${String(investigation.schemaVersion)}".`);
  }
  if (!ROUTE_SAFE_ID.test(investigation.id)) {
    errors.push(`investigation: id "${investigation.id}" must use lowercase kebab-case.`);
  }
  checkProseDiscipline(investigation.title, "investigation/title", context, errors);
  checkProseDiscipline(investigation.lead, "investigation/lead", context, errors);
  checkProseDiscipline(
    investigation.editorialStanceNote,
    "investigation/editorialStanceNote",
    context,
    errors,
  );

  // Real-film edition boundary: TARGET_ONLY without SECONDARY_SOURCES cannot carry an investigation;
  // published real films require LOCKED.
  if (context.realFilm) {
    if (!context.edition) {
      errors.push("investigation: real-film investigation requires ingest.edition metadata.");
    } else if (context.published && context.edition.state !== "LOCKED") {
      errors.push(
        `investigation: published real-film investigation requires a LOCKED edition; found "${context.edition.state}".`,
      );
    } else if (!context.research && context.edition.state !== "LOCKED") {
      errors.push(
        `investigation: real-film investigation outside SECONDARY_SOURCES requires a LOCKED edition; found "${context.edition.state}".`,
      );
    }
  }

  if (investigation.acts.length === 0) {
    errors.push("investigation: at least one act is required.");
    return errors;
  }

  for (const duplicate of duplicates(investigation.acts.map((act) => act.id))) {
    errors.push(`investigation: duplicate act id "${duplicate}".`);
  }
  for (const duplicate of duplicates(investigation.acts.map((act) => act.slug))) {
    errors.push(`investigation: duplicate act slug "${duplicate}".`);
  }

  let previousLevel: SpoilerLevel | undefined;
  investigation.acts.forEach((act, index) => {
    validateAct(act, index, previousLevel, context, errors);
    if (isSpoilerLevel(act.spoilerLevel)) {
      previousLevel = act.spoilerLevel;
    }
  });

  return errors;
}
