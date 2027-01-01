"use client";

import { ChapterList } from "@/components/scripture-text";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ProjectedInvestigationMechanic } from "@/lib/film-investigation";
import type {
  ActProgressPatch,
  ActProgressRecord,
} from "@/lib/investigation-state";
import { COMPARISON_DIMENSIONS, assertNever } from "@/lib/film-package";
import {
  decisionKnowledgeLabels,
  decisionPressureLabels,
} from "@/lib/presentation-labels";
import styles from "./investigation.module.css";

type Props = {
  mechanic: Exclude<
    ProjectedInvestigationMechanic,
    { kind: "evidence-triangulation" }
  >;
  progress?: ActProgressRecord;
  update: (
    patch: Omit<ActProgressPatch, "actId" | "actSlug" | "recordedSpoilerLevel">,
  ) => void;
  loaded: boolean;
  evidence: (ids?: string[]) => ReactNode;
};
const relationshipDimensions = {
  TRUST: "Доверие",
  TRUTHFULNESS: "Правдивость",
  POWER: "Власть",
  BOUNDARIES: "Границы",
  RESPONSIBILITY: "Ответственность",
  REPAIR: "Восстановление",
};
const dimensions = {
  knowledge: "Знание",
  pressure: "Давление",
  options: "Варианты",
  decision: "Решение",
  cost: "Цена",
  consequences: "Последствия",
  counterpoint: "Контрдовод",
};

/** Only projected, spoiler-scoped mechanics enter this dispatcher. No registry imports. */
export function ActMechanic({
  mechanic: m,
  progress,
  update,
  loaded,
  evidence,
}: Props) {
  switch (m.kind) {
    case "craft-telemetry":
      return (
        <section className={styles.section} aria-labelledby="mechanic-title">
          <h2 id="mechanic-title">Форма, память и условие выбора</h2>
          <p>{m.measurementComparisonPrompt}</p>
          {m.craftObservations.map((item) => (
            <details key={item.id} className={styles.panel}>
              <summary>{item.observation}</summary>
              <p>{item.interpretiveEffect}</p>
              {item.detail ? (
                <dl>
                  <dt>В кадре</dt>
                  <dd>{item.detail.screen}</dd>
                  <dt>На съёмке</dt>
                  <dd>{item.detail.production}</dd>
                  <dt>После съёмки</dt>
                  <dd>{item.detail.postProduction}</dd>
                </dl>
              ) : null}
              {evidence(item.support?.evidenceIds)}
            </details>
          ))}
          <p className={styles.limit}>
            Мысленный эксперимент, не прогноз поведения и не новая сцена фильма.
            Меняется условие, а не установленный факт.
          </p>
          {m.environmentFactors.map((factor) => (
            <fieldset disabled={!loaded} key={factor.id}>
              <legend>
                {factor.label} · {factor.question}
              </legend>
              {factor.states.map((state) => (
                <label key={state.id} className={styles.choice}>
                  <input
                    type="radio"
                    name={factor.id}
                    checked={
                      progress?.exploredFactorStates?.[factor.id] === state.id
                    }
                    onChange={() =>
                      update({
                        setFactorState: {
                          factorId: factor.id,
                          stateId: state.id,
                        },
                      })
                    }
                  />
                  {state.label}
                </label>
              ))}
              {factor.states
                .filter(
                  (state) =>
                    progress?.exploredFactorStates?.[factor.id] === state.id,
                )
                .map((state) => (
                  <div key={state.id}>
                    <p>{state.effectNote}</p>
                    <p className={styles.limit}>{state.boundaryNote}</p>
                  </div>
                ))}
              {evidence(factor.evidenceIds)}
            </fieldset>
          ))}
        </section>
      );
    case "relationship-observatory":
      return (
        <section className={styles.section} aria-labelledby="mechanic-title">
          <h2 id="mechanic-title">Отношения: событие и прочтение</h2>
          <p>{m.perspectiveLensPrompt}</p>
          {m.relationships.map((relationship) => (
            <details
              key={relationship.id}
              className={styles.panel}
              onToggle={(e) => {
                if (
                  e.currentTarget.open &&
                  loaded &&
                  !progress?.inspectedRelationshipIds?.includes(relationship.id)
                )
                  update({ addInspectedRelationshipId: relationship.id });
              }}
            >
              <summary>{relationship.label}</summary>
              <p>{relationship.summary}</p>
              {relationship.events.map((event) => (
                <div key={event.id} className={styles.layer}>
                  <h3>{event.label}</h3>
                  <p>{event.change}</p>
                  {event.dimensions?.map((shift) => (
                    <dl key={shift.dimension}>
                      <dt>{relationshipDimensions[shift.dimension]}</dt>
                      <dd>До: {shift.before}</dd>
                      <dd>После: {shift.after}</dd>
                    </dl>
                  ))}
                  {evidence(event.support?.evidenceIds)}
                </div>
              ))}
            </details>
          ))}
          {m.duels.map((duel) => (
            <div key={duel.id} className={styles.panel}>
              <h3>{duel.question}</h3>
              <p>
                Сравните две трактовки. Открытие позиции не означает согласие с
                ней.
              </p>
              {duel.sides.map((side) => (
                <details key={side.id}>
                  <summary>{side.label}</summary>
                  <p>{side.reading}</p>
                  {evidence(side.evidenceIds)}
                </details>
              ))}
              <p className={styles.limit}>{duel.open}</p>
              <Link href={duel.articleHref}>
                Вернуться к этому разбору в статье →
              </Link>
            </div>
          ))}
        </section>
      );
    case "decision-fog": {
      const selectedOption = m.decision?.options.find(
        (option) => option.id === progress?.selectedDecisionOptionId,
      );
      return (
        <section className={styles.section} aria-labelledby="mechanic-title">
          <h2 id="mechanic-title">Кто что знает в момент решения?</h2>
          {m.knowledgeLayers.map((layer) => (
            <details
              key={layer.id}
              className={styles.panel}
              onToggle={(e) => {
                if (
                  e.currentTarget.open &&
                  loaded &&
                  !progress?.revealedFogLayerIds?.includes(layer.id)
                )
                  update({ addRevealedFogLayerId: layer.id });
              }}
            >
              <summary>{layer.label}</summary>
              <p>{layer.summary}</p>
              {m.decision?.facts
                .filter((f) => layer.factIds.includes(f.id))
                .map((f) => (
                  <div key={f.id}>
                    <p>
                      <strong>
                        {decisionKnowledgeLabels[f.knowledgeState]}.
                      </strong>{" "}
                      {f.text}
                    </p>
                    {evidence(f.support?.evidenceIds)}
                  </div>
                ))}
              <p className={styles.limit}>{layer.blindSpotNote}</p>
              {evidence(layer.evidenceIds)}
            </details>
          ))}
          {m.decision ? (
            <fieldset disabled={!loaded}>
              <legend>{m.decision.prompt}</legend>
              {m.decision.options.map((option) => (
                <label key={option.id} className={styles.choice}>
                  <input
                    type="radio"
                    name="decision-option"
                    checked={progress?.selectedDecisionOptionId === option.id}
                    onChange={() =>
                      update({ selectedDecisionOptionId: option.id })
                    }
                  />
                  <span>
                    {option.label}
                    <span>{option.description}</span>
                  </span>
                </label>
              ))}
              <p>
                Выбор читателя — исследуемая возможность, не утверждение о
                поступке героя.
              </p>
            </fieldset>
          ) : null}
          <div aria-live="polite" aria-atomic="true" data-decision-reading>
            {selectedOption ? (
              <div className={styles.panel}>
                <h3>Исследуемая возможность: {selectedOption.label}</h3>
                <p>{selectedOption.description}</p>
                <p className={styles.limit}>
                  {selectedOption.availableAtDecisionTime
                    ? "В каноническом разборе этот вариант отмечен как доступный в момент решения. Это не утверждение о том, что герой его выбрал."
                    : "В каноническом разборе этот вариант не отмечен как доступный в момент решения. Рассматривайте его как предположение, а не установленную возможность героя."}
                </p>
                {evidence(selectedOption.support?.evidenceIds)}
                {selectedOption.support?.counterevidenceIds?.length ? (
                  <>
                    <p>Контроснования</p>
                    {evidence(selectedOption.support.counterevidenceIds)}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          <details className={styles.panel}>
            <summary>Доступность вариантов и их основания</summary>
            {m.decision?.options.map((option) => (
              <div key={option.id}>
                <h3>{option.label}</h3>
                <p>
                  {option.availableAtDecisionTime
                    ? "Отмечен как доступный в момент решения."
                    : "Не отмечен как доступный в момент решения."}
                </p>
                {evidence(option.support?.evidenceIds)}
              </div>
            ))}
          </details>
          <details className={styles.panel}>
            <summary>Давление и блага, которые приходится взвешивать</summary>
            {m.decision?.pressures.map((p) => (
              <div key={p.id}>
                <p>
                  <strong>{decisionPressureLabels[p.kind]}.</strong> {p.summary}
                </p>
                {evidence(p.support?.evidenceIds)}
              </div>
            ))}
            {m.decision?.dutiesOrGoods.map((good) => (
              <div key={good.id}>
                <h3>{good.label}</h3>
                <p>{good.summary}</p>
                {evidence(good.support?.evidenceIds)}
              </div>
            ))}
          </details>
          {m.decision?.editorialJudgment ? (
            <details>
              <summary>Редакционное суждение</summary>
              <p>{m.decision.editorialJudgment.claim}</p>
              <p>{m.decision.editorialJudgment.qualification}</p>
              {evidence(m.decision.editorialJudgment.support?.evidenceIds)}
              {m.decision.editorialJudgment.support?.counterevidenceIds
                ?.length ? (
                <>
                  <p>Контроснования редакционного суждения</p>
                  {evidence(
                    m.decision.editorialJudgment.support.counterevidenceIds,
                  )}
                </>
              ) : null}
            </details>
          ) : null}
          {m.autopsy ? (
            <details>
              <summary>{m.autopsy.sceneLabel}: границы поступка</summary>
              <p>{m.autopsy.act}</p>
              <p>{m.autopsy.knowledge}</p>
              <p>{m.autopsy.pressure}</p>
              <p>{m.autopsy.counterevidence}</p>
              {evidence(m.autopsy.support?.evidenceIds)}
            </details>
          ) : null}
        </section>
      );
    }
    case "battle-arena": {
      const comparison = m.comparison;
      const pairIsAvailable = (candidate: readonly string[]) =>
        candidate.length === 2 &&
        candidate[0] !== candidate[1] &&
        candidate.every((id) =>
          comparison?.sides.some((side) => side.id === id),
        );
      const defaultPair: [string, string] = pairIsAvailable(m.defaultPair)
        ? m.defaultPair
        : [comparison?.sides[0]?.id ?? "", comparison?.sides[1]?.id ?? ""];
      const savedPair = progress?.comparedBattlePair;
      const stalePair = Boolean(savedPair && !pairIsAvailable(savedPair));
      const pair = savedPair && !stalePair ? savedPair : defaultPair;
      return (
        <section className={styles.section} aria-labelledby="mechanic-title">
          <h2 id="mechanic-title">Сравнение без победителя</h2>
          {comparison && pairIsAvailable(pair) ? (
            <>
              <p>{comparison.introduction}</p>
              <p className={styles.limit}>{comparison.limitation}</p>
              {[0, 1].map((index) => (
                <fieldset key={index} disabled={!loaded}>
                  <legend>
                    {index === 0 ? "Первая позиция" : "Вторая позиция"}
                  </legend>
                  {comparison.sides.map((side) => (
                    <label key={side.id} className={styles.choice}>
                      <input
                        type="radio"
                        name={`battle-${index}`}
                        value={side.id}
                        checked={pair[index] === side.id}
                        disabled={side.id === pair[1 - index]}
                        onChange={() => {
                          const next: [string, string] = [...pair];
                          next[index] = side.id;
                          if (next[0] !== next[1])
                            update({ comparedBattlePair: next });
                        }}
                      />
                      {side.name}
                    </label>
                  ))}
                </fieldset>
              ))}
              <button
                type="button"
                disabled={!loaded}
                onClick={() =>
                  update({ comparedBattlePair: [pair[1], pair[0]] })
                }
              >
                Поменять позиции местами
              </button>
              {stalePair ? (
                <p className={styles.limit} data-battle-recovery>
                  Ранее сохранённые стороны больше не доступны в этом сравнении.
                  Открыта исходная пара; остальные записи исследования
                  сохранены.
                </p>
              ) : null}
              <p role="status" data-battle-pair>
                Сравниваются:{" "}
                {pair
                  .map(
                    (id) =>
                      comparison.sides.find((side) => side.id === id)?.name,
                  )
                  .join(" и ")}
                .
              </p>
              {COMPARISON_DIMENSIONS.map((dimension) => (
                <details key={dimension} className={styles.panel}>
                  <summary>{dimensions[dimension]}</summary>
                  {pair.map((id) => {
                    const side = comparison.sides.find((s) => s.id === id);
                    return side ? (
                      <div key={id}>
                        <h3>{side.name}</h3>
                        <p>{side.cells[dimension].text}</p>
                        {evidence(side.cells[dimension].evidenceIds)}
                        {side.cells[dimension].sourceIds?.length ? (
                          <ul
                            aria-label={`Источники: ${side.name} · ${dimensions[dimension]}`}
                          >
                            {side.cells[dimension].sourceIds.flatMap((id) => {
                              const source = comparison.sources.find(
                                (item) => item.id === id,
                              );
                              return source ? (
                                <li key={source.id}>
                                  <a href={source.url}>{source.label}</a>
                                </li>
                              ) : (
                                []
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    ) : null;
                  })}
                </details>
              ))}
              <ul>
                {comparison.sources.map((source) => (
                  <li key={source.id}>
                    <a href={source.url}>{source.label}</a>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Сравнение для этого уровня недоступно.</p>
          )}
          {m.analogyBoundaries.map((boundary) => (
            <details key={boundary.id}>
              <summary>{boundary.title}</summary>
              <p>{boundary.whatHolds}</p>
              <p className={styles.limit}>{boundary.whereAnalogyBreaks}</p>
              {evidence(boundary.evidenceIds)}
            </details>
          ))}
        </section>
      );
    }
    case "moral-synthesis":
      return (
        <section className={styles.section} aria-labelledby="mechanic-title">
          <h2 id="mechanic-title">От наблюдения к нравственному суждению</h2>
          {m.moralAnalysis ? (
            <details>
              <summary>Поступок и ответственность</summary>
              <p>{m.moralAnalysis.summary}</p>
              {m.moralAnalysis.events.map((event) => (
                <div key={event.id}>
                  <h3>{event.act}</h3>
                  <p>{event.responsibility}</p>
                  <p>{event.consequence}</p>
                  {evidence(event.support?.evidenceIds)}
                </div>
              ))}
            </details>
          ) : null}
          {m.biblicalSynthesis ? (
            <details>
              <summary>Библейское основание редакции</summary>
              <p>{m.biblicalSynthesis.observation}</p>
              <p>{m.biblicalSynthesis.principle}</p>
              <p><ChapterList references={m.biblicalSynthesis.scriptureRefs} /></p>
              <p>{m.biblicalSynthesis.application}</p>
              <p className={styles.limit}>
                {m.biblicalSynthesis.qualification}
              </p>
            </details>
          ) : null}
          {m.finalSynthesis?.facets.map((facet) => (
            <details
              key={facet.key}
              onToggle={(e) => {
                if (
                  e.currentTarget.open &&
                  loaded &&
                  !progress?.inspectedFacetKeys?.includes(facet.key)
                )
                  update({ addInspectedFacetKey: facet.key });
              }}
            >
              <summary>{facet.label}</summary>
              <p>{facet.value}</p>
            </details>
          ))}
          {m.theologicalGuardrails.map((guardrail) => (
            <details key={guardrail.id}>
              <summary>{guardrail.temptation}</summary>
              <p>{guardrail.correction}</p>
              <p><ChapterList references={guardrail.scriptureRefs} /></p>
            </details>
          ))}
        </section>
      );
    default:
      return assertNever(m);
  }
}
