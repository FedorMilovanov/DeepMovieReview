import type { LensKey } from "@/lib/content";
import type { ArticleMeasurementView } from "@/lib/film-article";
import { projectArticleSections } from "@/lib/film-article";
import { projectFilmModules } from "@/lib/film-module-projection";
import type {
  ArticleMeasurementMetadata,
  ArticleMeasurementRef,
  ArticleSceneStill,
  ClaimSupport,
  EvidenceRecord,
  EvidenceReviewBasis,
  FilmModuleKind,
  FilmPackage,
  FilmSceneRecord,
} from "@/lib/film-package";
import type {
  ProductionClaimStatus,
  ProductionDossier,
  ProductionSourceTier,
} from "@/lib/production-dossier";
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
 * illustrations or production claims — it links to them by stable ID so one
 * validator (`film-investigation-integrity.ts`) and one server projection
 * (`projectFilmInvestigation`) govern every route and UI engine (including
 * `FilmQuestEngine` / `/films/[slug]/dive`).
 * ------------------------------------------------------------------------- */

export const INVESTIGATION_ACT_QUERY_KEY = "act";

export type InvestigationEpistemicKind = "OBSERVATION" | "REPORT" | "HYPOTHESIS";
export type InvestigationChannelKind = "OBSERVATION" | "REPORT" | "INDEPENDENCE_TEST";

export type InvestigationArticleLink = {
  sectionId: string;
  blockId?: string;
  label: string;
  relation: "context" | "deep-read" | "evidence-source";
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
 * Wave 1 reference mechanic (SIRIUS): separates observable screen facts,
 * in-world reports, hypotheses, six analytical lenses and verification limits.
 */
export type EvidenceTriangulationMechanic = {
  kind: "evidence-triangulation";
  prompt: string;
  /** Surrounding spoiler-safe evidence records that anchor the scene's context. */
  sceneContextEvidenceIds: string[];
  channels: EvidenceTriangulationChannel[];
  classificationCards: EpistemicClassificationCard[];
  synthesisReflection: {
    heading: string;
    coreQuestion: string;
    epistemicTakeaways: string[];
    /** Required open tension — never collapses into a single quiz verdict. */
    openTension: string;
  };
};

/**
 * Discriminated union of investigation mechanics.
 * Wave 1 implements `evidence-triangulation`; Wave 2+ extends this union with
 * craft telemetry, relationship observatory, knowledge fog, battle arena and
 * moral/biblical synthesis without changing the outer envelope or state schema.
 */
export type InvestigationMechanic = EvidenceTriangulationMechanic;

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
  shortLabel: string;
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
  mechanic: InvestigationMechanic;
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

function projectMechanicForSpoilerLevel(
  mechanic: InvestigationMechanic,
  visibleEvidenceIds: ReadonlySet<string>,
): InvestigationMechanic {
  switch (mechanic.kind) {
    case "evidence-triangulation":
      return {
        ...mechanic,
        sceneContextEvidenceIds: mechanic.sceneContextEvidenceIds.filter((id) => visibleEvidenceIds.has(id)),
        channels: mechanic.channels.map((channel) => ({
          ...channel,
          evidenceIds: channel.evidenceIds?.filter((id) => visibleEvidenceIds.has(id)),
        })),
        classificationCards: mechanic.classificationCards.map((card) => ({
          ...card,
          evidenceIds: card.evidenceIds?.filter((id) => visibleEvidenceIds.has(id)),
        })),
      };
  }
}

/**
 * Projects `FilmPackage.investigation` for a single request's spoiler level.
 * Runs server-side so protected acts, scenes, evidence, stills and production
 * facts never enter serialized client props before explicit consent.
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
      return [
        {
          id: scene.id,
          sequenceIndex: scene.sequenceIndex,
          shortLabel: scene.shortLabel,
          summary: scene.summary,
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
    });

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
      mechanic: projectMechanicForSpoilerLevel(act.mechanic, visibleEvidenceIdSet),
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
