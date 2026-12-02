import type { LensKey } from "@/lib/content";
import type {
  ArticleSection,
  ClaimSupport,
  EvidenceRecord,
  FilmModule,
  FilmPackage,
  FilmSceneRecord,
  SourcesMethodModule,
} from "@/lib/film-package";
import { canRevealSpoiler, withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";

export type LensClaimRef = {
  id: string;
  label: string;
  role: "support" | "counter";
};

export type LensSourceItem = {
  id: string;
  label: string;
  kind: SourcesMethodModule["sources"][number]["kind"];
  researchRole?: SourcesMethodModule["sources"][number]["researchRole"];
  href?: string;
};

export type LensSceneReadingItem = {
  lens: LensKey;
  text: string;
  spoilerLevel?: SpoilerLevel;
  support?: ClaimSupport;
};

export type LensSceneItem = {
  id: string;
  shortLabel: string;
  sequenceIndex: number;
  startTimestampSeconds: number;
  verificationState: FilmSceneRecord["verificationState"];
  spoilerLevel?: SpoilerLevel;
  lensReadings?: LensSceneReadingItem[];
};

export type LensStillItem = {
  src: string;
  avifSrc: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

export type EvidenceLensPayload = {
  filmSlug: string;
  filmTitle: string;
  registerBaseHref: string;
  researchDraft: boolean;
  records: EvidenceRecord[];
  scenes: LensSceneItem[];
  sources: LensSourceItem[];
  claimsByEvidenceId: Record<string, LensClaimRef[]>;
  claimTally?: { claims: number; links: number; linkedRecords: number };
  stillsByEvidenceId?: Record<string, LensStillItem>;
};

type SupportEntry = {
  id: string;
  label: string;
  support: ClaimSupport;
};

function compactClaimLabel(label: string, maxChars = 48): string {
  const normalized = label.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, maxChars - 1).trimEnd()}…`;
}

function addSupport(
  entries: SupportEntry[],
  id: string,
  label: string,
  support: ClaimSupport | undefined,
) {
  if (!support) return;
  if (support.evidenceIds.length === 0 && (support.counterevidenceIds?.length ?? 0) === 0) return;
  entries.push({ id, label: compactClaimLabel(label), support });
}

export function collectModuleSupports(module: FilmModule): SupportEntry[] {
  const entries: SupportEntry[] = [];

  switch (module.kind) {
    case "story":
      addSupport(entries, `${module.id}-summary`, `${module.heading}: общий тезис`, module.summarySupport);
      for (const beat of module.beats) addSupport(entries, `${module.id}-${beat.id}`, beat.label, beat.support);
      break;
    case "characters":
      for (const character of module.characters) {
        addSupport(entries, `${module.id}-${character.id}-profile`, `${character.name}: профиль`, character.profileSupport);
        addSupport(entries, `${module.id}-${character.id}-interpretation`, `${character.name}: интерпретация`, character.interpretiveSupport);
      }
      break;
    case "relationship":
      addSupport(entries, `${module.id}-summary`, `${module.label}: общий тезис`, module.summarySupport);
      for (const event of module.events) addSupport(entries, `${module.id}-${event.id}`, event.label, event.support);
      break;
    case "family-youth":
      addSupport(entries, `${module.id}-summary`, `${module.heading}: общий тезис`, module.summarySupport);
      for (const observation of module.observations) addSupport(entries, `${module.id}-${observation.id}`, observation.subject, observation.support);
      break;
    case "meaning":
      addSupport(entries, `${module.id}-meaning`, module.apparentClaim, module.support);
      if (module.additionalReading) addSupport(entries, `${module.id}-additional`, "После просмотра: зрелище и освобождение", module.additionalReading.support);
      break;
    case "teaching-signals":
      for (const signal of module.signals) addSupport(entries, `${module.id}-${signal.id}`, signal.subject, signal.support);
      break;
    case "permission":
      for (const assessment of module.assessments) addSupport(entries, `${module.id}-${assessment.id}`, assessment.subject, assessment.support);
      break;
    case "craft":
      for (const observation of module.observations) {
        addSupport(entries, `${module.id}-${observation.id}`, observation.interpretiveEffect, observation.support);
      }
      for (const assessment of module.pressureAssessments ?? []) {
        addSupport(entries, `${module.id}-${assessment.id}`, assessment.rationale, assessment.support);
      }
      break;
    case "autopsy":
      addSupport(entries, `${module.id}-claim`, module.claim, module.support);
      break;
    case "decision":
      for (const option of module.options) addSupport(entries, `${module.id}-${option.id}`, option.label, option.support);
      for (const fact of module.facts) addSupport(entries, `${module.id}-${fact.id}`, fact.text, fact.support);
      for (const pressure of module.pressures) addSupport(entries, `${module.id}-${pressure.id}`, pressure.summary, pressure.support);
      for (const duty of module.dutiesOrGoods) addSupport(entries, `${module.id}-${duty.id}`, duty.label, duty.support);
      if (module.editorialJudgment) {
        addSupport(entries, `${module.id}-judgment`, module.editorialJudgment.claim, module.editorialJudgment.support);
      }
      break;
    case "moral-analysis":
      addSupport(entries, `${module.id}-summary`, `${module.heading}: общий тезис`, module.summarySupport);
      for (const event of module.events) addSupport(entries, `${module.id}-${event.id}`, event.act, event.support);
      break;
    case "biblical-synthesis":
      addSupport(entries, `${module.id}-synthesis`, module.observation, module.support);
      break;
    case "final-synthesis":
      addSupport(entries, `${module.id}-final`, module.thesis, module.support);
      break;
    case "sources-method":
      break;
  }

  return entries;
}

export type ArticleLightboxStill = {
  id: string;
  evidenceId: string;
  timestampSeconds: number;
  momentLabel: string;
  src: string;
  avifSrc: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  provenanceNote: string;
  credit: string;
};

export function collectArticleStills(
  sections: readonly ArticleSection[],
  formatTimecode: (seconds: number) => string,
): ArticleLightboxStill[] {
  const stills: ArticleLightboxStill[] = [];
  for (const section of sections) {
    for (const block of section.blocks) {
      if (block.kind !== "timeline") continue;
      for (const item of block.items) {
        if (!item.still) continue;
        const still = item.still;
        const provenanceNote =
          still.samplingKind === "grid"
            ? `Номинальная отметка сетки ${formatTimecode(still.sampleTimeSeconds)} · шаг ${still.samplingIntervalSeconds} с; время исходного кадра может отличаться`
            : still.samplingKind === "clip"
              ? `Кадр из фрагмента ${still.clip.file} · примерно ${formatTimecode(still.sampleTimeSeconds)} по смещению в манифесте; точный таймкод исходника не проверен`
              : `Прямая выборка исходного MKV около ${formatTimecode(still.sampleTimeSeconds)}; точный PTS кадра не удостоверен`;
        stills.push({
          id: `${item.evidenceId}-${stills.length}`,
          evidenceId: item.evidenceId,
          timestampSeconds: item.timestampSeconds,
          momentLabel: item.label,
          src: still.src,
          avifSrc: still.avifSrc,
          width: still.width,
          height: still.height,
          alt: still.alt,
          caption: still.caption,
          provenanceNote,
          credit: still.credit,
        });
      }
    }
  }
  return stills;
}

export function collectArticleEvidenceIds(sections: readonly ArticleSection[]): Set<string> {
  const ids = new Set<string>();
  for (const section of sections) {
    for (const block of section.blocks) {
      if (block.kind === "paragraph") {
        for (const id of block.support?.evidenceIds ?? []) ids.add(id);
      } else if (block.kind === "duel") {
        for (const side of block.sides) {
          for (const id of side.evidenceIds) ids.add(id);
        }
      } else if (block.kind === "timeline") {
        for (const item of block.items) {
          if (item.evidenceId) ids.add(item.evidenceId);
        }
      } else if (block.kind === "corrections") {
        for (const row of block.rows) {
          if (row.evidenceId) ids.add(row.evidenceId);
          for (const id of row.evidenceIds ?? []) ids.add(id);
        }
      }
    }
  }
  return ids;
}

/**
 * Projects only the records, scenes, sources and claims permitted at `spoilerLevel`
 * for the telescopic evidence drawer. Unrevealed material never crosses to the client.
 */
export function buildEvidenceLensPayload({
  filmPackage,
  visibleModules,
  spoilerLevel,
  samePageRegister,
  registerRoutePath,
  allowedEvidenceIds,
}: {
  filmPackage: FilmPackage;
  visibleModules: FilmModule[];
  spoilerLevel: SpoilerLevel;
  samePageRegister: boolean;
  registerRoutePath?: string;
  allowedEvidenceIds?: ReadonlySet<string>;
}): EvidenceLensPayload {
  const records = (filmPackage.evidence ?? [])
    .filter(
      (record) =>
        canRevealSpoiler(spoilerLevel, record.spoilerLevel) &&
        (!allowedEvidenceIds || allowedEvidenceIds.has(record.id)),
    )
    .sort((a, b) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0) || a.id.localeCompare(b.id));
  const visibleRecordIds = new Set(records.map((record) => record.id));

  const referencedSceneIds = new Set(
    records.flatMap((record) => (record.sceneId ? [record.sceneId] : [])),
  );
  const scenes: LensSceneItem[] = (filmPackage.scenes ?? [])
    .filter(
      (scene) =>
        canRevealSpoiler(spoilerLevel, scene.spoilerLevel) &&
        (!allowedEvidenceIds || referencedSceneIds.has(scene.id)),
    )
    .sort((a, b) => a.startTimestampSeconds - b.startTimestampSeconds)
    .map((scene, sceneIdx) => {
      const visibleReadings = (scene.lensReadings ?? [])
        .filter((reading) => canRevealSpoiler(spoilerLevel, reading.spoilerLevel))
        .map((reading) => ({
          lens: reading.lens,
          text: reading.text,
          ...(allowedEvidenceIds || sceneIdx > 1 || !reading.support ? {} : { support: reading.support }),
        }));
      return {
        id: scene.id,
        shortLabel: scene.shortLabel,
        sequenceIndex: scene.sequenceIndex,
        startTimestampSeconds: scene.startTimestampSeconds,
        verificationState: scene.verificationState,
        lensReadings: visibleReadings.length > 0 ? visibleReadings : undefined,
      };
    });

  const stillsByEvidenceId: Record<string, LensStillItem> = {};
  for (const section of filmPackage.article?.sections ?? []) {
    if (!canRevealSpoiler(spoilerLevel, section.spoilerLevel)) continue;
    for (const block of section.blocks) {
      if (block.kind !== "timeline") continue;
      for (const item of block.items) {
        if (!item.still || !visibleRecordIds.has(item.evidenceId)) continue;
        if (stillsByEvidenceId[item.evidenceId]) continue;
        stillsByEvidenceId[item.evidenceId] = {
          src: item.still.src,
          avifSrc: item.still.avifSrc,
          width: item.still.width,
          height: item.still.height,
          alt: item.still.alt,
          caption: "",
        };
      }
    }
  }

  const referencedSourceIds = new Set(records.flatMap((record) => record.sourceIds ?? []));
  const sources: LensSourceItem[] = visibleModules
    .flatMap((module) => (module.kind === "sources-method" ? module.sources : []))
    .filter((source) => !allowedEvidenceIds || referencedSourceIds.has(source.id))
    .map((source) => ({
      id: source.id,
      label: source.label,
      kind: source.kind,
      researchRole: source.researchRole,
      href: source.href,
    }));

  const claimsByEvidenceId: Record<string, LensClaimRef[]> = {};
  const seenPerRecord = new Map<string, Set<string>>();
  const emittedClaimLabelIds = new Set<string>();
  const allClaimEntries = visibleModules.flatMap(collectModuleSupports);
  const allLinkedIds = new Set<string>();
  let totalClaimLinks = 0;
  for (const entry of allClaimEntries) {
    for (const id of [...entry.support.evidenceIds, ...(entry.support.counterevidenceIds ?? [])]) {
      allLinkedIds.add(id);
      totalClaimLinks += 1;
    }
  }

  const attachClaim = (evidenceId: string, ref: LensClaimRef) => {
    if (!visibleRecordIds.has(evidenceId)) return;
    if ((claimsByEvidenceId[evidenceId]?.length ?? 0) >= 1) return;
    let seen = seenPerRecord.get(evidenceId);
    if (!seen) {
      seen = new Set<string>();
      seenPerRecord.set(evidenceId, seen);
    }
    const key = `${ref.role}:${ref.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!claimsByEvidenceId[evidenceId]) claimsByEvidenceId[evidenceId] = [];
    const firstEmit = !emittedClaimLabelIds.has(ref.id);
    if (firstEmit) emittedClaimLabelIds.add(ref.id);
    claimsByEvidenceId[evidenceId].push({
      id: ref.id,
      label: firstEmit ? ref.label : "",
      role: ref.role,
    });
  };

  for (const entry of allClaimEntries) {
    for (const id of entry.support.evidenceIds) {
      attachClaim(id, { id: entry.id, label: entry.label, role: "support" });
    }
    for (const id of entry.support.counterevidenceIds ?? []) {
      attachClaim(id, { id: entry.id, label: entry.label, role: "counter" });
    }
  }

  return {
    filmSlug: filmPackage.film.slug,
    filmTitle: filmPackage.film.title,
    registerBaseHref: samePageRegister
      ? ""
      : withSpoilerQuery(registerRoutePath ?? `/films/${filmPackage.film.slug}`, spoilerLevel),
    researchDraft: filmPackage.research?.state === "SECONDARY_SOURCES",
    records,
    scenes,
    sources,
    claimsByEvidenceId,
    claimTally: {
      claims: allClaimEntries.length,
      links: totalClaimLinks,
      linkedRecords: allLinkedIds.size,
    },
    stillsByEvidenceId: Object.keys(stillsByEvidenceId).length > 0 ? stillsByEvidenceId : undefined,
  };
}
