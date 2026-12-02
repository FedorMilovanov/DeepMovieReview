import type {
  AutopsyModule,
  ClaimSupport,
  EvidenceRecord,
  BiblicalSynthesisModule,
  CharactersModule,
  CraftModule,
  DecisionModule,
  FamilyYouthModule,
  MeaningModule,
  MoralAnalysisModule,
  PermissionModule,
  RelationshipModule,
  SourcesMethodModule,
  StoryModule,
  TeachingSignalsModule,
} from "@/lib/film-package";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { illustrationView } from "@/data/film-illustrations";
import {
  arcCredibilityLabels,
  characterPresentationLabels,
  confidenceLabels,
  craftMechanismLabels,
  decisionKnowledgeLabels,
  decisionPressureLabels,
  identificationLabels,
  moralCulpabilityLabels,
  moralNarrativeStanceLabels,
  moralSeverityLabels,
  moralValenceLabels,
  narrativePermissionLabels,
  pressureKindLabels,
  pressureStrengthLabels,
  repentanceLabels,
  socialFormationLabels,
  researchSourceRoleLabels,
  sourceKindLabels,
  teachingSignalLabels,
} from "@/lib/presentation-labels";

/**
 * Everything a module may need in order to show its own proof.
 *
 * Modules hold claims; claims hold evidence ids. Rendering the id would be a
 * dead end for a reader, so the list resolves each id to the record and each
 * record to an anchor in the evidence map. When a resolver is missing the card
 * degrades to text — it never invents a label or a timecode.
 */
export type FilmModuleRenderContext = {
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  formatTimecode?: (seconds: number) => string;
  /**
   * Reader's level: an anchor above it must not be rendered, even as a title.
   * Omitting it means NONE, not "no boundary" — see `resolveSupport`.
   */
  spoilerLevel?: SpoilerLevel;
  /** Already-projected production/context sources; never film evidence. */
  sourcesById?: ReadonlyMap<string, SourcesMethodModule["sources"][number]>;
};

type ResolvedSupport = { record: EvidenceRecord; counter: boolean };

function resolveSupport(
  support: ClaimSupport | undefined,
  context: FilmModuleRenderContext | undefined,
): ResolvedSupport[] {
  if (!support || !context?.evidenceById) return [];
  // Fail closed. An absent level used to mean "reveal everything", so a caller
  // that forgot one prop published every anchor above the reader's boundary.
  // Measured on the fixture package: without a level the rendered modules
  // emitted «Material concealment» (MINOR) at NONE and «Repair requires truth»
  // (MAJOR) at MINOR. An unknown level is the strictest one, never the loosest.
  const revealable = (record: EvidenceRecord) =>
    canRevealSpoiler(context.spoilerLevel ?? "NONE", record.spoilerLevel);
  const resolved: ResolvedSupport[] = [];
  for (const id of support.evidenceIds) {
    const record = context.evidenceById.get(id);
    if (record && revealable(record)) resolved.push({ record, counter: false });
  }
  for (const id of support.counterevidenceIds ?? []) {
    const record = context.evidenceById.get(id);
    if (record && revealable(record)) resolved.push({ record, counter: true });
  }
  return resolved;
}

function CharacterAnchors({
  support,
  context,
}: {
  support: ClaimSupport | undefined;
  context?: FilmModuleRenderContext;
}) {
  const anchors = resolveSupport(support, context);
  if (anchors.length === 0) return null;
  return (
    <div className="characterAnchors" role="group" aria-label="Опора этого тезиса">
      {anchors.map(({ record, counter }) => (
        <a key={record.id} href={`#evidence-${record.id}`} data-counter={counter || undefined}>
          {context?.formatTimecode && record.timestampSeconds !== undefined
            ? `${context.formatTimecode(record.timestampSeconds)} · `
            : ""}
          {counter ? "Контропора: " : ""}
          {record.label}
        </a>
      ))}
    </div>
  );
}

function ModuleHeader({ eyebrow, heading }: { eyebrow?: string; heading: string }) {
  return (
    <>
      <div className="sectionIndex">{eyebrow ?? "Разбор"}</div>
      <h2>{heading}</h2>
    </>
  );
}

export function StoryModuleView({ module }: { module: StoryModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmModuleStory">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <p className="sectionIntro">{module.summary}</p>
      <ol className="storyTrack">
        {module.beats.map((beat, index) => (
          <li key={beat.id}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div><strong>{beat.label}</strong><p>{beat.summary}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function CharactersModuleView({
  module,
  context,
}: {
  module: CharactersModule;
  context?: FilmModuleRenderContext;
}) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="characterGrid">
        {module.characters.map((character) => {
          const art = character.visual ? illustrationView(character.visual.assetId) : undefined;
          return (
          <article id={`character-${character.id}`} className="characterCard" key={character.id}>
            {art && character.visual ? (
              <figure className="characterVisual">
                <picture>
                  {art.sources.map((source) => <source key={source.type} srcSet={source.srcSet} sizes="(max-width: 700px) 100vw, 33vw" type={source.type} />)}
                  <img src={art.src} srcSet={art.srcSet} sizes="(max-width: 700px) 100vw, 33vw" alt={`Иллюстрация ИИ, не кадр из фильма. ${art.alt}`} width={art.width} height={art.height} loading="lazy" decoding="async" />
                </picture>
                <figcaption>{character.visual.caption}</figcaption>
              </figure>
            ) : null}
            <div className="characterCardHead">
              <h3>{character.name}</h3>
              {character.presentation || character.identification ? (
                <p className="characterPresentation">
                  {character.presentation ? (
                    <span className="characterTrait">
                      <span className="microLabel">Подача</span>
                      {characterPresentationLabels[character.presentation]}
                    </span>
                  ) : null}
                  {character.identification ? (
                    <span className="characterTrait">
                      <span className="microLabel">Идентификация</span>
                      {identificationLabels[character.identification]}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
            <p className="characterThesis">{character.contradiction}</p>
            <CharacterAnchors context={context} support={character.profileSupport} />
            <CharacterAnchors context={context} support={character.interpretiveSupport} />
            <details className="characterDetails" open>
              <summary>Разбор по полям</summary>
              <div><b>Хочет</b>{character.wants}</div>
              <div><b>Боится</b>{character.fears}</div>
              {character.loyalties ? <div><b>Верен</b>{character.loyalties}</div> : null}
              {character.believes ? <div><b>Верит</b>{character.believes}</div> : null}
              {character.selfDeception ? <div><b>Самообман</b>{character.selfDeception}</div> : null}
              {character.arcSummary ? <div><b>Арка</b>{character.arcSummary}</div> : null}
              {character.unchanged ? <div><b>Не меняется</b>{character.unchanged}</div> : null}
              {character.arcCredibility ? (
                <div>
                  <b>Дуга</b>
                  {`${arcCredibilityLabels[character.arcCredibility.level]} · ${character.arcCredibility.note}`}
                </div>
              ) : null}
              {character.roleInArgument ? <div><b>Роль</b>{character.roleInArgument}</div> : null}
              {character.counterpoint ? <div><b>Другая перспектива</b>{character.counterpoint}</div> : null}
              <div><b>Противоречие</b>{character.contradiction}</div>
            </details>
          </article>
          );
        })}
      </div>
    </section>
  );
}

const relationshipDimensionLabels = {
  TRUST: "Доверие",
  TRUTHFULNESS: "Правда",
  POWER: "Власть",
  BOUNDARIES: "Границы",
  RESPONSIBILITY: "Ответственность",
  REPAIR: "Восстановление",
} as const;

export function RelationshipModuleView({ module, context }: { module: RelationshipModule; context?: FilmModuleRenderContext }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="relationshipPanel">
        <div>
          <span className="microLabel">{module.label}</span>
          <p>{module.summary}</p>
        </div>
        <ol className="relationshipTrace">
          {module.events.map((event) => (
            <li className={`traceEvent trace-${event.tone}`} key={event.id}>
              <span className="traceDot" aria-hidden="true" />
              <div>
                <strong>{event.label}</strong><p>{event.change}</p>
                {event.dimensions?.length ? (
                  <dl className="relationshipDimensions" aria-label="Как меняется связь">
                    {event.dimensions.map((shift) => (
                      <div key={shift.dimension}>
                        <dt>{relationshipDimensionLabels[shift.dimension]}</dt>
                        <dd><span>До:</span> {shift.before}</dd>
                        <dd><span>После:</span> {shift.after}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                <CharacterAnchors support={event.support} context={context} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FamilyYouthModuleView({ module }: { module: FamilyYouthModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmFormation">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      {module.summary ? <p className="sectionIntro">{module.summary}</p> : null}
      <div className="filmObservationGrid">
        {module.observations.map((observation) => (
          <article key={observation.id}>
            <div className="filmObservationMeta">
              <span>{socialFormationLabels[observation.domain]}</span>
              <span>Достоверность / {confidenceLabels[observation.confidence]}</span>
            </div>
            <h3>{observation.subject}</h3>
            <p>{observation.claim}</p>
            {observation.counterevidence ? (
              <p className="filmCounterevidence"><strong>Контрдоказательство</strong> {observation.counterevidence}</p>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

export function MeaningModuleView({ module }: { module: MeaningModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule meaningSection">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <p className="microLabel">Вопрос</p>
      <h3 className="filmModuleQuestion">{module.question}</h3>
      <div className="meaningGrid">
        <div><span>Тема</span><strong>{module.theme}</strong></div>
        <div><span>Предполагаемый тезис</span><strong>{module.apparentClaim}</strong></div>
        <div><span>Другая перспектива</span><strong>{module.counterevidence}</strong></div>
        {module.additionalReading ? <div><span>После просмотра · контрдовод</span><strong>{module.additionalReading.text}</strong></div> : null}
        <div><span>Достоверность</span><strong>{confidenceLabels[module.confidence]}</strong></div>
      </div>
    </section>
  );
}

export function TeachingSignalsModuleView({ module }: { module: TeachingSignalsModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmTeachingSignals">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="filmSignalList">
        {module.signals.map((signal, index) => (
          <article key={signal.id}>
            <span className="filmSignalIndex">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <span className="microLabel">{teachingSignalLabels[signal.type]} · {confidenceLabels[signal.confidence]}</span>
              <h3>{signal.subject}</h3>
              <p>{signal.interpretation}</p>
              {signal.counterevidence ? (
                <p className="filmCounterevidence"><strong>Контрдоказательство</strong> {signal.counterevidence}</p>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function PermissionModuleView({ module }: { module: PermissionModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="permissionField">
        {module.assessments.map((assessment) => (
          <article key={assessment.id}>
            <span className="permissionState">{narrativePermissionLabels[assessment.state]}</span>
            <h3>{assessment.subject}</h3>
            <p>{assessment.rationale}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CraftModuleView({ module, context }: { module: CraftModule; context?: FilmModuleRenderContext }) {
  const pressureAssessments = module.pressureAssessments ?? [];
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmCraft">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="filmCraftGrid">
        {module.observations.map((observation) => (
          <article key={observation.id}>
            <div className="filmObservationMeta">
              <span>{craftMechanismLabels[observation.mechanism]}</span>
              <span>Достоверность / {confidenceLabels[observation.confidence]}</span>
            </div>
            <p>{observation.observation}</p>
            <strong>{observation.interpretiveEffect}</strong>
            {observation.support ? <CharacterAnchors support={observation.support} context={context} /> : null}
            {observation.detail ? (
              <details className="filmCraftDetail">
                <summary>{observation.detail.summary}</summary>
                <p><b>На экране по источнику.</b> {observation.detail.screen}</p>
                <p><b>На съёмке.</b> {observation.detail.production}</p>
                <p><b>После съёмки.</b> {observation.detail.postProduction}</p>
                <blockquote>«{observation.detail.quote}» <cite>— {observation.detail.attribution}</cite></blockquote>
              </details>
            ) : null}
            {observation.contextSourceIds?.length ? (
              <p className="filmCraftSources">Производственный источник (внешняя страница может содержать спойлеры):{" "}
                {observation.contextSourceIds.flatMap((id) => {
                  const source = context?.sourcesById?.get(id);
                  return source?.href ? [<a key={id} href={source.href}>{source.label} →</a>] : [];
                })}
              </p>
            ) : null}
          </article>
        ))}
      </div>
      {pressureAssessments.length > 0 ? (
        <div className="filmPressureGrid">
          {pressureAssessments.map((assessment) => (
            <article key={assessment.id}>
              <span className="microLabel">{pressureKindLabels[assessment.kind]} давление{assessment.level ? ` / ${pressureStrengthLabels[assessment.level]}` : ""}</span>
              <p>{assessment.rationale}</p>
              <small>Достоверность / {confidenceLabels[assessment.confidence]}</small>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function AutopsyModuleView({ module }: { module: AutopsyModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule autopsySection">
      <div className="sectionIndex">{module.eyebrow ?? "Вскрытие сцены"}</div>
      <div className="autopsyFrame" aria-hidden="true">
        <span>{module.sceneLabel}</span>
        <div className="autopsyCrosshair" />
      </div>
      <div className="autopsyCopy">
        <h2>{module.heading}</h2>
        <dl className="autopsyGrid">
          <div><dt>Акт</dt><dd>{module.act}</dd></div>
          <div><dt>Мотив</dt><dd>{module.motive}</dd></div>
          <div><dt>Знание</dt><dd>{module.knowledge}</dd></div>
          <div><dt>Давление</dt><dd>{module.pressure}</dd></div>
          <div><dt>Последствие</dt><dd>{module.consequence}</dd></div>
        </dl>
        <p><strong>Тезис:</strong> {module.claim}</p>
        {module.counterevidence ? <p className="sectionIntro">Контрдоказательство: {module.counterevidence}</p> : null}
      </div>
    </section>
  );
}

export function DecisionModuleView({ module }: { module: DecisionModule }) {
  const knownFacts = module.facts.filter(
    (fact) => fact.knowledgeState === "KNOWN_TO_CHARACTER" || fact.knowledgeState === "REASONABLY_INFERABLE",
  );
  const withheldFacts = module.facts.filter(
    (fact) => fact.knowledgeState === "UNKNOWN_AT_TIME" || fact.knowledgeState === "REVEALED_LATER",
  );

  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmDecision">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <h3 className="filmModuleQuestion">{module.prompt}</h3>
      <div className="filmDecisionOptions">
        {module.options.map((option) => (
          <article key={option.id} data-available={option.availableAtDecisionTime}>
            <span className="microLabel">{option.availableAtDecisionTime ? "Доступно тогда" : "Недоступно тогда"}</span>
            <strong>{option.label}</strong>
            {option.description ? <p>{option.description}</p> : null}
          </article>
        ))}
      </div>
      <div className="filmKnowledgeGrid">
        <article>
          <span className="microLabel">Известно / выводимо тогда</span>
          {knownFacts.map((fact) => <p key={fact.id}><strong>{decisionKnowledgeLabels[fact.knowledgeState]}</strong> {fact.text}</p>)}
        </article>
        <article className="filmKnowledgeFog">
          <span className="microLabel">Неизвестно / раскрыто позже</span>
          {withheldFacts.map((fact) => <p key={fact.id}><strong>{decisionKnowledgeLabels[fact.knowledgeState]}</strong> {fact.text}</p>)}
        </article>
      </div>
      <div className="filmDecisionContext">
        <article>
          <span className="microLabel">Давления</span>
          {module.pressures.map((pressure) => <p key={pressure.id}><strong>{decisionPressureLabels[pressure.kind]}</strong> {pressure.summary}</p>)}
        </article>
        <article>
          <span className="microLabel">Обязанности / блага</span>
          {module.dutiesOrGoods.map((duty) => <p key={duty.id}><strong>{duty.label}</strong>{duty.summary ? ` ${duty.summary}` : ""}</p>)}
        </article>
      </div>
      {module.editorialJudgment ? (
        <article className="filmDecisionJudgment">
          <span className="microLabel">Позиция редакции / {confidenceLabels[module.editorialJudgment.confidence]}</span>
          <p>{module.editorialJudgment.claim}</p>
          {module.editorialJudgment.qualification ? <p className="filmCounterevidence">{module.editorialJudgment.qualification}</p> : null}
        </article>
      ) : null}
    </section>
  );
}

export function MoralAnalysisModuleView({ module }: { module: MoralAnalysisModule }) {
  const wrongdoingCount = module.events.filter((event) => event.valence === "WRONGDOING").length;

  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmMoralAnalysis">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      {module.summary ? <p className="sectionIntro">{module.summary}</p> : null}
      <div className="filmMoralLedgerMeta" role="group" aria-label="Сводка видимых моральных событий">
        <div><span>Видимые значимые события</span><strong>{module.events.length}</strong></div>
        <div><span>Видимые проступки</span><strong>{wrongdoingCount}</strong></div>
        <p>Подсчёт событий носит описательный характер и никогда не используется как мера тяжести, качества фильма или одобрения со стороны повествования.</p>
      </div>
      <ol className="filmMoralLedger">
        {module.events.map((event, index) => (
          <li key={event.id}>
            <div className="filmMoralEventTopline">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <span>{event.category}</span>
              <span>{moralValenceLabels[event.valence]}</span>
              <span>Достоверность / {confidenceLabels[event.confidence]}</span>
            </div>
            <h3>{event.act}</h3>
            <div className="filmMoralEventGrid">
              {event.target ? <div><b>Объект</b>{event.target}</div> : null}
              {event.motive ? <div><b>Мотив</b>{event.motive}</div> : null}
              {event.intention ? <div><b>Намерение</b>{event.intention}</div> : null}
              {event.knowledge ? <div><b>Знание</b>{event.knowledge}</div> : null}
              {event.freedom ? <div><b>Свобода</b>{event.freedom}</div> : null}
              {event.pressure ? <div><b>Давление</b>{event.pressure}</div> : null}
              {event.foreseeability ? <div><b>Предвидимость</b>{event.foreseeability}</div> : null}
              {event.consequence ? <div><b>Последствие</b>{event.consequence}</div> : null}
              {event.responsibility ? <div><b>Ответственность</b>{event.responsibility}</div> : null}
              {event.severity ? <div><b>Тяжесть проступка</b>{moralSeverityLabels[event.severity]}</div> : null}
              {event.culpability ? <div><b>Виновность</b>{moralCulpabilityLabels[event.culpability]}</div> : null}
              {event.repentance ? <div><b>Раскаяние / искупление</b>{repentanceLabels[event.repentance]}</div> : null}
              <div><b>Позиция повествования</b>{moralNarrativeStanceLabels[event.narrativeStance]}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BiblicalSynthesisModuleView({ module }: { module: BiblicalSynthesisModule }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule biblicalSection">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <ol className="synthesisSteps">
        <li><span>Наблюдение</span><p>{module.observation}</p></li>
        <li><span>Принцип</span><p>{module.principle}</p></li>
        <li><span>Писание</span><p>{module.scriptureRefs.join(" · ")}</p></li>
        <li><span>Применение</span><p>{module.application}</p></li>
        <li><span>Оговорка</span><p>{module.qualification}</p></li>
      </ol>
    </section>
  );
}

export function SourcesMethodModuleView({
  module,
  context,
}: {
  module: SourcesMethodModule;
  context?: FilmModuleRenderContext;
}) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmSourcesMethod">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="filmMethodMeta">
        <div><span>Методология</span><strong>{module.methodologyVersion}</strong></div>
        <div><span>Редакционная ревизия</span><strong>{module.editorialRevision}</strong></div>
        <div><span>Издание / статус</span><strong>{module.analyzedEdition}</strong></div>
        <div><span>Дата редакционной ревизии</span><strong>{module.lastReviewedAt ?? "Не опубликовано"}</strong></div>
      </div>
      {module.hiddenSourceCount ? (
        <p className="sectionIntro">Ещё {module.hiddenSourceCount} источников скрыто до полного уровня спойлеров: заголовки и описания могут раскрывать сюжет.</p>
      ) : null}
      <p className="sectionIntro">Внешние страницы могут содержать спойлеры, даже если название ссылки их не раскрывает.</p>
      <ol className="filmSourceList">
        {module.sources.map((source) => {
          const resolved = context?.sourcesById?.get(source.id) ?? source;
          const label = source.label || resolved.label;
          const href = source.href ?? resolved.href;
          const role = source.researchRole ?? resolved.researchRole;
          return (
            <li key={source.id}>
              <span className="microLabel">{sourceKindLabels[source.kind]}{role ? ` · ${researchSourceRoleLabels[role]}` : ""}</span>
              <div>
                {href ? <a href={href}>{label}</a> : <strong>{label}</strong>}
                {source.locator ? ` — ${source.locator}` : ""}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
