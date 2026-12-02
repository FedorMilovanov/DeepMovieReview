"use client";

import type {
  EvidenceRecord,
  FilmModule,
  FilmSceneRecord,
  SourcesMethodModule,
} from "@/lib/film-package";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { useEvidenceLensPayload } from "@/components/telescopic/evidence-lens-provider";
import { EvidenceRegisterControls } from "@/components/telescopic/evidence-register-controls";
import { collectModuleSupports, type LensSceneItem } from "@/lib/evidence-lens";
import { tallyReviewBasis } from "@/lib/evidence-review";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { pluralRu } from "@/lib/plural-ru";
import {
  evidenceBasisMaterialLabels,
  evidenceBasisOutcomeLabels,
  researchSourceRoleLabels,
  sourceKindLabels,
} from "@/lib/presentation-labels";
import { formatTimecode } from "@/lib/timecode";

type SceneEntry = FilmSceneRecord | LensSceneItem;

type FilmEvidenceMapProps = {
  modules?: FilmModule[];
  entries?: ReturnType<typeof collectModuleSupports>;
  totalEvidenceCount?: number;
  compactCards?: boolean;
  evidence?: EvidenceRecord[];
  scenes?: SceneEntry[];
  sources?: SourcesMethodModule["sources"];
  researchDraft: boolean;
  /** The reader's level. The register lists only records this level may see. */
  spoilerLevel: SpoilerLevel;
};

function formatTime(seconds: number | undefined) {
  if (seconds === undefined) return "таймкод не указан";
  const rounded = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function EvidenceCard({
  evidenceId,
  evidenceById,
  scenesById,
  sourcesById,
  counter,
  researchDraft,
  compact,
}: {
  evidenceId: string;
  evidenceById: Map<string, EvidenceRecord>;
  scenesById: Map<string, SceneEntry>;
  sourcesById: Map<string, SourcesMethodModule["sources"][number]>;
  counter: boolean;
  researchDraft: boolean;
  compact?: boolean;
}) {
  const record = evidenceById.get(evidenceId);
  if (!record) return null;

  if (compact) {
    return (
      <article className="evidenceMapCard" data-counter={counter || undefined}>
        <a href={`#evidence-${record.id}`}>{record.label}</a>
        <button
          type="button"
          className="telescopicLensChip"
          data-evidence-lens={record.id}
        >
          Карточка
        </button>
      </article>
    );
  }

  const scene = record.sceneId ? scenesById.get(record.sceneId) : undefined;
  const sourceRecords = (record.sourceIds ?? []).flatMap((sourceId) => {
    const source = sourcesById.get(sourceId);
    return source ? [source] : [];
  });

  return (
    <article className="evidenceMapCard" data-counter={counter || undefined}>
      <div className="evidenceMapTopline">
        <span>{counter ? "Контрдоказательство" : researchDraft ? "Исследовательская опора" : "Доказательство"}</span>
        {scene ? (
          <span data-state={scene.verificationState.toLowerCase()}>
            Сцена {scene.verificationState === "VERIFIED" ? "проверена" : "черновая"}
          </span>
        ) : null}
      </div>
      <h3>
        <a href={`#evidence-${record.id}`}>{record.label}</a>
        <button
          type="button"
          className="telescopicLensChip"
          data-evidence-lens={record.id}
        >
          Карточка
        </button>
      </h3>
      {compact ? null : (
        <>
          <p>{record.observation}</p>
          <EvidenceBasisLine basis={record.basis} />
        </>
      )}
      <dl className="evidenceMapMeta">
        {scene ? <div><dt>Сцена</dt><dd>{scene.shortLabel}</dd></div> : null}
        <div>
          <dt>{researchDraft ? "Предварительный таймкод" : "Таймкод"}</dt>
          <dd>{formatTime(record.timestampSeconds)}</dd>
        </div>
      </dl>
      {sourceRecords.length > 0 ? (
        <ul className="evidenceMapSources" aria-label="Источники этой опоры">
          {sourceRecords.map((source) => (
            <li key={source.id}>
              <span>{sourceKindLabels[source.kind]}{source.researchRole ? ` · ${researchSourceRoleLabels[source.researchRole]}` : ""}</span>
              {source.href ? <a href={source.href}>{source.label}</a> : <strong>{source.label}</strong>}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export function FilmEvidenceMap({
  modules,
  entries: providedEntries,
  totalEvidenceCount,
  compactCards,
  evidence: providedEvidence,
  scenes: providedScenes,
  sources: providedSources,
  researchDraft,
  spoilerLevel,
}: FilmEvidenceMapProps) {
  const lensPayload = useEvidenceLensPayload();
  const evidence = providedEvidence ?? lensPayload?.records ?? [];
  const scenes: SceneEntry[] = providedScenes ?? lensPayload?.scenes ?? [];
  const sources = providedSources ?? lensPayload?.sources ?? [];
  const entries =
    providedEntries ??
    (modules
      ? modules.flatMap(collectModuleSupports)
      : lensPayload
        ? (() => {
            const byClaim = new Map<
              string,
              { id: string; label: string; support: { evidenceIds: string[]; counterevidenceIds?: string[] } }
            >();
            for (const [evidenceId, refs] of Object.entries(lensPayload.claimsByEvidenceId)) {
              for (const ref of refs) {
                let entry = byClaim.get(ref.id);
                if (!entry) {
                  entry = { id: ref.id, label: ref.label, support: { evidenceIds: [] } };
                  byClaim.set(ref.id, entry);
                } else if (!entry.label && ref.label) {
                  entry.label = ref.label;
                }
                if (ref.role === "counter") {
                  (entry.support.counterevidenceIds ??= []).push(evidenceId);
                } else {
                  entry.support.evidenceIds.push(evidenceId);
                }
              }
            }
            return [...byClaim.values()];
          })()
        : []);
  const registerRecords = evidence.filter((record) =>
    canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  if (entries.length === 0 && registerRecords.length === 0) return null;

  const evidenceById = new Map(registerRecords.map((record) => [record.id, record]));
  const scenesById = new Map(scenes
    .filter((scene) => !scene.spoilerLevel || canRevealSpoiler(spoilerLevel, scene.spoilerLevel))
    .map((scene) => [scene.id, scene]));
  const sourcesById = new Map(sources.map((source) => [source.id, source]));

  // Cards repeat a record for every claim–record link. The tally below counts
  // visible records, never independent checks: split records can share a basis.
  const linkedIds = new Set<string>();
  let links = 0;
  for (const entry of entries) {
    for (const id of [...entry.support.evidenceIds, ...(entry.support.counterevidenceIds ?? [])]) {
      linkedIds.add(id);
      links += 1;
    }
  }
  const claimCount =
    !providedEntries && !modules && lensPayload?.claimTally ? lensPayload.claimTally.claims : entries.length;
  const linkCount =
    !providedEntries && !modules && lensPayload?.claimTally ? lensPayload.claimTally.links : links;
  const linkedRecordCount =
    !providedEntries && !modules && lensPayload?.claimTally ? lensPayload.claimTally.linkedRecords : linkedIds.size;
  // The register and its tally describe only records visible at this level.
  // Counts of hidden entries are reported separately, without their labels or basis.
  const hiddenRecordCount = (totalEvidenceCount ?? evidence.length) - registerRecords.length;
  const tally = tallyReviewBasis(registerRecords);
  const tallyParts = [
    tally.seen > 0 ? `${tally.seen} ${pluralRu(tally.seen, "проверена", "проверены", "проверено")} по кадрам` : undefined,
    tally.subtitle > 0 ? `${tally.subtitle} ${pluralRu(tally.subtitle, "подтверждена", "подтверждены", "подтверждено")} по тексту субтитров` : undefined,
    tally.refused > 0 ? `${tally.refused} ${pluralRu(tally.refused, "не подтвердилась", "не подтвердились", "не подтвердилось")}` : undefined,
    tally.pending > 0 ? `${tally.pending} ${pluralRu(tally.pending, "ждёт проверки", "ждут проверки", "ждут проверки")}` : undefined,
    tally.unrecorded > 0 ? `${tally.unrecorded} без записи в журнале` : undefined,
    tally.rewritten > 0
      ? `${tally.rewritten} ${pluralRu(tally.rewritten, "переписана", "переписаны", "переписано")} после отказа проверки`
      : undefined,
  ].filter((part): part is string => Boolean(part));

  return (
    <section className="sectionShell sectionRule filmEvidenceMap" aria-labelledby="evidence-map-title">
      <div className="sectionIndex">Доказательность / Карта опор</div>
      <h2 id="evidence-map-title">Путь от тезиса к источнику.</h2>
      <p className="sectionIntro">
        {researchDraft
          ? "Это исследовательский черновик: опоры собраны по вторичным источникам, сцены и таймкоды предварительные. После блокировки точного мастера каждое утверждение должно быть заново воспроизведено и привязано к проверенной сцене."
          : "Тезисы с привязками можно проследить до записей, сцен и источников. Наличие ссылки само по себе не проверяет каждое слово суждения."}
      </p>
      <p className="evidenceMapTally">
        {tally.records} {pluralRu(tally.records, "запись видна", "записи видны", "записей видно")} в реестре:{" "}
        {tallyParts.join(", ")}. {claimCount} {pluralRu(claimCount, "тезис", "тезиса", "тезисов")}{" "}
        ссылаются на {linkCount} {pluralRu(linkCount, "опору", "опоры", "опор")} — это {linkedRecordCount}{" "}
        {pluralRu(linkedRecordCount, "запись", "записи", "записей")}: одна запись может поддерживать несколько тезисов.
        Реестр считает записи, а не независимые проверки: у разных записей может быть общая основа.
        В него включены и записи, на которые пока не сослался ни один тезис
        {hiddenRecordCount > 0
          ? `; ${hiddenRecordCount} ${pluralRu(hiddenRecordCount, "запись", "записи", "записей")} скрыто до выбранного уровня спойлеров`
          : ""}
        .
      </p>
      {claimCount > 0 ? (
        <details className="evidenceMapDrawer">
          <summary className="evidenceMapDrawerSummary">
            <strong>Карта по тезисам · {claimCount}</strong>
            <small>{linkCount} связей · {linkedRecordCount} записей · раскрыть список</small>
          </summary>
          {compactCards ? (
            <p className="evidenceRegisterIntro">
              Все {claimCount} тезисов снабжены прямыми ссылками на записи реестра и кнопками «Карточка» в модулях разбора; при нажатии на любую запись ниже открывается полный список связанных тезисов.
            </p>
          ) : (
            <div className="evidenceMapList">
              {entries.map((entry, index) => (
                <details className="evidenceMapClaim" key={entry.id}>
                  <summary>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <strong>{entry.label}</strong>
                    <small>
                      {entry.support.evidenceIds.length} опор · {entry.support.counterevidenceIds?.length ?? 0} контропор ·{" "}
                      {new Set([...entry.support.evidenceIds, ...(entry.support.counterevidenceIds ?? [])]).size} записей
                    </small>
                  </summary>
                  <div className="evidenceMapCards">
                    {entry.support.evidenceIds.map((evidenceId) => (
                      <EvidenceCard
                        compact={compactCards}
                        counter={false}
                        evidenceById={evidenceById}
                        evidenceId={evidenceId}
                        key={`support-${evidenceId}`}
                        researchDraft={researchDraft}
                        scenesById={scenesById}
                        sourcesById={sourcesById}
                      />
                    ))}
                    {(entry.support.counterevidenceIds ?? []).map((evidenceId) => (
                      <EvidenceCard
                        compact={compactCards}
                        counter
                        evidenceById={evidenceById}
                        evidenceId={evidenceId}
                        key={`counter-${evidenceId}`}
                        researchDraft={researchDraft}
                        scenesById={scenesById}
                        sourcesById={sourcesById}
                      />
                    ))}
                  </div>
                </details>
              ))}
            </div>
          )}
        </details>
      ) : null}
      <EvidenceRegister
        compact={compactCards}
        evidence={registerRecords}
        researchDraft={researchDraft}
        scenesById={scenesById}
      />
    </section>
  );
}

/**
 * Every check the edition holds, not only the ones a claim happens to cite.
 *
 * The map above follows the argument, which means it shows what the argument
 * needed — six cards here, out of forty-seven records. A register sorted by the
 * film's own clock is the honest complement: it is the whole ledger, including the
 * records nobody has cited yet, so «проверено» can be counted instead of believed.
 */
function EvidenceRegister({
  compact,
  evidence,
  scenesById,
}: {
  compact?: boolean;
  evidence: EvidenceRecord[];
  scenesById: Map<string, SceneEntry>;
  researchDraft: boolean;
}) {
  if (evidence.length === 0) return null;

  const ordered = [...evidence].sort(
    (a, b) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0) || a.id.localeCompare(b.id),
  );
  const tally = tallyReviewBasis(ordered);

  return (
    <div className="evidenceRegister">
      <h3 id="evidence-register-title">Реестр проверок</h3>
      <p className="evidenceRegisterIntro">
        {ordered.length} видимых записей по ходу фильма. «Основа» показывает материал проверки — отдельные кадры,
        кадры предоставленного фрагмента или субтитры — либо отмечает, что он не записан. Выборочные наблюдения
        не заменяют непрерывный просмотр со звуком.
      </p>
      <EvidenceRegisterControls
        tableId="evidence-register-table"
        counts={{
          total: tally.records,
          seen: tally.seen,
          subtitle: tally.subtitle,
          rewritten: tally.rewritten,
          pending: tally.pending,
          refused: tally.refused,
          unrecorded: tally.unrecorded,
        }}
      />
      <p className="microLabel">На узком экране запись и её основа собраны вместе.</p>
      <div className="evidenceRegisterWrap" role="region" aria-label="Реестр проверок, горизонтальная прокрутка" tabIndex={0}>
        <table id="evidence-register-table" aria-labelledby="evidence-register-title">
          <caption className="visuallyHidden">
            Реестр проверок: таймкод, сцена, запись, материал и итог проверки
          </caption>
          <thead>
            <tr>
              <th scope="col">Запись</th>
              {compact ? null : (
                <>
                  <th className="evidenceRegisterExtra" scope="col">Таймкод</th>
                  <th className="evidenceRegisterExtra" scope="col">Сцена</th>
                  <th className="evidenceRegisterExtra" scope="col">Основа</th>
                  <th className="evidenceRegisterExtra" scope="col">Итог</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {ordered.map((record) => {
              const scene = record.sceneId ? scenesById.get(record.sceneId) : undefined;
              return (
                <tr
                  key={record.id}
                  data-evidence-row="true"
                  data-material={record.basis?.material ?? "missing"}
                  data-outcome={record.basis?.outcome ?? "missing"}
                  data-rewritten={record.basis?.refusedAncestor ? "true" : "false"}
                  id={`evidence-${record.id}`}
                  tabIndex={-1}
                >
                  <th scope="row">
                    {record.label}
                    <button
                      type="button"
                      className="telescopicLensChip"
                      data-evidence-lens={record.id}
                    >
                      Карточка
                    </button>
                    {compact && record.id !== "truman-ev-daycount" ? null : <p className="evidenceRegisterObservation">{record.observation}</p>}
                    <div className="evidenceRegisterMobileMeta" data-compact={compact ? "true" : undefined}>
                      {`Таймкод: ${record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)} · Сцена: `}
                      {scene ? <a href={`#scene-${scene.id}`}>{scene.shortLabel}</a> : "—"}
                      {record.basis ? (
                        <details className="evidenceRegisterBasis">
                          <summary>{`Основа: ${evidenceBasisMaterialLabels[record.basis.material]}`}</summary>
                          <EvidenceBasisLine basis={record.basis} />
                        </details>
                      ) : " · Основа: не записана"}
                      {`Итог: ${record.basis ? evidenceBasisOutcomeLabels[record.basis.outcome] : "нет записи в журнале"}${record.basis?.refusedAncestor ? " · переписана после отказа" : ""}`}
                    </div>
                  </th>
                  {compact ? null : (
                    <>
                      <td className="evidenceRegisterTime evidenceRegisterExtra">
                        {record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)}
                      </td>
                      <td className="evidenceRegisterExtra">{scene ? <a href={`#scene-${scene.id}`}>{scene.shortLabel}</a> : "—"}</td>
                      <td className="evidenceRegisterExtra">
                        {record.basis ? (
                          <details className="evidenceRegisterBasis">
                            <summary>{evidenceBasisMaterialLabels[record.basis.material]}</summary>
                            <EvidenceBasisLine basis={record.basis} />
                          </details>
                        ) : "не записана"}
                      </td>
                      <td className="evidenceRegisterExtra">
                        {record.basis ? evidenceBasisOutcomeLabels[record.basis.outcome] : "нет записи в журнале"}
                        {record.basis?.refusedAncestor ? " · переписана после отказа" : ""}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
