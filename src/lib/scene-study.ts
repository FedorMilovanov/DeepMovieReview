import type {
  ArticleSceneStill,
  EvidenceRecord,
  EvidenceReviewBasis,
  FilmPackage,
} from "./film-package";
import { canRevealSpoiler, type SpoilerLevel } from "./spoilers";

/**
 * SCENE STUDY — a scene-level research instrument over the canonical package.
 *
 * The DIVE (`dive-opening.ts`) is a film-level guided journey. A Scene Study is
 * a different paradigm: one verified scene, read simultaneously from several
 * knowledge positions, so the reader can see the *structure of knowledge* in the
 * scene — what the hero can know, what the viewer already knows, what the control
 * room knows, and what remains unverified for everyone.
 *
 * Editorial discipline is inherited, not restated:
 *   - a study configuration authors only the research path (which beats, which
 *     positions, which questions) and the per-position interpretation. It never
 *     stores a timecode, an observation or a measurement: those resolve from the
 *     canonical evidence record the beat cites;
 *   - every beat cites one canonical evidence record, so every interpretation
 *     traces to screen evidence exactly like an article `duel` side does;
 *   - the projection fails closed: a missing/over-restricted reference yields no
 *     study rather than a partially invented one;
 *   - spoiler monotonicity holds: the whole study sits at its scene's ceiling and
 *     nothing below that ceiling is sent to the client.
 *
 * The configuration is data, so a new scene or a new film is a new configuration
 * plus its canonical evidence — not a new component.
 */

/** What a knowledge position can honestly claim about a beat. */
export type EpistemicStatus = "OBSERVED" | "INFERRED" | "REPORTED" | "UNVERIFIED";

export const EPISTEMIC_LABELS: Record<EpistemicStatus, string> = {
  OBSERVED: "Наблюдаемо",
  INFERRED: "Выводимо",
  REPORTED: "Сообщено",
  UNVERIFIED: "Не проверено",
};

/** A position from which the same footage is read. */
export type StudyPosition = {
  id: string;
  /** Short display name, e.g. «Труман». */
  label: string;
  /** Who this position is, in one line. */
  role: string;
  /** The question this position asks of the scene. */
  question: string;
};

/** One position's reading of one beat. Anchored to the beat's evidence record. */
export type StudyBeatReading = {
  status: EpistemicStatus;
  text: string;
};

export type StudyBeat = {
  id: string;
  /** Canonical evidence record that owns the timecode, observation and basis. */
  evidenceId: string;
  /** Authorial short label for the film-strip timeline. */
  label: string;
  /** Optional key into the film's stills registry; resolved only when rights allow. */
  stillKey?: string;
  /** Article paragraph this beat is argued in. */
  articleBlockId?: string;
  /** What changes when the knowledge position changes. */
  delta: string;
  /** One reading per declared position; every position must be present. */
  readings: Record<string, StudyBeatReading>;
  /** The strongest counter-argument to the dominant reading of this beat.
      Authorial, status-marked; it refines the conclusion rather than scoring it. */
  counter?: { status: EpistemicStatus; text: string };
  /** What the available source material cannot establish about this beat. */
  sourceLimit?: string;
};

export type SceneStudyConfig = {
  id: string;
  filmSlug: string;
  /** Canonical VERIFIED scene this study investigates. */
  sceneId: string;
  title: string;
  standfirst: string;
  /** The instrument's own voice: the external film-viewer/researcher frame,
      distinct from the in-scene knowledge positions. The counter-argument,
      source limit and synthesis speak from this frame, not from a position. */
  analystFrame?: string;
  /** The study is gated at this ceiling; it never reveals below it. */
  minimumSpoilerLevel: SpoilerLevel;
  positions: StudyPosition[];
  beats: StudyBeat[];
  /** The beat where the positions diverge most — the discovery the study drives at. */
  divergenceBeatId: string;
  /** The decisive gesture whose addressee the study investigates; carries the
      strongest counter-argument and the source limit. Must be a declared beat. */
  decisiveBeatId?: string;
  /** Authorial anchor illustration (rights-safe drawing), used when stills are off. */
  illustrationAssetId?: string;
  /** Article block after which the reading layer offers this study as an entry. */
  articleAnchorBlockId?: string;
  synthesis: {
    heading: string;
    text: string;
    open: string;
    /** Article section that argues the conclusion. */
    articleSectionId: string;
  };
};

export type ProjectedStudyBeat = {
  id: string;
  label: string;
  evidenceId: string;
  evidenceLabel: string;
  timestampSeconds: number;
  timecode: string;
  /**
   * The cited second comes from the clip manifest, not an independently
   * recounted master PTS. Derived from the record's own review basis so the
   * readout can never present a manifest offset as a measured frame time.
   */
  timecodeApproximate: boolean;
  /**
   * Whether the cited record carries a review at all. `unrecorded` = no basis
   * in the journal; `pending` = the check belongs to a compound record and this
   * exact second was never looked at. Both are addresses, not verdicts: the
   * readout states them neutrally beside the claim, never as a grade.
   */
  verificationState: "recorded" | "pending" | "unrecorded";
  observation: string;
  basis?: EvidenceReviewBasis;
  articleBlockId?: string;
  delta: string;
  still?: {
    src: string;
    avifSrc: string;
    width: number;
    height: number;
    alt: string;
    caption: string;
    credit: string;
    samplingKind: ArticleSceneStill["samplingKind"];
    sampleTimeSeconds: number;
  };
  readings: Record<string, StudyBeatReading>;
  counter?: { status: EpistemicStatus; text: string };
  sourceLimit?: string;
};

export type ProjectedSceneStudy = {
  id: string;
  filmSlug: string;
  filmTitle: string;
  sceneId: string;
  sceneLabel: string;
  sceneStart: string;
  sceneEnd?: string;
  title: string;
  standfirst: string;
  analystFrame?: string;
  minimumSpoilerLevel: SpoilerLevel;
  /**
   * The level the reader actually arrived with — at or above the gate, since a
   * gated study never projects. Return links must carry this, not
   * `minimumSpoilerLevel`: a FULL reader sent back to the article with
   * `?spoilers=major` loses the choice they made on the way in, and the article
   * then prints «следующие повороты открываются отдельно» to someone who had
   * already opened them.
   */
  readerLevel: SpoilerLevel;
  positions: StudyPosition[];
  beats: ProjectedStudyBeat[];
  divergenceBeatId: string;
  decisiveBeatId?: string;
  synthesis: SceneStudyConfig["synthesis"];
  illustration?: {
    src: string;
    srcSet: string;
    sizes: string;
    width: number;
    height: number;
    alt: string;
    sources: Array<{ srcSet: string; type: string }>;
  };
  articleHref: string;
  evidenceHrefBase: string;
  /**
   * The block the reading layer offered this study after. The way back to the
   * article has to land there, not at the top: a reader who came from a
   * paragraph and is returned to the beginning loses their place and their
   * context, which is the one thing a study is supposed to preserve.
   */
  articleAnchorBlockId?: string;
};

export type SceneStudyProjection =
  | { state: "ready"; study: ProjectedSceneStudy }
  | { state: "gated"; requiredLevel: SpoilerLevel; title: string; filmTitle: string }
  | { state: "missing" };

export type SceneStudyContext = {
  formatTimecode: (seconds: number) => string;
  stillsEnabled: boolean;
  stillsByKey: Readonly<Record<string, ArticleSceneStill>>;
  resolveIllustration?: (assetId: string) => ProjectedSceneStudy["illustration"];
  articleHref: string;
  evidenceHrefBase: string;
};

/**
 * Resolve a study against the canonical package at the reader's spoiler level.
 * Returns `gated` below the ceiling, `missing` on any broken reference, and
 * `ready` only when every beat, position and scene resolves within the ceiling.
 */
export function projectSceneStudy(
  filmPackage: FilmPackage,
  config: SceneStudyConfig | undefined,
  spoilerLevel: SpoilerLevel,
  context: SceneStudyContext,
): SceneStudyProjection {
  if (!config || config.filmSlug !== filmPackage.film.slug) return { state: "missing" };
  if (!canRevealSpoiler(spoilerLevel, config.minimumSpoilerLevel)) {
    return { state: "gated", requiredLevel: config.minimumSpoilerLevel, title: config.title, filmTitle: filmPackage.film.title };
  }

  const scene = (filmPackage.scenes ?? []).find((record) => record.id === config.sceneId);
  if (!scene || scene.verificationState !== "VERIFIED" || !canRevealSpoiler(spoilerLevel, scene.spoilerLevel)) {
    return { state: "missing" };
  }

  const evidenceById = new Map((filmPackage.evidence ?? []).map((record) => [record.id, record]));
  const positionIds = new Set(config.positions.map((position) => position.id));
  if (positionIds.size !== config.positions.length || config.positions.length < 2) return { state: "missing" };

  // Every declared article anchor must resolve in the signed article. A study
  // whose entry, beat or synthesis link points at a missing block fails closed
  // rather than shipping a dead link into the reader's path back to the text.
  const articleAnchorIds = new Set<string>();
  for (const section of filmPackage.article?.sections ?? []) {
    articleAnchorIds.add(section.id);
    for (const block of section.blocks) articleAnchorIds.add(block.id);
  }
  if (config.articleAnchorBlockId && !articleAnchorIds.has(config.articleAnchorBlockId)) return { state: "missing" };
  if (!articleAnchorIds.has(config.synthesis.articleSectionId)) return { state: "missing" };

  const beats: ProjectedStudyBeat[] = [];
  for (const beat of config.beats) {
    const evidence: EvidenceRecord | undefined = evidenceById.get(beat.evidenceId);
    if (!evidence || evidence.timestampSeconds === undefined) return { state: "missing" };
    if (!canRevealSpoiler(spoilerLevel, evidence.spoilerLevel)) return { state: "missing" };
    // A study beat may be equally or more restricted than its scene, never less.
    if (evidence.sceneId !== config.sceneId) return { state: "missing" };
    if (beat.articleBlockId && !articleAnchorIds.has(beat.articleBlockId)) return { state: "missing" };
    for (const position of config.positions) {
      const reading = beat.readings[position.id];
      if (!reading || !reading.text.trim()) return { state: "missing" };
    }
    const still = beat.stillKey && context.stillsEnabled ? context.stillsByKey[beat.stillKey] : undefined;
    beats.push({
      id: beat.id,
      label: beat.label,
      evidenceId: evidence.id,
      evidenceLabel: evidence.label,
      timestampSeconds: evidence.timestampSeconds,
      timecode: context.formatTimecode(evidence.timestampSeconds),
      timecodeApproximate: evidence.basis?.windowApproximate === true,
      verificationState: !evidence.basis
        ? "unrecorded"
        : evidence.basis.outcome === "pending"
          ? "pending"
          : "recorded",
      observation: evidence.readerText ?? evidence.observation,
      basis: evidence.basis,
      articleBlockId: beat.articleBlockId,
      delta: beat.delta,
      still: still
        ? {
            src: still.src,
            avifSrc: still.avifSrc,
            width: still.width,
            height: still.height,
            alt: still.alt,
            caption: still.caption,
            credit: still.credit,
            samplingKind: still.samplingKind,
            sampleTimeSeconds: still.sampleTimeSeconds,
          }
        : undefined,
      readings: beat.readings,
      counter: beat.counter,
      sourceLimit: beat.sourceLimit,
    });
  }

  if (beats.length < 2) return { state: "missing" };
  if (!config.beats.some((beat) => beat.id === config.divergenceBeatId)) return { state: "missing" };
  if (config.decisiveBeatId && !config.beats.some((beat) => beat.id === config.decisiveBeatId)) return { state: "missing" };

  return {
    state: "ready",
    study: {
      id: config.id,
      filmSlug: config.filmSlug,
      filmTitle: filmPackage.film.title,
      sceneId: config.sceneId,
      sceneLabel: scene.shortLabel,
      sceneStart: context.formatTimecode(scene.startTimestampSeconds),
      sceneEnd: scene.endTimestampSeconds === undefined ? undefined : context.formatTimecode(scene.endTimestampSeconds),
      title: config.title,
      standfirst: config.standfirst,
      analystFrame: config.analystFrame,
      minimumSpoilerLevel: config.minimumSpoilerLevel,
      readerLevel: spoilerLevel,
      positions: config.positions,
      beats,
      divergenceBeatId: config.divergenceBeatId,
      decisiveBeatId: config.decisiveBeatId,
      synthesis: config.synthesis,
      illustration: config.illustrationAssetId ? context.resolveIllustration?.(config.illustrationAssetId) : undefined,
      articleHref: context.articleHref,
      evidenceHrefBase: context.evidenceHrefBase,
      articleAnchorBlockId: config.articleAnchorBlockId,
    },
  };
}

/** What a door into a scene study may honestly show the reader right now. */
export type SceneStudyDoor =
  | { state: "hidden" }
  | {
      state: "open";
      /** Level the reader is already on; opening the door costs nothing. */
      raised: false;
      href: string;
    }
  | {
      state: "rises";
      /** Opening the door raises the reader's spoiler level, and the copy says so. */
      raised: true;
      href: string;
      requiredLevel: SpoilerLevel;
    };

/**
 * The one rule that decides whether a door into a Study may be shown.
 *
 * A study is gated: `projectSceneStudy` returns `gated` below
 * `minimumSpoilerLevel`, so the door and the page it opens have to agree. Two
 * copies of that rule existed, and they disagreed. The reading layer keyed the
 * door on the spoiler level of the *article block* the study is anchored to
 * (`truman-article-bonds`, MAJOR), while the study itself is gated at MAJOR —
 * so at MAJOR the door looked free, and at NONE and MINOR it appeared to be
 * free too, because nothing checked at all. The child route then raised the
 * reader's level silently. Both surfaces described different films for the same
 * click, and «выбор» the product promises was not a choice the reader made.
 *
 * The rule is now one function, read from the study's own gate:
 *   - the reader's level already meets the gate: `open`, the door keeps the level;
 *   - the door is still offered above the reader's level but only when the page
 *     that shows it can also state the price, so the caller declares
 *     `allowRise`; then `rises` carries the required level for that sentence;
 *   - otherwise the door is `hidden` — a door nobody can pay for is not a door.
 *
 * The `href` always carries the reader's own level, including on a rising door.
 * That is not a detail: the study route renders an honest gate page below
 * `minimumSpoilerLevel` — it names the required level and asks for an explicit
 * click. Handing the required level straight into the link would skip that page
 * and perform the very unauthorised raise this function exists to prevent, only
 * with the disclosure printed somewhere else. The gate is the place where the
 * reader pays; the door may only lead to it and must say what it costs before
 * the click.
 */
export function sceneStudyDoor(
  config: Pick<SceneStudyConfig, "minimumSpoilerLevel">,
  current: SpoilerLevel,
  options: { allowRise: boolean; hrefForLevel: (level: SpoilerLevel) => string },
): SceneStudyDoor {
  const open = canRevealSpoiler(current, config.minimumSpoilerLevel);
  if (open) {
    return { state: "open", raised: false, href: options.hrefForLevel(current) };
  }
  if (options.allowRise) {
    return {
      state: "rises",
      raised: true,
      href: options.hrefForLevel(current),
      requiredLevel: config.minimumSpoilerLevel,
    };
  }
  return { state: "hidden" };
}

/** The discovery is unlocked by reading the divergence beat from two positions. */
export function isStudySynthesisUnlocked(
  study: Pick<ProjectedSceneStudy, "divergenceBeatId" | "positions">,
  visited: ReadonlySet<string>,
): boolean {
  const positionsSeen = study.positions.filter((position) => visited.has(`${study.divergenceBeatId}:${position.id}`));
  return positionsSeen.length >= 2;
}
