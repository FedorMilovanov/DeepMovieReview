import type { LensKey } from "@/lib/content";
import type { ArticleMeasurementView } from "@/lib/film-article";
import { projectArticleSections } from "@/lib/film-article";
import { projectFilmComparison, projectFilmModule, projectFilmModules } from "@/lib/film-module-projection";
import type {
  ArticleBlock,
  ArticleMeasurementMetadata,
  ArticleMeasurementRef,
  ArticleSceneStill,
  AutopsyModule,
  BiblicalSynthesisModule,
  CharactersModule,
  ClaimSupport,
  CraftModule,
  DecisionModule,
  EvidenceRecord,
  EvidenceReviewBasis,
  FilmComparison,
  FilmModule,
  FilmModuleKind,
  FilmPackage,
  FilmSceneRecord,
  FinalSynthesisModule,
  MoralAnalysisModule,
  PermissionModule,
  RelationshipModule,
} from "@/lib/film-package";
import type {
  ProductionClaimStatus,
  ProductionDossier,
  ProductionSourceTier,
} from "@/lib/production-dossier";
import { readableSceneLabel, withheldSceneLabel } from "@/lib/scene-label";
import {
  canRevealSpoiler,
  SPOILER_LEVELS,
  withSpoilerQuery,
  type SpoilerLevel,
} from "@/lib/spoilers";
import { formatTimecode } from "@/lib/timecode";

/* ------------------------------------------------------------------------- *
 * Declarative FilmInvestigation contract
 *
 * `FilmInvestigation` is the interactive research layer over a canonical
 * `FilmPackage`, matching how `FilmArticle` is its readable layer. It never
 * duplicates canonical evidence, scenes, lens readings, modules, stills,
 * illustrations, comparisons or production claims — it links to them by stable
 * ID so one validator (`film-investigation-integrity.ts`) and one server
 * projection (`projectFilmInvestigation`) govern every route and UI engine
 * (including `FilmQuestEngine` / `/films/[slug]/dive`).
 * ------------------------------------------------------------------------- */

export const INVESTIGATION_ACT_QUERY_KEY = "act";

/** Canonical Russian labels for spoiler tiers so UI never surfaces raw enum names. */
export const INVESTIGATION_SPOILER_LABELS_RU: Record<SpoilerLevel, string> = {
  NONE: "Без спойлеров",
  MINOR: "Ранние",
  MAJOR: "Сюжетные",
  ENDING: "Финал",
  FULL: "Полный разбор",
};

export type InvestigationEpistemicKind = "OBSERVATION" | "REPORT" | "HYPOTHESIS";
export type InvestigationChannelKind = "OBSERVATION" | "REPORT" | "INDEPENDENCE_TEST";

export type InvestigationArticleLink = {
  sectionId: string;
  blockId?: string;
  label: string;
  relation: "context" | "deep-read" | "evidence-source";
};

export type InvestigationArticleDuelRef = {
  articleSectionId: string;
  blockId: string;
};

export type InvestigationVisualRef =
  | {
      kind: "timeline-still";
      id: string;
      /** References an existing article timeline item so stills obey Decision #43. */
      articleSectionId: string;
      timelineItemId: string;
      roleLabel: string;
      usageNote: string;
    }
  | {
      kind: "illustration";
      id: string;
      /** References an original generated illustration in `film-illustrations.ts`. */
      assetId: string;
      spoilerLevel: SpoilerLevel;
      roleLabel: string;
      caption: string;
    }
  | {
      kind: "diagram";
      id: string;
      /** Identifies a semantic visual model rendered by the UI layer. */
      diagramKey: string;
      label: string;
      alt: string;
      /** Required provenance statement distinguishing model from a film frame. */
      provenanceNote: string;
    };

export type InvestigationProductionRef = {
  claimId: string;
  /** Explicit spoiler ceiling because production history can disclose endings. */
  spoilerLevel: SpoilerLevel;
  contextNote: string;
};

export type InvestigationMeasurementLink = {
  ref: ArticleMeasurementRef;
  label: string;
  interpretiveNote: string;
};

/**
 * Open starting hypotheses before and after investigating an act.
 * Deliberately carries no `isCorrect` or scoring flag: the analysis inspects
 * grounds of judgment, not obedience to an editorial answer key.
 */
export type InvestigationHypothesis = {
  id: string;
  label: string;
  stanceSummary: string;
  whatItAssumes: string;
  whatWouldChallengeIt: string;
};

/** A serious counter-reading or boundary on what the evidence can settle. */
export type InvestigationCounterpoint = {
  id: string;
  title: string;
  claim: string;
  limit: string;
  support?: ClaimSupport;
  moduleId?: string;
};

export type InvestigationSynthesisReflection = {
  heading: string;
  coreQuestion: string;
  epistemicTakeaways: string[];
  /** Required open tension — never collapses into a single quiz verdict. */
  openTension: string;
};

/* ------------------------------------------------------------------------- *
 * Authored investigation mechanics (6 discriminated kinds)
 * ------------------------------------------------------------------------- */

export type EvidenceTriangulationLayer = {
  id: string;
  label: string;
  claim: string;
  statusNote: string;
  supportedByRecord: boolean;
};

export type EvidenceTriangulationChannel = {
  id: string;
  channel: InvestigationChannelKind;
  title: string;
  summary: string;
  evidenceIds?: string[];
  /** True when the channel is a conceptual test, never an on-screen film event. */
  isThoughtExperiment?: boolean;
  verificationNote: string;
  depthReveal: {
    heading: string;
    layers: EvidenceTriangulationLayer[];
  };
};

export type EpistemicClassificationCard = {
  id: string;
  statement: string;
  epistemicKind: InvestigationEpistemicKind;
  evidenceIds?: string[];
  rationale: string;
  boundaryNote: string;
};

/**
 * Mechanic 1 (Wave 1 reference — SIRIUS): separates observable screen facts,
 * in-world reports, hypotheses, six analytical lenses and verification limits.
 */
export type EvidenceTriangulationMechanic = {
  kind: "evidence-triangulation";
  prompt: string;
  /** Surrounding spoiler-safe evidence records that anchor the scene's context. */
  sceneContextEvidenceIds: string[];
  channels: EvidenceTriangulationChannel[];
  classificationCards: EpistemicClassificationCard[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type CraftEnvironmentFactorState = {
  id: string;
  label: string;
  effectNote: string;
  boundaryNote: string;
};

export type CraftEnvironmentFactor = {
  id: string;
  label: string;
  question: string;
  evidenceIds: string[];
  states: CraftEnvironmentFactorState[];
};

/**
 * Mechanic 2 (Wave 2 — Craft Telemetry & Environment): binds real viewing-master
 * measurements, canonical `CraftModule` observations and counterfactual
 * environment levers (e.g. fear, memory, containment) without quiz scoring.
 */
export type CraftTelemetryMechanic = {
  kind: "craft-telemetry";
  prompt: string;
  craftModuleId: string;
  /** Subset of `CraftModule.observations` IDs focused in this act. */
  craftObservationIds: string[];
  environmentFactors: CraftEnvironmentFactor[];
  measurementComparisonPrompt: string;
  synthesisReflection: InvestigationSynthesisReflection;
};

/**
 * Mechanic 3 (Wave 2 — Relationship Observatory): explores qualitative
 * before→after relationship shifts directly from canonical `RelationshipModule`
 * events, spoiler-safe character profiles and article reading duels.
 */
export type RelationshipObservatoryMechanic = {
  kind: "relationship-observatory";
  prompt: string;
  relationshipModuleIds: string[];
  characterIds: string[];
  duelRefs?: InvestigationArticleDuelRef[];
  perspectiveLensPrompt: string;
  synthesisReflection: InvestigationSynthesisReflection;
};

export type KnowledgeFogPerspective = "HERO" | "SYSTEM" | "VIEWER";

export type KnowledgeFogLayer = {
  id: string;
  perspective: KnowledgeFogPerspective;
  label: string;
  summary: string;
  /** IDs inside the referenced `DecisionModule.facts`. */
  factIds: string[];
  evidenceIds: string[];
  blindSpotNote: string;
};

/**
 * Mechanic 4 (Wave 2 — Knowledge Fog, Decision Chamber & Narrative Permission):
 * joins epistemic asymmetry (hero / system / viewer), `DecisionModule` options
 * and pressures, `AutopsyModule` anchors and `PermissionModule` (Depiction ≠ Endorsement).
 */
export type DecisionFogMechanic = {
  kind: "decision-fog";
  prompt: string;
  decisionModuleId: string;
  autopsyModuleId?: string;
  permissionModuleId?: string;
  creatorRelationshipModuleId?: string;
  duelRefs?: InvestigationArticleDuelRef[];
  knowledgeLayers: KnowledgeFogLayer[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type BattleAnalogyBoundary = {
  id: string;
  title: string;
  whatHolds: string;
  whereAnalogyBreaks: string;
  evidenceIds?: string[];
  /** References `FilmComparison.sources[].id`. */
  sourceIds?: string[];
};

/**
 * Mechanic 5 (Wave 2 — BATTLE Arena): compares positions from canonical
 * `FilmComparison` across all 7 dimensions with explicit analogy boundaries
 * and zero winner scoring.
 */
export type BattleArenaMechanic = {
  kind: "battle-arena";
  prompt: string;
  comparisonId: string;
  defaultPair: [string, string];
  analogyBoundaries: BattleAnalogyBoundary[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type TheologicalGuardrail = {
  id: string;
  temptation: string;
  correction: string;
  /** Must match entries in `BiblicalSynthesisModule.scriptureRefs`. */
  scriptureRefs: string[];
};

/**
 * Mechanic 6 (Wave 2 — Moral & Biblical Synthesis): integrates canonical
 * `MoralAnalysisModule`, `BiblicalSynthesisModule`, `FinalSynthesisModule`
 * (6 facets) and viewer-mirror `PermissionModule` without flattening theology.
 */
export type MoralSynthesisMechanic = {
  kind: "moral-synthesis";
  prompt: string;
  moralModuleId: string;
  biblicalModuleId: string;
  finalSynthesisModuleId: string;
  permissionModuleId?: string;
  theologicalGuardrails: TheologicalGuardrail[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type InvestigationMechanic =
  | EvidenceTriangulationMechanic
  | CraftTelemetryMechanic
  | RelationshipObservatoryMechanic
  | DecisionFogMechanic
  | BattleArenaMechanic
  | MoralSynthesisMechanic;

export type InvestigationAct = {
  id: string;
  /** Short URL-safe identifier used in `?act=<slug>`. */
  slug: string;
  /** One-based display order; spoiler levels must remain monotone across acts. */
  order: number;
  /** Compact code badge (e.g. "01 / SIRIUS") safe to show even in locked teasers. */
  code: string;
  title: string;
  subtitle: string;
  question: string;
  spoilerLevel: SpoilerLevel;
  sceneIds: string[];
  /** Optional scene whose `lensReadings` supply the 6 analytical lenses without duplication. */
  lensSceneId?: string;
  evidenceIds: string[];
  counterevidenceIds?: string[];
  moduleIds?: string[];
  comparisonId?: string;
  articleLinks?: InvestigationArticleLink[];
  visualRefs?: InvestigationVisualRef[];
  productionContext?: InvestigationProductionRef[];
  measurementRefs?: InvestigationMeasurementLink[];
  hypotheses: InvestigationHypothesis[];
  counterpoints: InvestigationCounterpoint[];
  mechanic: InvestigationMechanic;
};

export type FilmInvestigation = {
  schemaVersion: 1;
  id: string;
  /** Shown on cold entry before any spoiler choice; must stay spoiler-safe. */
  title: string;
  lead: string;
  editorialStanceNote: string;
  acts: InvestigationAct[];
};

/* ------------------------------------------------------------------------- *
 * Server-projected client payload types
 *
 * Every field below is computed server-side for the request's SpoilerLevel.
 * Locked acts expose ONLY `LockedInvestigationActTeaser` so titles, questions,
 * evidence and twists never leak into serialized client props.
 * ------------------------------------------------------------------------- */

/** Matches `IllustrationView` from `src/data/film-illustrations.ts` directly. */
export type InvestigationIllustrationView = {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
  alt: string;
  sources: Array<{ srcSet: string; type: string }>;
};

export type ProjectedEvidenceCard = {
  id: string;
  label: string;
  observation: string;
  sceneId?: string;
  timestampSeconds?: number;
  timecode?: string;
  spoilerLevel: SpoilerLevel;
  basis?: EvidenceReviewBasis;
  dossierAnchorHref: string;
};

export type ProjectedInvestigationScene = {
  id: string;
  sequenceIndex: number;
  /**
   * Already resolved for the reader's level: the record's own name when its
   * label level allows it, a neutral «Сцена 05» otherwise. Consumers print it
   * as-is and must not fall back to the raw label.
   */
  shortLabel: string;
  /** The name is still withheld; `shortLabel` is the neutral stand-in. */
  labelWithheld?: boolean;
  summary?: string;
  startTimestampSeconds: number;
  endTimestampSeconds?: number;
  timecodeRange: string;
  spoilerLevel: SpoilerLevel;
  verificationState: FilmSceneRecord["verificationState"];
};

export type ProjectedSceneLensReading = {
  lens: LensKey;
  text: string;
  spoilerLevel: SpoilerLevel;
  evidence: Array<{ id: string; label: string; timecode?: string }>;
  counterevidence: Array<{ id: string; label: string; timecode?: string }>;
};

export type ProjectedInvestigationVisual =
  | {
      kind: "timeline-still";
      id: string;
      available: true;
      evidenceId: string;
      timestampSeconds: number;
      timecode: string;
      roleLabel: string;
      usageNote: string;
      still: ArticleSceneStill;
    }
  | {
      kind: "timeline-still";
      id: string;
      available: false;
      withheldReason: "stills-disabled";
      evidenceId: string;
      timestampSeconds: number;
      timecode: string;
      roleLabel: string;
      usageNote: string;
    }
  | {
      kind: "illustration";
      id: string;
      assetId: string;
      roleLabel: string;
      caption: string;
      isFilmFrame: false;
      view: InvestigationIllustrationView;
    }
  | {
      kind: "diagram";
      id: string;
      diagramKey: string;
      label: string;
      alt: string;
      provenanceNote: string;
      isFilmFrame: false;
    };

export type ProjectedProductionSource = {
  id: string;
  label: string;
  publisher: string;
  tier: ProductionSourceTier;
  url: string;
  makingAnchorHref: string;
};

export type ProjectedProductionContextItem = {
  claimId: string;
  claimText: string;
  status: ProductionClaimStatus;
  contextNote: string;
  sources: ProjectedProductionSource[];
  makingHref: string;
};

export type ProjectedInvestigationMeasurement = {
  ref: ArticleMeasurementRef;
  label: string;
  interpretiveNote: string;
  view: ArticleMeasurementView;
};

export type ProjectedInvestigationModuleLink = {
  id: string;
  kind: FilmModuleKind;
  heading: string;
  eyebrow?: string;
  spoilerLevel: SpoilerLevel;
  href: string;
};

export type ProjectedInvestigationArticleLink = {
  sectionId: string;
  blockId?: string;
  sectionNumber: number;
  sectionHeading: string;
  label: string;
  relation: InvestigationArticleLink["relation"];
  href: string;
};

export type ProjectedInvestigationCounterpoint = {
  id: string;
  title: string;
  claim: string;
  limit: string;
  evidenceIds: string[];
  counterevidenceIds: string[];
  moduleHref?: string;
};

export type ProjectedInvestigationDuel = {
  id: string;
  articleSectionId: string;
  label: string;
  question: string;
  sides: Array<{
    id: string;
    label: string;
    reading: string;
    evidenceIds: string[];
  }>;
  open: string;
  articleHref: string;
};

export type ProjectedCraftTelemetryMechanic = {
  kind: "craft-telemetry";
  prompt: string;
  craftModuleId: string;
  craftHeading: string;
  craftObservations: CraftModule["observations"];
  pressureAssessments: NonNullable<CraftModule["pressureAssessments"]>;
  environmentFactors: CraftEnvironmentFactor[];
  measurementComparisonPrompt: string;
  synthesisReflection: InvestigationSynthesisReflection;
};

export type ProjectedRelationshipObservatoryMechanic = {
  kind: "relationship-observatory";
  prompt: string;
  relationships: RelationshipModule[];
  characters: CharactersModule["characters"];
  duels: ProjectedInvestigationDuel[];
  perspectiveLensPrompt: string;
  synthesisReflection: InvestigationSynthesisReflection;
};

export type ProjectedDecisionFogMechanic = {
  kind: "decision-fog";
  prompt: string;
  decision: DecisionModule | null;
  autopsy: AutopsyModule | null;
  permissions: PermissionModule["assessments"];
  creatorRelationship: RelationshipModule | null;
  duels: ProjectedInvestigationDuel[];
  knowledgeLayers: KnowledgeFogLayer[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type ProjectedBattleArenaMechanic = {
  kind: "battle-arena";
  prompt: string;
  comparison: FilmComparison | null;
  defaultPair: [string, string];
  analogyBoundaries: BattleAnalogyBoundary[];
  synthesisReflection: InvestigationSynthesisReflection;
};

export type ProjectedMoralSynthesisMechanic = {
  kind: "moral-synthesis";
  prompt: string;
  moralAnalysis: MoralAnalysisModule | null;
  biblicalSynthesis: BiblicalSynthesisModule | null;
  finalSynthesis: FinalSynthesisModule | null;
  viewerPermissions: PermissionModule["assessments"];
  theologicalGuardrails: TheologicalGuardrail[];
  synthesisReflection: InvestigationSynthesisReflection;
};

/**
 * Discriminated union returned inside `ProjectedInvestigationAct.mechanic`.
 * Wave 1 `evidence-triangulation` keeps its exact shape for backward compatibility;
 * Wave 2 mechanics carry server-projected, spoiler-filtered canonical modules.
 */
export type ProjectedInvestigationMechanic =
  | EvidenceTriangulationMechanic
  | ProjectedCraftTelemetryMechanic
  | ProjectedRelationshipObservatoryMechanic
  | ProjectedDecisionFogMechanic
  | ProjectedBattleArenaMechanic
  | ProjectedMoralSynthesisMechanic;

export function isEvidenceTriangulationMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is EvidenceTriangulationMechanic {
  return mechanic.kind === "evidence-triangulation";
}

export function isCraftTelemetryMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is ProjectedCraftTelemetryMechanic {
  return mechanic.kind === "craft-telemetry";
}

export function isRelationshipObservatoryMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is ProjectedRelationshipObservatoryMechanic {
  return mechanic.kind === "relationship-observatory";
}

export function isDecisionFogMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is ProjectedDecisionFogMechanic {
  return mechanic.kind === "decision-fog";
}

export function isBattleArenaMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is ProjectedBattleArenaMechanic {
  return mechanic.kind === "battle-arena";
}

export function isMoralSynthesisMechanic(
  mechanic: ProjectedInvestigationMechanic,
): mechanic is ProjectedMoralSynthesisMechanic {
  return mechanic.kind === "moral-synthesis";
}

/** Deliberately minimal: reveals no title, premise, scene or twist of a locked act. */
export type LockedInvestigationActTeaser = {
  id: string;
  slug: string;
  order: number;
  code: string;
  requiredSpoilerLevel: SpoilerLevel;
  unlockHref: string;
};

export type ProjectedInvestigationAct = {
  id: string;
  slug: string;
  order: number;
  code: string;
  title: string;
  subtitle: string;
  question: string;
  spoilerLevel: SpoilerLevel;
  scenes: ProjectedInvestigationScene[];
  lensReadings: ProjectedSceneLensReading[];
  evidence: ProjectedEvidenceCard[];
  counterevidence: ProjectedEvidenceCard[];
  modules: ProjectedInvestigationModuleLink[];
  articleLinks: ProjectedInvestigationArticleLink[];
  visuals: ProjectedInvestigationVisual[];
  productionContext: ProjectedProductionContextItem[];
  measurements: ProjectedInvestigationMeasurement[];
  hypotheses: InvestigationHypothesis[];
  counterpoints: ProjectedInvestigationCounterpoint[];
  mechanic: ProjectedInvestigationMechanic;
};

export type InvestigationContextNavigation = {
  articleHref: string;
  diveHref: string;
  dossierHref: string;
  makingHref?: string;
  catalogueHref: string;
  spoilerLevelLinks: Record<SpoilerLevel, string>;
};

export type RequestedActStatus = "default" | "active" | "locked" | "unknown";

export type ProjectedFilmInvestigation = {
  schemaVersion: 1;
  id: string;
  filmSlug: string;
  filmTitle: string;
  filmStatus: FilmPackage["film"]["status"];
  spoilerLevel: SpoilerLevel;
  stillsEnabled: boolean;
  title: string;
  lead: string;
  editorialStanceNote: string;
  totalActCount: number;
  activeActSlug: string | null;
  requestedActStatus: RequestedActStatus;
  lockedRequest?: LockedInvestigationActTeaser;
  visibleActs: ProjectedInvestigationAct[];
  lockedActs: LockedInvestigationActTeaser[];
  contextNavigation: InvestigationContextNavigation;
};

export type InvestigationProjectionOptions = {
  /** Requested `?act=<slug>` query value. */
  requestedActSlug?: string | string[] | null;
  /** Mirrors site film-still availability (Decision #43). Defaults to false (fail-closed). */
  stills?: boolean;
  /** Optional production dossier for this film. */
  productionDossier?: ProductionDossier;
  /** Resolves measurement spoiler/span metadata so projection enforces scene ceilings. */
  resolveMeasurementMetadata?: (ref: ArticleMeasurementRef) => ArticleMeasurementMetadata | undefined;
  /** Resolves formatted measurement presentation rows. */
  resolveMeasurementView?: (ref: ArticleMeasurementRef) => ArticleMeasurementView | undefined;
  /** Resolves original illustration assets. */
  resolveIllustrationView?: (assetId: string) => InvestigationIllustrationView | undefined;
};

/* ------------------------------------------------------------------------- *
 * URL and context helpers
 * ------------------------------------------------------------------------- */

export function parseInvestigationActSlug(
  value: string | string[] | undefined | null,
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed) ? trimmed : undefined;
}

export function withInvestigationQuery(
  pathname: string,
  level: SpoilerLevel,
  actSlug?: string,
): string {
  const hashIndex = pathname.indexOf("#");
  const hash = hashIndex === -1 ? "" : pathname.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? pathname : pathname.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const path = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1));
  params.delete(INVESTIGATION_ACT_QUERY_KEY);
  const safeAct = parseInvestigationActSlug(actSlug);
  if (safeAct) params.set(INVESTIGATION_ACT_QUERY_KEY, safeAct);
  const query = params.toString();
  const base = `${path}${query ? `?${query}` : ""}${hash}`;
  return withSpoilerQuery(base, level);
}

export function buildInvestigationContextNavigation(
  filmSlug: string,
  spoilerLevel: SpoilerLevel,
  options: { activeActSlug?: string | null; hasProductionDossier?: boolean } = {},
): InvestigationContextNavigation {
  const articleBase = `/films/${filmSlug}`;
  const diveBase = `/films/${filmSlug}/dive`;
  const actSlug = options.activeActSlug ?? undefined;
  const spoilerLevelLinks = Object.fromEntries(
    SPOILER_LEVELS.map((level) => [level, withInvestigationQuery(diveBase, level, actSlug)]),
  ) as Record<SpoilerLevel, string>;

  return {
    articleHref: withSpoilerQuery(articleBase, spoilerLevel),
    diveHref: withInvestigationQuery(diveBase, spoilerLevel, actSlug),
    dossierHref: withSpoilerQuery(`${articleBase}#film-evidence-appendix`, spoilerLevel),
    makingHref: options.hasProductionDossier ? `/films/${filmSlug}/making` : undefined,
    catalogueHref: "/#films",
    spoilerLevelLinks,
  };
}

/* ------------------------------------------------------------------------- *
 * Server-side spoiler projection
 * ------------------------------------------------------------------------- */

function formatSceneRange(scene: FilmSceneRecord): string {
  const start = formatTimecode(scene.startTimestampSeconds);
  if (scene.endTimestampSeconds === undefined) return `${start}+`;
  return `${start}–${formatTimecode(scene.endTimestampSeconds)}`;
}

function toEvidenceCard(filmSlug: string, record: EvidenceRecord, spoilerLevel: SpoilerLevel): ProjectedEvidenceCard {
  return {
    id: record.id,
    label: record.label,
    observation: record.observation,
    sceneId: record.sceneId,
    timestampSeconds: record.timestampSeconds,
    timecode: record.timestampSeconds !== undefined ? formatTimecode(record.timestampSeconds) : record.timestamp,
    spoilerLevel: record.spoilerLevel,
    basis: record.basis,
    dossierAnchorHref: withSpoilerQuery(`/films/${filmSlug}#evidence-${record.id}`, spoilerLevel),
  };
}

function measurementAllowedAtLevel(
  metadata: ArticleMeasurementMetadata | undefined,
  scenes: readonly FilmSceneRecord[],
  level: SpoilerLevel,
): boolean {
  if (!metadata || !canRevealSpoiler(level, metadata.spoilerLevel)) return false;
  if (metadata.context.kind === "aggregate") return true;
  const { from, to } = metadata.context;
  const intersected = scenes
    .filter(
      (scene) =>
        scene.endTimestampSeconds !== undefined &&
        scene.startTimestampSeconds < to &&
        scene.endTimestampSeconds > from,
    )
    .sort((a, b) => a.startTimestampSeconds - b.startTimestampSeconds);
  let coveredUntil = from;
  for (const scene of intersected) {
    if (scene.startTimestampSeconds > coveredUntil + 1e-6) return false;
    coveredUntil = Math.max(coveredUntil, scene.endTimestampSeconds ?? coveredUntil);
    if (!canRevealSpoiler(level, scene.spoilerLevel)) return false;
  }
  return coveredUntil + 1e-6 >= to;
}

type MechanicProjectionContext = {
  filmPackage: FilmPackage;
  spoilerLevel: SpoilerLevel;
  articleBase: string;
  visibleEvidenceIds: ReadonlySet<string>;
  visibleModulesById: ReadonlyMap<string, FilmModule>;
  visibleArticleSectionsById: ReadonlyMap<string, { id: string; blocks: ArticleBlock[] }>;
};

function projectDuels(
  duelRefs: readonly InvestigationArticleDuelRef[] | undefined,
  ctx: MechanicProjectionContext,
): ProjectedInvestigationDuel[] {
  if (!duelRefs?.length) return [];
  return duelRefs.flatMap((ref) => {
    const section = ctx.visibleArticleSectionsById.get(ref.articleSectionId);
    if (!section) return [];
    const block = section.blocks.find(
      (candidate): candidate is Extract<ArticleBlock, { kind: "duel" }> =>
        candidate.kind === "duel" && candidate.id === ref.blockId,
    );
    if (!block) return [];
    return [
      {
        id: block.id,
        articleSectionId: section.id,
        label: block.label,
        question: block.question,
        sides: block.sides.map((side) => ({
          id: side.id,
          label: side.label,
          reading: side.reading,
          evidenceIds: side.evidenceIds.filter((id) => ctx.visibleEvidenceIds.has(id)),
        })),
        open: block.open,
        articleHref: withSpoilerQuery(`${ctx.articleBase}#${block.id}`, ctx.spoilerLevel),
      },
    ];
  });
}

function projectModuleByKind<K extends FilmModuleKind>(
  ctx: MechanicProjectionContext,
  moduleId: string | undefined,
  kind: K,
): Extract<FilmModule, { kind: K }> | null {
  if (!moduleId) return null;
  const visible = ctx.visibleModulesById.get(moduleId);
  if (visible && visible.kind === kind) return visible as Extract<FilmModule, { kind: K }>;
  // Fallback through `projectFilmModule` in case a module was filtered cleanly.
  const raw = ctx.filmPackage.modules.find((candidate) => candidate.id === moduleId && candidate.kind === kind);
  if (!raw) return null;
  const projected = projectFilmModule(raw, ctx.spoilerLevel);
  return projected && projected.kind === kind ? (projected as Extract<FilmModule, { kind: K }>) : null;
}

function projectMechanicForSpoilerLevel(
  mechanic: InvestigationMechanic,
  ctx: MechanicProjectionContext,
): ProjectedInvestigationMechanic {
  switch (mechanic.kind) {
    case "evidence-triangulation":
      return {
        ...mechanic,
        sceneContextEvidenceIds: mechanic.sceneContextEvidenceIds.filter((id) => ctx.visibleEvidenceIds.has(id)),
        channels: mechanic.channels.map((channel) => ({
          ...channel,
          evidenceIds: channel.evidenceIds?.filter((id) => ctx.visibleEvidenceIds.has(id)),
        })),
        classificationCards: mechanic.classificationCards.map((card) => ({
          ...card,
          evidenceIds: card.evidenceIds?.filter((id) => ctx.visibleEvidenceIds.has(id)),
        })),
      };

    case "craft-telemetry": {
      const craft = projectModuleByKind(ctx, mechanic.craftModuleId, "craft");
      const focusedSet = new Set(mechanic.craftObservationIds);
      const craftObservations = (craft?.observations ?? []).filter((obs) => focusedSet.has(obs.id));
      return {
        kind: "craft-telemetry",
        prompt: mechanic.prompt,
        craftModuleId: mechanic.craftModuleId,
        craftHeading: craft?.heading ?? "",
        craftObservations,
        pressureAssessments: craft?.pressureAssessments ?? [],
        environmentFactors: mechanic.environmentFactors.map((factor) => ({
          ...factor,
          evidenceIds: factor.evidenceIds.filter((id) => ctx.visibleEvidenceIds.has(id)),
        })),
        measurementComparisonPrompt: mechanic.measurementComparisonPrompt,
        synthesisReflection: mechanic.synthesisReflection,
      };
    }

    case "relationship-observatory": {
      const relationships = mechanic.relationshipModuleIds.flatMap((id) => {
        const mod = projectModuleByKind(ctx, id, "relationship");
        return mod ? [mod] : [];
      });
      const wantedCharacters = new Set(mechanic.characterIds);
      const characters = ctx.filmPackage.modules
        .filter((mod): mod is CharactersModule => mod.kind === "characters")
        .flatMap((mod) => {
          const projected = projectFilmModule(mod, ctx.spoilerLevel);
          return projected && projected.kind === "characters" ? projected.characters : [];
        })
        .filter((character) => wantedCharacters.has(character.id));
      return {
        kind: "relationship-observatory",
        prompt: mechanic.prompt,
        relationships,
        characters,
        duels: projectDuels(mechanic.duelRefs, ctx),
        perspectiveLensPrompt: mechanic.perspectiveLensPrompt,
        synthesisReflection: mechanic.synthesisReflection,
      };
    }

    case "decision-fog": {
      const decision = projectModuleByKind(ctx, mechanic.decisionModuleId, "decision");
      const autopsy = projectModuleByKind(ctx, mechanic.autopsyModuleId, "autopsy");
      const permission = projectModuleByKind(ctx, mechanic.permissionModuleId, "permission");
      const creatorRelationship = projectModuleByKind(
        ctx,
        mechanic.creatorRelationshipModuleId,
        "relationship",
      );
      const visibleFactIds = new Set((decision?.facts ?? []).map((fact) => fact.id));
      return {
        kind: "decision-fog",
        prompt: mechanic.prompt,
        decision,
        autopsy,
        permissions: permission?.assessments ?? [],
        creatorRelationship,
        duels: projectDuels(mechanic.duelRefs, ctx),
        knowledgeLayers: mechanic.knowledgeLayers.map((layer) => ({
          ...layer,
          factIds: layer.factIds.filter((id) => visibleFactIds.has(id)),
          evidenceIds: layer.evidenceIds.filter((id) => ctx.visibleEvidenceIds.has(id)),
        })),
        synthesisReflection: mechanic.synthesisReflection,
      };
    }

    case "battle-arena": {
      const rawComparison =
        ctx.filmPackage.comparison?.id === mechanic.comparisonId ? ctx.filmPackage.comparison : undefined;
      const comparison = projectFilmComparison(rawComparison, ctx.spoilerLevel);
      const visibleSourceIds = new Set((comparison?.sources ?? []).map((source) => source.id));
      return {
        kind: "battle-arena",
        prompt: mechanic.prompt,
        comparison,
        defaultPair: mechanic.defaultPair,
        analogyBoundaries: mechanic.analogyBoundaries.map((boundary) => ({
          ...boundary,
          evidenceIds: boundary.evidenceIds?.filter((id) => ctx.visibleEvidenceIds.has(id)),
          sourceIds: boundary.sourceIds?.filter((id) => visibleSourceIds.has(id)),
        })),
        synthesisReflection: mechanic.synthesisReflection,
      };
    }

    case "moral-synthesis": {
      const moralAnalysis = projectModuleByKind(ctx, mechanic.moralModuleId, "moral-analysis");
      const biblicalSynthesis = projectModuleByKind(ctx, mechanic.biblicalModuleId, "biblical-synthesis");
      const finalSynthesis = projectModuleByKind(ctx, mechanic.finalSynthesisModuleId, "final-synthesis");
      const permission = projectModuleByKind(ctx, mechanic.permissionModuleId, "permission");
      return {
        kind: "moral-synthesis",
        prompt: mechanic.prompt,
        moralAnalysis,
        biblicalSynthesis,
        finalSynthesis,
        viewerPermissions: permission?.assessments ?? [],
        theologicalGuardrails: mechanic.theologicalGuardrails,
        synthesisReflection: mechanic.synthesisReflection,
      };
    }
  }
}

/**
 * Projects `FilmPackage.investigation` for a single request's spoiler level.
 * Runs server-side so protected acts, scenes, evidence, stills, modules,
 * comparisons and production facts never enter serialized client props before
 * explicit consent.
 */
export function projectFilmInvestigation(
  filmPackage: FilmPackage,
  spoilerLevel: SpoilerLevel,
  options: InvestigationProjectionOptions = {},
): ProjectedFilmInvestigation | null {
  const investigation = filmPackage.investigation;
  if (!investigation) return null;

  const filmSlug = filmPackage.film.slug;
  const stillsEnabled = options.stills === true;
  const diveBase = `/films/${filmSlug}/dive`;
  const articleBase = `/films/${filmSlug}`;

  const allScenes = filmPackage.scenes ?? [];
  const visibleScenesById = new Map(
    allScenes
      .filter((scene) => canRevealSpoiler(spoilerLevel, scene.spoilerLevel))
      .map((scene) => [scene.id, scene]),
  );

  const visibleEvidenceById = new Map(
    (filmPackage.evidence ?? [])
      .filter((record) => canRevealSpoiler(spoilerLevel, record.spoilerLevel))
      .map((record) => [record.id, record]),
  );
  const visibleEvidenceIdSet = new Set(visibleEvidenceById.keys());

  const visibleModulesById = new Map(
    projectFilmModules(filmPackage.modules, spoilerLevel).map((filmModule) => [filmModule.id, filmModule]),
  );

  const articleWithStills = filmPackage.article
    ? projectArticleSections(filmPackage.article, spoilerLevel, { stills: true }).visibleSections
    : [];
  const visibleArticleSectionsById = new Map(articleWithStills.map((section) => [section.id, section]));

  const dossierClaimsById = new Map(
    (options.productionDossier?.claims ?? []).map((claim) => [claim.id, claim]),
  );
  const dossierSourcesById = new Map(
    (options.productionDossier?.sources ?? []).map((source) => [source.id, source]),
  );

  const mechanicCtx: MechanicProjectionContext = {
    filmPackage,
    spoilerLevel,
    articleBase,
    visibleEvidenceIds: visibleEvidenceIdSet,
    visibleModulesById,
    visibleArticleSectionsById,
  };

  const visibleActs: ProjectedInvestigationAct[] = [];
  const lockedActs: LockedInvestigationActTeaser[] = [];

  for (const act of investigation.acts) {
    if (!canRevealSpoiler(spoilerLevel, act.spoilerLevel)) {
      lockedActs.push({
        id: act.id,
        slug: act.slug,
        order: act.order,
        code: act.code,
        requiredSpoilerLevel: act.spoilerLevel,
        unlockHref: withInvestigationQuery(diveBase, act.spoilerLevel, act.slug),
      });
      continue;
    }

    const projectedScenes: ProjectedInvestigationScene[] = act.sceneIds.flatMap((sceneId) => {
      const scene = visibleScenesById.get(sceneId);
      if (!scene) return [];
      const label = readableSceneLabel(scene, spoilerLevel);
      return [
        {
          id: scene.id,
          sequenceIndex: scene.sequenceIndex,
          shortLabel: label ?? withheldSceneLabel(scene),
          labelWithheld: label === undefined || undefined,
          // The summary answers the same question the name does — «what happens
          // here» — and «Флешбэк гибели отца» is not a note about staging. It is
          // withheld together with the name, never printed under a neutral one.
          summary: label === undefined ? undefined : scene.summary,
          startTimestampSeconds: scene.startTimestampSeconds,
          endTimestampSeconds: scene.endTimestampSeconds,
          timecodeRange: formatSceneRange(scene),
          spoilerLevel: scene.spoilerLevel,
          verificationState: scene.verificationState,
        },
      ];
    });

    const lensScene = act.lensSceneId ? visibleScenesById.get(act.lensSceneId) : undefined;
    const lensReadings: ProjectedSceneLensReading[] = (lensScene?.lensReadings ?? []).flatMap((reading) => {
      if (!canRevealSpoiler(spoilerLevel, reading.spoilerLevel)) return [];
      const evidence = reading.support.evidenceIds.flatMap((id) => {
        const record = visibleEvidenceById.get(id);
        return record
          ? [
              {
                id: record.id,
                label: record.label,
                timecode:
                  record.timestampSeconds !== undefined
                    ? formatTimecode(record.timestampSeconds)
                    : record.timestamp,
              },
            ]
          : [];
      });
      const counterevidence = (reading.support.counterevidenceIds ?? []).flatMap((id) => {
        const record = visibleEvidenceById.get(id);
        return record
          ? [
              {
                id: record.id,
                label: record.label,
                timecode:
                  record.timestampSeconds !== undefined
                    ? formatTimecode(record.timestampSeconds)
                    : record.timestamp,
              },
            ]
          : [];
      });
      // Fail closed if any required support record was withheld.
      if (evidence.length !== reading.support.evidenceIds.length || evidence.length === 0) return [];
      return [
        {
          lens: reading.lens,
          text: reading.text,
          spoilerLevel: reading.spoilerLevel,
          evidence,
          counterevidence,
        },
      ];
    });

    const projectedEvidence: ProjectedEvidenceCard[] = act.evidenceIds.flatMap((id) => {
      const record = visibleEvidenceById.get(id);
      return record ? [toEvidenceCard(filmSlug, record, spoilerLevel)] : [];
    });

    const projectedCounterevidence: ProjectedEvidenceCard[] = (act.counterevidenceIds ?? []).flatMap((id) => {
      const record = visibleEvidenceById.get(id);
      return record ? [toEvidenceCard(filmSlug, record, spoilerLevel)] : [];
    });

    const projectedModules: ProjectedInvestigationModuleLink[] = (act.moduleIds ?? []).flatMap((id) => {
      const filmModule = visibleModulesById.get(id);
      if (!filmModule) return [];
      return [
        {
          id: filmModule.id,
          kind: filmModule.kind,
          heading: filmModule.heading,
          eyebrow: filmModule.eyebrow,
          spoilerLevel: filmModule.spoilerLevel,
          href: withSpoilerQuery(`${articleBase}#${filmModule.id}`, spoilerLevel),
        },
      ];
    });

    const projectedArticleLinks: ProjectedInvestigationArticleLink[] = (act.articleLinks ?? []).flatMap((link) => {
      const section = visibleArticleSectionsById.get(link.sectionId);
      if (!section) return [];
      const anchor = link.blockId ?? link.sectionId;
      return [
        {
          sectionId: link.sectionId,
          blockId: link.blockId,
          sectionNumber: section.number,
          sectionHeading: section.heading,
          label: link.label,
          relation: link.relation,
          href: withSpoilerQuery(`${articleBase}#${anchor}`, spoilerLevel),
        },
      ];
    });

    const projectedVisuals: ProjectedInvestigationVisual[] = (act.visualRefs ?? []).flatMap<ProjectedInvestigationVisual>(
      (visual) => {
        if (visual.kind === "diagram") {
          return [
            {
              kind: "diagram" as const,
              id: visual.id,
              diagramKey: visual.diagramKey,
              label: visual.label,
              alt: visual.alt,
              provenanceNote: visual.provenanceNote,
              isFilmFrame: false as const,
            },
          ];
        }
        if (visual.kind === "illustration") {
          if (!canRevealSpoiler(spoilerLevel, visual.spoilerLevel)) return [];
          const view = options.resolveIllustrationView?.(visual.assetId);
          if (!view) return [];
          return [
            {
              kind: "illustration" as const,
              id: visual.id,
              assetId: visual.assetId,
              roleLabel: visual.roleLabel,
              caption: visual.caption,
              isFilmFrame: false as const,
              view,
            },
          ];
        }
        const section = visibleArticleSectionsById.get(visual.articleSectionId);
        if (!section) return [];
        const timelineItem = section.blocks
          .flatMap((block) => (block.kind === "timeline" ? block.items : []))
          .find((item) => item.id === visual.timelineItemId);
        if (!timelineItem || !timelineItem.still) return [];
        if (!visibleEvidenceIdSet.has(timelineItem.evidenceId)) return [];
        if (!stillsEnabled) {
          return [
            {
              kind: "timeline-still" as const,
              id: visual.id,
              available: false as const,
              withheldReason: "stills-disabled" as const,
              evidenceId: timelineItem.evidenceId,
              timestampSeconds: timelineItem.timestampSeconds,
              timecode: formatTimecode(timelineItem.timestampSeconds),
              roleLabel: visual.roleLabel,
              usageNote: visual.usageNote,
            },
          ];
        }
        return [
          {
            kind: "timeline-still" as const,
            id: visual.id,
            available: true as const,
            evidenceId: timelineItem.evidenceId,
            timestampSeconds: timelineItem.timestampSeconds,
            timecode: formatTimecode(timelineItem.timestampSeconds),
            roleLabel: visual.roleLabel,
            usageNote: visual.usageNote,
            still: timelineItem.still,
          },
        ];
      },
    );

    const projectedProductionContext: ProjectedProductionContextItem[] = (act.productionContext ?? []).flatMap(
      (item) => {
        if (!canRevealSpoiler(spoilerLevel, item.spoilerLevel)) return [];
        const claim = dossierClaimsById.get(item.claimId);
        if (!claim) return [];
        const sources: ProjectedProductionSource[] = claim.sourceIds.flatMap((sourceId) => {
          const source = dossierSourcesById.get(sourceId);
          if (!source) return [];
          return [
            {
              id: source.id,
              label: source.label,
              publisher: source.publisher,
              tier: source.tier,
              url: source.url,
              makingAnchorHref: `/films/${filmSlug}/making#source-${source.id}`,
            },
          ];
        });
        return [
          {
            claimId: claim.id,
            claimText: claim.text,
            status: claim.status,
            contextNote: item.contextNote,
            sources,
            makingHref: `/films/${filmSlug}/making`,
          },
        ];
      },
    );

    const projectedMeasurements: ProjectedInvestigationMeasurement[] = (act.measurementRefs ?? []).flatMap((item) => {
      if (!options.resolveMeasurementMetadata || !options.resolveMeasurementView) return [];
      const metadata = options.resolveMeasurementMetadata(item.ref);
      if (!measurementAllowedAtLevel(metadata, allScenes, spoilerLevel)) return [];
      const view = options.resolveMeasurementView(item.ref);
      if (!view) return [];
      return [
        {
          ref: item.ref,
          label: item.label,
          interpretiveNote: item.interpretiveNote,
          view,
        },
      ];
    });

    const projectedCounterpoints: ProjectedInvestigationCounterpoint[] = act.counterpoints.map((counterpoint) => {
      const evidenceIds = (counterpoint.support?.evidenceIds ?? []).filter((id) => visibleEvidenceIdSet.has(id));
      const counterevidenceIds = (counterpoint.support?.counterevidenceIds ?? []).filter((id) =>
        visibleEvidenceIdSet.has(id),
      );
      const moduleRef = counterpoint.moduleId ? visibleModulesById.get(counterpoint.moduleId) : undefined;
      return {
        id: counterpoint.id,
        title: counterpoint.title,
        claim: counterpoint.claim,
        limit: counterpoint.limit,
        evidenceIds,
        counterevidenceIds,
        moduleHref: moduleRef ? withSpoilerQuery(`${articleBase}#${moduleRef.id}`, spoilerLevel) : undefined,
      };
    });

    visibleActs.push({
      id: act.id,
      slug: act.slug,
      order: act.order,
      code: act.code,
      title: act.title,
      subtitle: act.subtitle,
      question: act.question,
      spoilerLevel: act.spoilerLevel,
      scenes: projectedScenes,
      lensReadings,
      evidence: projectedEvidence,
      counterevidence: projectedCounterevidence,
      modules: projectedModules,
      articleLinks: projectedArticleLinks,
      visuals: projectedVisuals,
      productionContext: projectedProductionContext,
      measurements: projectedMeasurements,
      hypotheses: act.hypotheses,
      counterpoints: projectedCounterpoints,
      mechanic: projectMechanicForSpoilerLevel(act.mechanic, mechanicCtx),
    });
  }

  const parsedRequest = parseInvestigationActSlug(options.requestedActSlug);
  let activeActSlug: string | null = visibleActs[0]?.slug ?? null;
  let requestedActStatus: RequestedActStatus = "default";
  let lockedRequest: LockedInvestigationActTeaser | undefined;

  if (parsedRequest) {
    const visibleMatch = visibleActs.find((act) => act.slug === parsedRequest);
    if (visibleMatch) {
      activeActSlug = visibleMatch.slug;
      requestedActStatus = "active";
    } else {
      const lockedMatch = lockedActs.find((act) => act.slug === parsedRequest);
      if (lockedMatch) {
        requestedActStatus = "locked";
        lockedRequest = lockedMatch;
      } else {
        requestedActStatus = "unknown";
      }
    }
  }

  return {
    schemaVersion: 1,
    id: investigation.id,
    filmSlug,
    filmTitle: filmPackage.film.title,
    filmStatus: filmPackage.film.status,
    spoilerLevel,
    stillsEnabled,
    title: investigation.title,
    lead: investigation.lead,
    editorialStanceNote: investigation.editorialStanceNote,
    totalActCount: investigation.acts.length,
    activeActSlug,
    requestedActStatus,
    lockedRequest,
    visibleActs,
    lockedActs,
    contextNavigation: buildInvestigationContextNavigation(filmSlug, spoilerLevel, {
      activeActSlug,
      hasProductionDossier: Boolean(options.productionDossier),
    }),
  };
}

/**
 * Bidirectional article → investigation link, derived strictly from visible acts
 * at the active spoiler level. Enables contextual jumps from article chapters
 * into the matching interactive act without film-specific hardcoding.
 */
export type ProjectedInvestigationSectionAnchor = {
  actId: string;
  actSlug: string;
  actCode: string;
  actTitle: string;
  actSpoilerLevel: SpoilerLevel;
  relation: InvestigationArticleLink["relation"];
  href: string;
};

/**
 * Lightweight spoiler-safe summary of a film's investigation for the unified
 * film reading route (`/films/[slug]`) and film cards. Replaces ad-hoc
 * `filmSlug === "the-truman-show"` branching in `article-view.tsx`.
 */
export type ProjectedInvestigationEntry = {
  filmSlug: string;
  investigationId: string;
  title: string;
  lead: string;
  spoilerLevel: SpoilerLevel;
  totalActCount: number;
  unlockedActCount: number;
  lockedActCount: number;
  entryHref: string;
  firstVisibleAct?: {
    id: string;
    slug: string;
    code: string;
    title: string;
    spoilerLevel: SpoilerLevel;
    href: string;
  };
  nextLockedAct?: LockedInvestigationActTeaser;
  /** Visible articleSectionId -> matching visible investigation act jumps. */
  sectionAnchors: Record<string, ProjectedInvestigationSectionAnchor[]>;
};

export function projectFilmInvestigationEntry(
  filmPackage: FilmPackage,
  spoilerLevel: SpoilerLevel,
): ProjectedInvestigationEntry | null {
  const investigation = filmPackage.investigation;
  if (!investigation) return null;

  const filmSlug = filmPackage.film.slug;
  const diveBase = `/films/${filmSlug}/dive`;
  const visibleSectionIds = new Set(
    filmPackage.article
      ? projectArticleSections(filmPackage.article, spoilerLevel, { stills: false }).visibleSections.map(
          (section) => section.id,
        )
      : [],
  );

  const visibleActs: InvestigationAct[] = [];
  const lockedActs: LockedInvestigationActTeaser[] = [];

  for (const act of investigation.acts) {
    if (canRevealSpoiler(spoilerLevel, act.spoilerLevel)) {
      visibleActs.push(act);
    } else {
      lockedActs.push({
        id: act.id,
        slug: act.slug,
        order: act.order,
        code: act.code,
        requiredSpoilerLevel: act.spoilerLevel,
        unlockHref: withInvestigationQuery(diveBase, act.spoilerLevel, act.slug),
      });
    }
  }

  const sectionAnchors: Record<string, ProjectedInvestigationSectionAnchor[]> = {};
  for (const act of visibleActs) {
    const seenSectionsForAct = new Set<string>();
    for (const link of act.articleLinks ?? []) {
      if (!visibleSectionIds.has(link.sectionId) || seenSectionsForAct.has(link.sectionId)) continue;
      seenSectionsForAct.add(link.sectionId);
      const list = sectionAnchors[link.sectionId] ?? [];
      list.push({
        actId: act.id,
        actSlug: act.slug,
        actCode: act.code,
        actTitle: act.title,
        actSpoilerLevel: act.spoilerLevel,
        relation: link.relation,
        href: withInvestigationQuery(diveBase, spoilerLevel, act.slug),
      });
      sectionAnchors[link.sectionId] = list;
    }
  }

  const firstAct = visibleActs[0];
  return {
    filmSlug,
    investigationId: investigation.id,
    title: investigation.title,
    lead: investigation.lead,
    spoilerLevel,
    totalActCount: investigation.acts.length,
    unlockedActCount: visibleActs.length,
    lockedActCount: lockedActs.length,
    entryHref: withInvestigationQuery(diveBase, spoilerLevel, firstAct?.slug),
    firstVisibleAct: firstAct
      ? {
          id: firstAct.id,
          slug: firstAct.slug,
          code: firstAct.code,
          title: firstAct.title,
          spoilerLevel: firstAct.spoilerLevel,
          href: withInvestigationQuery(diveBase, spoilerLevel, firstAct.slug),
        }
      : undefined,
    nextLockedAct: lockedActs[0],
    sectionAnchors,
  };
}

