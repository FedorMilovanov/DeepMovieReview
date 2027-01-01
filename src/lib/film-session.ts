import type { ArticleSceneStill, EvidenceRecord, FilmPackage } from "@/lib/film-package";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";

/**
 * A research session is a small, self-contained instrument built on top of one
 * film package: a plate from the film, a set of observations with their limits,
 * a question about who can see what, and a moral hinge. It is a projection, not
 * a second edition: every claim it makes points at an existing evidence record
 * and at the article that already carries the argument.
 *
 * The session owns no prose of its own beyond the instrument copy. Nothing here
 * may invent a scene, a line, a frame or a camera position.
 */

export type SessionRegister = "world" | "apparatus" | "seam";

export type SessionMarker = {
  id: string;
  label: string;
  /**
   * Position on the published frame, in percent. Editorial annotation, not
   * machine detection. Absent for records that live in the subtitles: a
   * subtitle cannot be pinned to a point of the image, so it stays in the list
   * and never pretends to be a visible object.
   */
  x?: number;
  y?: number;
  register: SessionRegister;
  observation: string;
  establishes: string;
  uncertainty: string;
  evidenceIds: string[];
};

export type SessionPlate = {
  id: string;
  kind: "frame" | "subtitle";
  label: string;
  timecodeSeconds: number;
  /** Only a frame plate carries a still. Text records stay text. */
  stillKey?: string;
  /** What the record is, in the register of the instrument. */
  registerLine: string;
  note: string;
  uncertainty: string;
  evidenceIds: string[];
};

export type SessionWitnessId = "truman" | "audience" | "viewer";

export type SessionWitness = {
  id: SessionWitnessId;
  label: string;
  question: string;
  /** The zone the evidence actually supports, and the objection to placing them there. */
  zone: SessionZoneId;
  argument: string;
  objection: string;
  evidenceIds: string[];
};

export type SessionZoneId = "inside" | "border" | "outside";

export type SessionZone = {
  id: SessionZoneId;
  label: string;
  caption: string;
};

export type SessionQuestion = {
  id: string;
  title: string;
  question: string;
  argument: string;
  objection: string;
  uncertainty: string;
  aside?: { label: string; text: string; scriptureRefs?: readonly string[] };
  articleAnchor: string;
  articleAnchorLabel: string;
  evidenceIds: string[];
};

export type FilmSessionDefinition = {
  id: string;
  filmSlug: string;
  number: string;
  chapterLabel: string;
  title: string;
  standfirst: string;
  /** The session is an early-film instrument; it never borrows ending material. */
  minSpoilerLevel: SpoilerLevel;
  opening: {
    timecodeSeconds: number;
    line: string;
    question: string;
  };
  plate: {
    label: string;
    stillKey: string;
    alt: string;
    credit: string;
    sourceLine: string;
    markers: SessionMarker[];
    findings: {
      title: string;
      text: string;
      caveat: string;
    };
  };
  vantage: {
    eyebrow: string;
    title: string;
    intro: string;
    plates: SessionPlate[];
    zones: SessionZone[];
    witnesses: SessionWitness[];
    synthesis: string;
    caveat: string;
  };
  threshold: {
    eyebrow: string;
    title: string;
    intro: string;
    questions: SessionQuestion[];
    closing: string;
  };
  protocol: {
    title: string;
    readingCaveat: string;
    articleHref: string;
    articleLabel: string;
    nextSession: { label: string; text: string };
  };
};

export type ProjectedMarker = Omit<SessionMarker, "evidenceIds"> & {
  evidence: Pick<EvidenceRecord, "id" | "label" | "observation">[];
};

export type ProjectedStill = Pick<
  ArticleSceneStill,
  "src" | "avifSrc" | "alt" | "caption" | "sampleTimeSeconds"
>;

export type ProjectedPlate = Omit<SessionPlate, "still" | "evidenceIds"> & {
  still?: ProjectedStill;
  evidence: Pick<EvidenceRecord, "id" | "label" | "observation">[];
};

export type ProjectedQuestion = Omit<SessionQuestion, "evidenceIds"> & {
  evidence: Pick<EvidenceRecord, "id" | "label" | "observation">[];
};

export type ProjectedWitness = Omit<SessionWitness, "evidenceIds"> & {
  evidence: Pick<EvidenceRecord, "id" | "label" | "observation">[];
};

export type FilmSessionProjection = {
  id: string;
  filmSlug: string;
  filmTitle: string;
  number: string;
  chapterLabel: string;
  title: string;
  standfirst: string;
  minSpoilerLevel: SpoilerLevel;
  spoilerLevel: SpoilerLevel;
  /** False when the reader has not opened the level this session needs. */
  unlocked: boolean;
  stillsServable: boolean;
  opening: FilmSessionDefinition["opening"];
  plate: {
    label: string;
    alt: string;
    credit: string;
    sourceLine: string;
    still?: ProjectedStill;
    timecodeSeconds: number;
    markers: ProjectedMarker[];
    findings: FilmSessionDefinition["plate"]["findings"];
  };
  vantage: {
    eyebrow: string;
    title: string;
    intro: string;
    plates: ProjectedPlate[];
    zones: SessionZone[];
    witnesses: ProjectedWitness[];
    synthesis: string;
    caveat: string;
  };
  threshold: {
    eyebrow: string;
    title: string;
    intro: string;
    questions: ProjectedQuestion[];
    closing: string;
  };
  protocol: FilmSessionDefinition["protocol"];
};

type SessionStillRegistry = Record<string, ArticleSceneStill>;

export type SessionProjectionOptions = {
  spoilerLevel: SpoilerLevel;
  stillsServable: boolean;
  stills: SessionStillRegistry;
};

function fail(message: string): never {
  // A session that points at a missing record is a broken instrument, not a
  // cosmetic gap: fail closed at build/projection time instead of rendering a
  // claim without its support.
  throw new Error(`Film session projection: ${message}`);
}

function resolveEvidence(
  filmPackage: FilmPackage,
  ids: string[],
  level: SpoilerLevel,
  context: string,
): ProjectedMarker["evidence"] {
  return ids.map((id) => {
    const record = filmPackage.evidence?.find((entry) => entry.id === id);
    if (!record) fail(`${context} cites unknown evidence "${id}".`);
    if (!canRevealSpoiler(level, record.spoilerLevel)) {
      fail(`${context} cites evidence "${id}" that the current spoiler level cannot reveal.`);
    }
    return { id: record.id, label: record.label, observation: record.readerText ?? record.observation };
  });
}

/**
 * Projects a session definition onto a validated film package. The function is
 * pure and synchronous so the route can stream it and the tests can exercise it
 * without a browser.
 */
export function projectFilmSession(
  definition: FilmSessionDefinition,
  filmPackage: FilmPackage,
  options: SessionProjectionOptions,
): FilmSessionProjection {
  if (definition.filmSlug !== filmPackage.film.slug) {
    fail(`definition for "${definition.filmSlug}" was given package "${filmPackage.film.slug}".`);
  }
  const { spoilerLevel, stillsServable } = options;
  const unlocked = canRevealSpoiler(spoilerLevel, definition.minSpoilerLevel);

  if (definition.plate.markers.length === 0) fail("a plate session needs at least one marker.");
  const plateStill = options.stills[definition.plate.stillKey];
  if (!plateStill) fail(`plate still "${definition.plate.stillKey}" is not registered.`);


  const projectedMarkers = definition.plate.markers.map((marker) => ({
    ...marker,
    evidence: resolveEvidence(filmPackage, marker.evidenceIds, spoilerLevel, `marker "${marker.id}"`),
  }));

  const projectedPlates = definition.vantage.plates.map((plate) => {
    const evidence = resolveEvidence(filmPackage, plate.evidenceIds, spoilerLevel, `plate "${plate.id}"`);
    const registered = plate.stillKey ? options.stills[plate.stillKey] : undefined;
    if (plate.stillKey && !registered) fail(`plate "${plate.id}" cites unregistered still "${plate.stillKey}".`);
    const still = registered && stillsServable
      ? {
          src: registered.src,
          avifSrc: registered.avifSrc,
          alt: registered.alt,
          caption: registered.caption,
          sampleTimeSeconds: registered.sampleTimeSeconds,
        }
      : undefined;
    return {
      id: plate.id,
      kind: plate.kind,
      label: plate.label,
      timecodeSeconds: plate.timecodeSeconds,
      registerLine: plate.registerLine,
      note: plate.note,
      uncertainty: plate.uncertainty,
      still,
      evidence,
    };
  });

  const projectedWitnesses = definition.vantage.witnesses.map((witness) => ({
    ...witness,
    evidence: resolveEvidence(filmPackage, witness.evidenceIds, spoilerLevel, `witness "${witness.id}"`),
  }));

  const projectedQuestions = definition.threshold.questions.map((question) => ({
    ...question,
    evidence: resolveEvidence(filmPackage, question.evidenceIds, spoilerLevel, `question "${question.id}"`),
  }));

  return {
    id: definition.id,
    filmSlug: definition.filmSlug,
    filmTitle: filmPackage.film.title,
    number: definition.number,
    chapterLabel: definition.chapterLabel,
    title: definition.title,
    standfirst: definition.standfirst,
    minSpoilerLevel: definition.minSpoilerLevel,
    spoilerLevel,
    unlocked,
    stillsServable,
    opening: definition.opening,
    plate: {
      label: definition.plate.label,
      alt: definition.plate.alt,
      credit: definition.plate.credit,
      sourceLine: definition.plate.sourceLine,
      timecodeSeconds: definition.opening.timecodeSeconds,
      still: plateStill && stillsServable
        ? {
            src: plateStill.src,
            avifSrc: plateStill.avifSrc,
            alt: plateStill.alt,
            caption: plateStill.caption,
            sampleTimeSeconds: plateStill.sampleTimeSeconds,
          }
        : undefined,
      markers: projectedMarkers,
      findings: definition.plate.findings,
    },
    vantage: {
      eyebrow: definition.vantage.eyebrow,
      title: definition.vantage.title,
      intro: definition.vantage.intro,
      plates: projectedPlates,
      zones: definition.vantage.zones,
      witnesses: projectedWitnesses,
      synthesis: definition.vantage.synthesis,
      caveat: definition.vantage.caveat,
    },
    threshold: {
      eyebrow: definition.threshold.eyebrow,
      title: definition.threshold.title,
      intro: definition.threshold.intro,
      questions: projectedQuestions,
      closing: definition.threshold.closing,
    },
    protocol: definition.protocol,
  };
}
