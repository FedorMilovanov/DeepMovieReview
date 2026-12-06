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
import { ClaimLedgerNote } from "@/components/claim-ledger-note";
import { canRevealSpoiler, type SpoilerLevel } from "@/lib/spoilers";
import { illustrationView } from "@/data/film-illustrations";
import {
  accessibleImageAlt,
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
  /** Reader's level: an anchor above it must not be rendered, even as a title. */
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
  const revealable = (record: EvidenceRecord) =>
    !context.spoilerLevel || canRevealSpoiler(context.spoilerLevel, record.spoilerLevel);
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
    <ul className="characterAnchors" aria-label="Опора этого тезиса">
      {anchors.map(({ record, counter }) => (
        <li key={record.id} data-counter={counter || undefined}>
          <a href={`#evidence-${record.id}`}>
            {context?.formatTimecode && record.timestampSeconds !== undefined ? (
              <span className="characterAnchorTime">{context.formatTimecode(record.timestampSeconds)}</span>
            ) : null}
            <span className="characterAnchorLabel">{counter ? "Контропора: " : ""}{record.label}</span>
          </a>
        </li>
      ))}
    </ul>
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

export function StoryModuleView({
  module,
  context,
}: {
  module: StoryModule;
  context?: FilmModuleRenderContext;
}) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmModuleStory">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <p className="sectionIntro">{module.summary}</p>
      <ClaimLedgerNote support={module.summarySupport} evidenceById={context?.evidenceById} claim="Весь сюжет" />
      <ol className="storyTrack">
        {module.beats.map((beat, index) => (
          <li key={beat.id}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <strong>{beat.label}</strong>
              <p>{beat.summary}</p>
              <ClaimLedgerNote support={beat.support} evidenceById={context?.evidenceById} claim={beat.label} />
            </div>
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
                  <img src={art.src} srcSet={art.srcSet} sizes="(max-width: 700px) 100vw, 33vw" alt={accessibleImageAlt(art.alt)} width={art.width} height={art.height} loading="lazy" decoding="async" />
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
              <dl>
                <div><dt>Хочет</dt><dd>{character.wants}</dd></div>
                <div><dt>Боится</dt><dd>{character.fears}</dd></div>
                {character.loyalties ? <div><dt>Верен</dt><dd>{character.loyalties}</dd></div> : null}
                {character.believes ? <div><dt>Верит</dt><dd>{character.believes}</dd></div> : null}
                {character.selfDeception ? <div><dt>Самообман</dt><dd>{character.selfDeception}</dd></div> : null}
                {character.arcSummary ? <div><dt>Арка</dt><dd>{character.arcSummary}</dd></div> : null}
                {character.unchanged ? <div><dt>Не меняется</dt><dd>{character.unchanged}</dd></div> : null}
                {character.arcCredibility ? (
                  <div>
                    <dt>Дуга</dt>
                    <dd>
                      <span className="microLabel inlineLabel">{arcCredibilityLabels[character.arcCredibility.level]}</span>
                      {character.arcCredibility.note}
                    </dd>
                  </div>
                ) : null}
                {character.roleInArgument ? <div><dt>Роль</dt><dd>{character.roleInArgument}</dd></div> : null}
                {character.counterpoint ? <div><dt>Другая перспектива</dt><dd>{character.counterpoint}</dd></div> : null}
                <div><dt>Противоречие</dt><dd>{character.contradiction}</dd></div>
              </dl>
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
          <ClaimLedgerNote support={module.summarySupport} evidenceById={context?.evidenceById} claim={module.label} />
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

export function FamilyYouthModuleView({ module, context }: { module: FamilyYouthModule; context?: FilmModuleRenderContext }) {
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
            <ClaimLedgerNote stated={observation.confidence} support={observation.support} evidenceById={context?.evidenceById} />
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

export function MeaningModuleView({ module, context }: { module: MeaningModule; context?: FilmModuleRenderContext }) {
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
        <div>
          <span>Достоверность</span><strong>{confidenceLabels[module.confidence]}</strong>
          <ClaimLedgerNote stated={module.confidence} support={module.support} evidenceById={context?.evidenceById} />
        </div>
      </div>
    </section>
  );
}

export function TeachingSignalsModuleView({ module, context }: { module: TeachingSignalsModule; context?: FilmModuleRenderContext }) {
  return (
    <section id={module.id} className="sectionShell sectionRule filmModule filmTeachingSignals">
      <ModuleHeader eyebrow={module.eyebrow} heading={module.heading} />
      <div className="filmSignalList">
        {module.signals.map((signal, index) => (
          <article key={signal.id}>
            <span className="filmSignalIndex">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <span className="microLabel">{teachingSignalLabels[signal.type]} · {confidenceLabels[signal.confidence]}</span>
              <ClaimLedgerNote stated={signal.confidence} support={signal.support} evidenceById={context?.evidenceById} />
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
            <ClaimLedgerNote stated={observation.confidence} support={observation.support} evidenceById={context?.evidenceById} />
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
              <ClaimLedgerNote stated={assessment.confidence} support={assessment.support} evidenceById={context?.evidenceById} />
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** The autopsy's evidence voice: its anchors, each of which the schema already
 *  proves belongs to the autopsy scene and stays inside its spoiler level. */
function autopsySupport(module: AutopsyModule): ClaimSupport | undefined {
  const ids = (module.anchors ?? []).map((anchor) => anchor.evidenceId);
  return ids.length > 0 ? { evidenceIds: ids } : undefined;
}

export function AutopsyModuleView({
  module,
  context,
}: {
  module: AutopsyModule;
  context?: FilmModuleRenderContext;
}) {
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
        {/* The anchors ARE the claim's support — the schema routes an autopsy's
            evidence through `anchors[].evidenceId`, not through `support` — so the
            reading is derived from them rather than from a second hand-written
            citation list. The stored `confidence` stays in the schema (the publish
            gate requires it) but is not printed here: it disagrees with its own
            register, and the ruling in 7256944353 is that a derived grade is still
            a grade, not the address the reader is given. */}
        <ClaimLedgerNote
          support={autopsySupport(module)}
          evidenceById={context?.evidenceById}
          claim={module.sceneLabel}
        />
        {module.counterevidence ? <p className="sectionIntro">Контрдоказательство: {module.counterevidence}</p> : null}
      </div>
    </section>
  );
}

export function DecisionModuleView({ module, context }: { module: DecisionModule; context?: FilmModuleRenderContext }) {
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
          <ClaimLedgerNote stated={module.editorialJudgment.confidence} support={module.editorialJudgment.support} evidenceById={context?.evidenceById} />
          <p>{module.editorialJudgment.claim}</p>
          {module.editorialJudgment.qualification ? <p className="filmCounterevidence">{module.editorialJudgment.qualification}</p> : null}
        </article>
      ) : null}
    </section>
  );
}

export function MoralAnalysisModuleView({ module, context }: { module: MoralAnalysisModule; context?: FilmModuleRenderContext }) {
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
            <ClaimLedgerNote stated={event.confidence} support={event.support} evidenceById={context?.evidenceById} />
            <h3>{event.act}</h3>
            <dl className="filmMoralEventGrid">
              {event.target ? <div><dt>Объект</dt><dd>{event.target}</dd></div> : null}
              {event.motive ? <div><dt>Мотив</dt><dd>{event.motive}</dd></div> : null}
              {event.intention ? <div><dt>Намерение</dt><dd>{event.intention}</dd></div> : null}
              {event.knowledge ? <div><dt>Знание</dt><dd>{event.knowledge}</dd></div> : null}
              {event.freedom ? <div><dt>Свобода</dt><dd>{event.freedom}</dd></div> : null}
              {event.pressure ? <div><dt>Давление</dt><dd>{event.pressure}</dd></div> : null}
              {event.foreseeability ? <div><dt>Предвидимость</dt><dd>{event.foreseeability}</dd></div> : null}
              {event.consequence ? <div><dt>Последствие</dt><dd>{event.consequence}</dd></div> : null}
              {event.responsibility ? <div><dt>Ответственность</dt><dd>{event.responsibility}</dd></div> : null}
              {event.severity ? <div><dt>Тяжесть проступка</dt><dd>{moralSeverityLabels[event.severity]}</dd></div> : null}
              {event.culpability ? <div><dt>Виновность</dt><dd>{moralCulpabilityLabels[event.culpability]}</dd></div> : null}
              {event.repentance ? <div><dt>Раскаяние / искупление</dt><dd>{repentanceLabels[event.repentance]}</dd></div> : null}
              <div><dt>Позиция повествования</dt><dd>{moralNarrativeStanceLabels[event.narrativeStance]}</dd></div>
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BiblicalSynthesisModuleView({
  module,
  context,
}: {
  module: BiblicalSynthesisModule;
  context?: FilmModuleRenderContext;
}) {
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
      {/* The film observation above is the claim; the Scripture is the norm it
          is measured against and is not a film-evidence reading. */}
      <ClaimLedgerNote support={module.support} evidenceById={context?.evidenceById} claim="Наблюдение по фильму" />
    </section>
  );
}

export function SourcesMethodModuleView({ module }: { module: SourcesMethodModule }) {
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
        {module.sources.map((source) => (
          <li key={source.id}>
            <span className="microLabel">{sourceKindLabels[source.kind]}{source.researchRole ? ` · ${researchSourceRoleLabels[source.researchRole]}` : ""}</span>
            <div>
              {source.href ? <a href={source.href}>{source.label}</a> : <strong>{source.label}</strong>}
              {source.locator ? <p>{source.locator}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
