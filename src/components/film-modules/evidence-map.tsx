import type {
  ClaimSupport,
  EvidenceRecord,
  FilmModule,
  FilmSceneRecord,
  SourcesMethodModule,
} from "@/lib/film-package";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { tallyReviewBasis } from "@/lib/evidence-review";
import { readableSceneLabel, withheldSceneLabel } from "@/lib/scene-label";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { pluralRu } from "@/lib/plural-ru";
import {
  evidenceBasisCaveatLabels,
  evidenceBasisMaterialLabels,
  evidenceBasisOutcomeLabels,
  researchSourceRoleLabels,
  sourceKindLabels,
} from "@/lib/presentation-labels";
import { formatTimecode } from "@/lib/timecode";

type SupportEntry = {
  id: string;
  label: string;
  support: ClaimSupport;
};

type FilmEvidenceMapProps = {
  modules: FilmModule[];
  evidence: EvidenceRecord[];
  scenes: FilmSceneRecord[];
  sources: SourcesMethodModule["sources"];
  researchDraft: boolean;
  /** The reader's level. The register lists only records this level may see. */
  spoilerLevel: SpoilerLevel;
};

/**
 * A scene name is gated by its own level, not only by the scene's level: the
 * register is rendered outside the article's projection, so the name would
 * otherwise reach a reader the article still withholds it from.
 */
function sceneName(scene: FilmSceneRecord, spoilerLevel: SpoilerLevel): string {
  return readableSceneLabel(scene, spoilerLevel) ?? withheldSceneLabel(scene);
}

function addSupport(entries: SupportEntry[], id: string, label: string, support: ClaimSupport | undefined) {
  if (!support) return;
  if (support.evidenceIds.length === 0 && (support.counterevidenceIds?.length ?? 0) === 0) return;
  entries.push({ id, label, support });
};

function collectModuleSupports(module: FilmModule): SupportEntry[] {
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
  spoilerLevel,
}: {
  evidenceId: string;
  evidenceById: Map<string, EvidenceRecord>;
  scenesById: Map<string, FilmSceneRecord>;
  sourcesById: Map<string, SourcesMethodModule["sources"][number]>;
  counter: boolean;
  researchDraft: boolean;
  spoilerLevel: SpoilerLevel;
}) {
  const record = evidenceById.get(evidenceId);
  if (!record) return null;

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
      <h3>{record.label}</h3>
      <p>{record.observation}</p>
      <EvidenceBasisLine basis={record.basis} />
      <dl className="evidenceMapMeta">
        {scene ? <div><dt>Сцена</dt><dd>{sceneName(scene, spoilerLevel)}</dd></div> : null}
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
  evidence,
  scenes,
  sources,
  researchDraft,
  spoilerLevel,
}: FilmEvidenceMapProps) {
  const entries = modules.flatMap(collectModuleSupports);
  const registerRecords = evidence.filter((record) =>
    canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  if (entries.length === 0 && registerRecords.length === 0) return null;

  const evidenceById = new Map(registerRecords.map((record) => [record.id, record]));
  const scenesById = new Map(scenes
    .filter((scene) => canRevealSpoiler(spoilerLevel, scene.spoilerLevel))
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
  // The register and its tally describe only records visible at this level.
  // Counts of hidden entries are reported separately, without their labels or basis.
  const hiddenRecordCount = evidence.length - registerRecords.length;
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
        {tallyParts.join(", ")}. {entries.length} {pluralRu(entries.length, "тезис", "тезиса", "тезисов")}{" "}
        ссылаются на {links} {pluralRu(links, "опору", "опоры", "опор")} — это {linkedIds.size}{" "}
        {pluralRu(linkedIds.size, "запись", "записи", "записей")}: одна запись может поддерживать несколько тезисов.
        Реестр считает записи, а не независимые проверки: у разных записей может быть общая основа.
        В него включены и записи, на которые пока не сослался ни один тезис
        {hiddenRecordCount > 0
          ? `; ${hiddenRecordCount} ${pluralRu(hiddenRecordCount, "запись", "записи", "записей")} скрыто до выбранного уровня спойлеров`
          : ""}
        .
        {/* The same fact is on every card, but inside a collapsed disclosure.
            Said once, in the open, it is a property of the ledger rather than
            a footnote the reader has to assemble from 53 cards. */}
        {tally.unsigned > 0
          ? ` ${tally.unsigned === tally.records - tally.unrecorded
              ? "Ни в одной записи"
              : `В ${tally.unsigned} ${pluralRu(tally.unsigned, "записи", "записях", "записях")}`} журнал не указывает, кто проверял и когда: основа без подписи не может читаться как самая надёжная.`
          : ""}
      </p>
      <div className="evidenceMapList">
        {entries.map((entry, index) => (
          <details className="evidenceMapClaim" key={entry.id} open={index === 0}>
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
                  counter={false}
                  evidenceById={evidenceById}
                  evidenceId={evidenceId}
                  key={`support-${evidenceId}`}
                  researchDraft={researchDraft}
                  scenesById={scenesById}
                  sourcesById={sourcesById}
                  spoilerLevel={spoilerLevel}
                />
              ))}
              {(entry.support.counterevidenceIds ?? []).map((evidenceId) => (
                <EvidenceCard
                  counter
                  evidenceById={evidenceById}
                  evidenceId={evidenceId}
                  key={`counter-${evidenceId}`}
                  researchDraft={researchDraft}
                  scenesById={scenesById}
                  sourcesById={sourcesById}
                  spoilerLevel={spoilerLevel}
                />
              ))}
            </div>
          </details>
        ))}
      </div>
      <EvidenceRegister
        evidence={registerRecords}
        researchDraft={researchDraft}
        scenesById={scenesById}
        spoilerLevel={spoilerLevel}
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
  evidence,
  scenesById,
  spoilerLevel,
}: {
  evidence: EvidenceRecord[];
  scenesById: Map<string, FilmSceneRecord>;
  researchDraft: boolean;
  spoilerLevel: SpoilerLevel;
}) {
  if (evidence.length === 0) return null;

  const ordered = [...evidence].sort(
    (a, b) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0) || a.id.localeCompare(b.id),
  );

  return (
    <div className="evidenceRegister">
      <h3 id="evidence-register-title">Реестр проверок</h3>
      <p className="evidenceRegisterIntro">
        {ordered.length} видимых записей по ходу фильма. «Основа» показывает материал проверки — отдельные кадры,
        кадры предоставленного фрагмента или субтитры — либо отмечает, что он не записан. Выборочные наблюдения
        не заменяют непрерывный просмотр со звуком.
      </p>
      <p className="microLabel">На узком экране запись и её основа собраны вместе.</p>
      <div className="evidenceRegisterWrap" role="region" aria-label="Реестр проверок, горизонтальная прокрутка" tabIndex={0}>
        <table aria-labelledby="evidence-register-title">
          <caption className="visuallyHidden">
            Реестр проверок: таймкод, сцена, запись, материал и итог проверки
          </caption>
          <thead>
            <tr>
              <th scope="col">Запись</th>
              <th className="evidenceRegisterExtra" scope="col">Таймкод</th>
              <th className="evidenceRegisterExtra" scope="col">Сцена</th>
              <th className="evidenceRegisterExtra" scope="col">Основа</th>
              <th className="evidenceRegisterExtra" scope="col">Итог</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((record) => {
              const scene = record.sceneId ? scenesById.get(record.sceneId) : undefined;
              return (
                <tr
                  key={record.id}
                  data-outcome={record.basis?.outcome ?? "missing"}
                  // The register row is the one canonical target for a record: the
                  // same record can appear as a card under six claims, and six cards
                  // carrying one id is invalid HTML that lands the reader somewhere
                  // arbitrary. Cards stay visual; the row owns «#evidence-<id>».
                  id={`evidence-${record.id}`}
                  tabIndex={-1}
                >
                  <th scope="row">
                    {record.label}
                    <p className="evidenceRegisterObservation">{record.observation}</p>
                    <div className="evidenceRegisterMobileMeta">
                      <span>Таймкод: {record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)}</span>
                      <span>Сцена: {scene ? <a href={`#scene-${scene.id}`}>{sceneName(scene, spoilerLevel)}</a> : "—"}</span>
                      {record.basis ? (
                        <details className="evidenceRegisterBasis">
                          <summary>Основа: {evidenceBasisMaterialLabels[record.basis.material]}</summary>
                          <EvidenceBasisLine basis={record.basis} />
                        </details>
                      ) : <span>Основа: не записана</span>}
                      <span>Итог: {record.basis ? evidenceBasisOutcomeLabels[record.basis.outcome] : "нет записи в журнале"}{record.basis?.refusedAncestor ? ` · ${evidenceBasisCaveatLabels.refusedAncestor}` : ""}</span>
                    </div>
                  </th>
                  <td className="evidenceRegisterTime evidenceRegisterExtra">
                    {record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)}
                  </td>
                  <td className="evidenceRegisterExtra">{scene ? <a href={`#scene-${scene.id}`}>{sceneName(scene, spoilerLevel)}</a> : "—"}</td>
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
                    {record.basis?.refusedAncestor ? ` · ${evidenceBasisCaveatLabels.refusedAncestor}` : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
