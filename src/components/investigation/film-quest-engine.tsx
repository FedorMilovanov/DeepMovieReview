"use client";

import Link from "next/link";
import Image from "next/image";
import {
  INVESTIGATION_SPOILER_LABELS_RU,
  withInvestigationQuery,
} from "@/lib/film-investigation";
import { useEffect, useRef, useState } from "react";
import type {
  ProjectedFilmInvestigation,
  ProjectedEvidenceCard,
} from "@/lib/film-investigation";
import { LENS_LABELS } from "@/lib/content";
import { useHydrated } from "@/lib/use-hydrated";
import { ActMechanic } from "./act-mechanic";
import { EvidencePanel } from "./evidence-panel";
import {
  createEmptyInvestigationState,
  loadInvestigationState,
  saveInvestigationState,
  clearInvestigationState,
  resetActProgress,
  upsertActProgress,
  projectSessionStateForSpoilerLevel,
  type ActProgressPatch,
} from "@/lib/investigation-state";
import styles from "./investigation.module.css";

const kinds = {
  OBSERVATION: "Наблюдение",
  REPORT: "Сообщение",
  HYPOTHESIS: "Гипотеза",
} as const;

export function FilmQuestEngine({
  investigation: data,
  legacyHref,
}: {
  investigation: ProjectedFilmInvestigation;
  legacyHref?: string;
}) {
  const hydrated = useHydrated();
  const [state, setState] = useState(() =>
    createEmptyInvestigationState(data.filmSlug, "1970-01-01T00:00:00.000Z"),
  );
  const stateRef = useRef(state);
  const [loaded, setLoaded] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const [selected, setSelected] = useState<ProjectedEvidenceCard | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    // Defer restoration until hydration; controls stay disabled until it finishes.
    const timer = window.setTimeout(() => {
      try {
        const result = loadInvestigationState(
          window.localStorage,
          data.filmSlug,
        );
        stateRef.current = result.state;
        setState(result.state);
        if (result.recoveredFromError)
          setStorageWarning(
            "Сохранение недоступно или повреждено. Можно продолжать без него.",
          );
      } catch {
        setStorageWarning(
          "Хранилище недоступно. Прогресс сохранится только до ухода со страницы.",
        );
      }
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [data.filmSlug]);
  const session = projectSessionStateForSpoilerLevel(
    state,
    data.spoilerLevel,
    data.visibleActs,
  );
  const act =
    data.visibleActs.find((item) => item.slug === data.activeActSlug) ??
    data.visibleActs[0];
  const progress = act ? session.visibleActs[act.id] : undefined;
  function update(
    patch: Omit<ActProgressPatch, "actId" | "actSlug" | "recordedSpoilerLevel">,
  ) {
    if (!act || !loaded) return;
    const next = upsertActProgress(stateRef.current, {
      ...patch,
      actId: act.id,
      actSlug: act.slug,
      recordedSpoilerLevel: act.spoilerLevel,
    });
    stateRef.current = next;
    setState(next);
    try {
      if (!saveInvestigationState(window.localStorage, next).ok)
        setStorageWarning(
          "Не удалось сохранить на устройстве. Прогресс доступен в этой вкладке.",
        );
    } catch {
      setStorageWarning(
        "Не удалось сохранить на устройстве. Прогресс доступен в этой вкладке.",
      );
    }
  }
  function inspect(card: ProjectedEvidenceCard, button: HTMLButtonElement) {
    trigger.current = button;
    setSelected(card);
    update({ addInspectedEvidenceId: card.id });
    dialog.current?.showModal();
  }
  const evidence = (ids?: string[]) => (
    <div className={styles.actions}>
      {ids?.map((id, index) => {
        const card = [
          ...(act?.evidence ?? []),
          ...(act?.counterevidence ?? []),
        ].find((item) => item.id === id);
        return card ? (
          <button
            type="button"
            key={id}
            disabled={!hydrated}
            onClick={(e) => inspect(card, e.currentTarget)}
            aria-haspopup="dialog"
          >
            {card.timecode} · {card.label}
          </button>
        ) : (
          <Link
            key={id}
            href={`${data.contextNavigation.dossierHref.split("#")[0]}#evidence-${encodeURIComponent(id)}`}
          >
            Основание {index + 1} в реестре →
          </Link>
        );
      })}
    </div>
  );
  return (
    <article
      className={styles.engine}
      aria-labelledby="investigation-title"
      aria-describedby={!hydrated ? "investigation-scripts-unavailable" : undefined}
    >
      <header className={styles.header}>
        <p className={styles.eyebrow}>
          DEEP WATERS / ИССЛЕДОВАТЕЛЬСКАЯ ОБСЕРВАТОРИЯ
        </p>
        <Link href={data.contextNavigation.articleHref}>
          ← Вернуться к чтению
        </Link>
        <h1 id="investigation-title">{data.filmTitle}</h1>
        <details data-investigation-settings>
          <summary>
            Настройки исследования ·{" "}
            {INVESTIGATION_SPOILER_LABELS_RU[data.spoilerLevel]}
          </summary>
          <details>
            <summary>Как устроено исследование</summary>
            <p>{data.lead}</p>
          </details>
          <details>
            <summary>Границы исследования и личные данные</summary>
            <p>{data.editorialStanceNote}</p>
            <p>
              Заметки и выборы сохраняются только на этом устройстве. Они не
              отправляются на сервер и не попадают в адрес страницы.
            </p>
          </details>
          <nav aria-label="Уровень спойлеров" className={styles.actions}>
            {Object.entries(data.contextNavigation.spoilerLevelLinks).map(
              ([level, href]) => (
                <Link
                  key={level}
                  href={href}
                  aria-current={
                    level === data.spoilerLevel ? "page" : undefined
                  }
                >
                  {
                    INVESTIGATION_SPOILER_LABELS_RU[
                      level as keyof typeof INVESTIGATION_SPOILER_LABELS_RU
                    ]
                  }
                </Link>
              ),
            )}
          </nav>{" "}
        </details>
      </header>
      {session.hiddenHigherLevelActCount > 0 ? (
        <p role="status">
          Сохранённые исследования более глубоких уровней скрыты, но не удалены:{" "}
          {session.hiddenHigherLevelActCount}.
        </p>
      ) : null}
      {storageWarning ? <p role="status">{storageWarning}</p> : null}
      {data.requestedActStatus === "unknown" ? (
        <p role="status">Такого акта нет. Показано доступное исследование.</p>
      ) : null}
      {data.lockedRequest ? (
        <aside className={styles.panel}>
          <h2>Этот акт закрыт выбранным уровнем</h2>
          <p>
            Переход разрешит уровень{" "}
            {
              INVESTIGATION_SPOILER_LABELS_RU[
                data.lockedRequest.requiredSpoilerLevel
              ]
            }
            .
          </p>
          <Link href={data.lockedRequest.unlockHref}>
            Разрешить и открыть акт
          </Link>
        </aside>
      ) : null}
      <details>
        <summary>Карта исследования · {act?.code ?? "Выбрать акт"}</summary>
        <nav aria-label="Акты исследования" className={styles.actions}>
          {data.visibleActs.map((item) => (
            <Link
              key={item.id}
              href={withInvestigationQuery(
                `/films/${data.filmSlug}/dive`,
                data.spoilerLevel,
                item.slug,
              )}
              aria-current={act?.id === item.id ? "step" : undefined}
            >
              {item.code}
            </Link>
          ))}
          {data.lockedActs.map((item) => (
            <Link
              key={item.id}
              href={withInvestigationQuery(
                `/films/${data.filmSlug}/dive`,
                data.spoilerLevel,
                item.slug,
              )}
            >
              {item.code} · закрыто (
              {INVESTIGATION_SPOILER_LABELS_RU[item.requiredSpoilerLevel]})
            </Link>
          ))}
        </nav>
      </details>
      {act ? (
        <>
          <section className={styles.opening} aria-labelledby="act-title">
            <div>
              <p className={styles.eyebrow}>
                {act.code} / {act.subtitle}
              </p>
              <h2 id="act-title">{act.title}</h2>
              <p>{act.question}</p>
              <p>{act.mechanic.prompt}</p>
              <a href="#initial-hypothesis">Сформулировать первую гипотезу ↓</a>
            </div>
            <div>
              {act.visuals.map((visual) =>
                visual.kind === "illustration" ? (
                  <figure key={visual.id}>
                    <picture>
                      {visual.view.sources.map((source) => (
                        <source key={source.type} {...source} />
                      ))}
                      <img
                        src={visual.view.src}
                        srcSet={visual.view.srcSet}
                        sizes={visual.view.sizes}
                        width={visual.view.width}
                        height={visual.view.height}
                        alt={visual.view.alt}
                      />
                    </picture>
                    <figcaption>{visual.caption}</figcaption>
                  </figure>
                ) : visual.kind === "timeline-still" ? (
                  <details key={visual.id}>
                    <summary>
                      {visual.timecode} · {visual.roleLabel}
                    </summary>
                    {visual.available ? (
                      <figure>
                        <Image
                          unoptimized
                          src={visual.still.src}
                          width={visual.still.width}
                          height={visual.still.height}
                          alt={visual.still.alt}
                        />
                        <figcaption>
                          {visual.still.caption} · {visual.still.credit}
                        </figcaption>
                      </figure>
                    ) : (
                      <p>
                        Показ кадров отключён. Улика и таймкод доступны в
                        текстовом виде.
                      </p>
                    )}
                    <p>{visual.usageNote}</p>
                    {evidence([visual.evidenceId])}
                  </details>
                ) : (
                  <details key={visual.id}>
                    <summary>{visual.label}</summary>
                    {visual.diagramKey === "sirius-epistemic-field" ? (
                      <ol className={styles.diagram}>
                        {Object.values(kinds).map((label) => (
                          <li key={label}>{label}</li>
                        ))}
                      </ol>
                    ) : (
                      <p>{visual.alt}</p>
                    )}
                    <p>{visual.provenanceNote}</p>
                  </details>
                ),
              )}
            </div>
          </section>
          <section id="initial-hypothesis" className={styles.section}>
            <h2>01 / До проверки</h2>
            <fieldset disabled={!loaded}>
              <legend>Какое объяснение вы сейчас рассматриваете?</legend>
              {act.hypotheses.map((h) => (
                <label key={h.id} className={styles.choice}>
                  <input
                    type="radio"
                    name="initial"
                    checked={progress?.initialHypothesisId === h.id}
                    onChange={() => update({ initialHypothesisId: h.id })}
                  />
                  <span>
                    <strong>{h.label}</strong>
                    <span>{h.stanceSummary}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>
          {act.mechanic.kind === "evidence-triangulation" ? (
            <>
              <section className={styles.section}>
                <h2>02 / Три канала проверки</h2>
                <p>
                  Откройте канал, отделите опору от предположения, затем
                  сопоставьте улики.
                </p>
                <div className={styles.grid}>
                  {act.mechanic.channels.map((channel) => (
                    <details
                      key={channel.id}
                      className={styles.panel}
                      onToggle={(e) => {
                        if (
                          e.currentTarget.open &&
                          loaded &&
                          !progress?.exploredChannelIds.includes(channel.id)
                        )
                          update({ addExploredChannelId: channel.id });
                      }}
                    >
                      <summary>{channel.title}</summary>
                      <p>{channel.summary}</p>
                      {channel.isThoughtExperiment ? (
                        <p className={styles.eyebrow}>
                          Мысленный эксперимент, не сцена фильма
                        </p>
                      ) : null}
                      <h3>{channel.depthReveal.heading}</h3>
                      {channel.depthReveal.layers.map((layer) => (
                        <div className={styles.layer} key={layer.id}>
                          <h4>{layer.label}</h4>
                          <p>{layer.claim}</p>
                          <p className={styles.limit}>{layer.statusNote}</p>
                        </div>
                      ))}
                      <p>{channel.verificationNote}</p>
                      {evidence(channel.evidenceIds)}
                    </details>
                  ))}
                </div>
              </section>
              <section className={styles.section}>
                <h2>03 / Проверка языка</h2>
                <p>
                  Не оценка согласия с редакцией: попробуйте различить типы
                  утверждений.
                </p>
                {act.mechanic.classificationCards.map((card) => (
                  <fieldset
                    key={card.id}
                    className={styles.panel}
                    disabled={!loaded}
                  >
                    <legend>{card.statement}</legend>
                    <div className={styles.actions}>
                      {Object.entries(kinds).map(([kind, label]) => (
                        <label key={kind}>
                          <input
                            type="radio"
                            name={card.id}
                            checked={
                              progress?.classifiedCards[card.id] === kind
                            }
                            onChange={() =>
                              update({
                                classifyCard: {
                                  cardId: card.id,
                                  kind: kind as keyof typeof kinds,
                                },
                              })
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                    {progress?.classifiedCards[card.id] ? (
                      <div>
                        <p>
                          Редакционная классификация:{" "}
                          {kinds[card.epistemicKind]}. {card.rationale}
                        </p>
                        <p className={styles.limit}>{card.boundaryNote}</p>
                      </div>
                    ) : null}
                    {evidence(card.evidenceIds)}
                  </fieldset>
                ))}
              </section>
            </>
          ) : (
            <ActMechanic
              mechanic={act.mechanic}
              progress={progress}
              update={update}
              loaded={loaded}
              evidence={evidence}
            />
          )}
          <section className={styles.section}>
            <h2>04 / Одна сцена — шесть линз</h2>
            {act.scenes.map((scene) => (
              <p key={scene.id}>
                {scene.timecodeRange} · {scene.shortLabel} · {scene.summary}
              </p>
            ))}
            <div className={styles.grid}>
              {act.lensReadings.map((reading) => (
                <details
                  key={reading.lens}
                  className={styles.panel}
                  onToggle={(e) => {
                    if (
                      e.currentTarget.open &&
                      loaded &&
                      !progress?.inspectedLensKeys.includes(reading.lens)
                    )
                      update({ addInspectedLensKey: reading.lens });
                  }}
                >
                  <summary>{LENS_LABELS[reading.lens]}</summary>
                  <p>{reading.text}</p>
                  {evidence(reading.evidence.map((e) => e.id))}
                  {reading.counterevidence.length ? (
                    <>
                      <h3>Контропора</h3>
                      {evidence(reading.counterevidence.map((e) => e.id))}
                    </>
                  ) : null}
                </details>
              ))}
            </div>
          </section>
          <section className={styles.section}>
            <h2>05 / Возражения и границы</h2>
            {act.counterpoints.map((cp) => (
              <details key={cp.id} className={styles.panel}>
                <summary>{cp.title}</summary>
                <p>{cp.claim}</p>
                <p className={styles.limit}>{cp.limit}</p>
                {evidence(cp.evidenceIds)}
              </details>
            ))}
            {act.hypotheses.map((h) => (
              <details key={h.id}>
                <summary>{h.label}: что проверить?</summary>
                <h3>Что предполагает</h3>
                <p>{h.whatItAssumes}</p>
                <h3>Что может оспорить</h3>
                <p>{h.whatWouldChallengeIt}</p>
              </details>
            ))}
          </section>
          <section className={styles.section}>
            <h2>Производственная оптика</h2>
            {act.productionContext.map((item) => (
              <details key={item.claimId} className={styles.panel}>
                <summary>{item.claimText}</summary>
                <p>{item.contextNote}</p>
                <ul>
                  {item.sources.map((source) => (
                    <li key={source.id}>
                      <a href={source.url}>
                        {source.publisher} · {source.label}
                      </a>
                    </li>
                  ))}
                </ul>
                <Link href={item.makingHref}>
                  Открыть производственное досье
                </Link>
              </details>
            ))}
            {act.measurements.map((m) => (
              <details key={m.ref.id}>
                <summary>{m.label}</summary>
                <h3>{m.view.title}</h3>
                <p>
                  {m.view.primary} · {m.view.secondary}
                </p>
                <p>{m.view.detail}</p>
                <p>{m.interpretiveNote}</p>
              </details>
            ))}
          </section>
          <section className={styles.section}>
            <h2>06 / {act.mechanic.synthesisReflection.heading}</h2>
            <p>{act.mechanic.synthesisReflection.coreQuestion}</p>
            <fieldset disabled={!loaded}>
              <legend>После проверки я рассматриваю:</legend>
              {act.hypotheses.map((h) => (
                <label key={h.id} className={styles.choice}>
                  <input
                    type="radio"
                    name="revised"
                    checked={progress?.revisedHypothesisId === h.id}
                    onChange={() => update({ revisedHypothesisId: h.id })}
                  />
                  {h.label}
                </label>
              ))}
            </fieldset>
            <p>
              До:{" "}
              {act.hypotheses.find(
                (h) => h.id === progress?.initialHypothesisId,
              )?.label ?? "не выбрано"}
              <br />
              После:{" "}
              {act.hypotheses.find(
                (h) => h.id === progress?.revisedHypothesisId,
              )?.label ?? "не выбрано"}
            </p>
            <label className={styles.note}>
              Моя опора и оставшийся вопрос
              <textarea
                disabled={!loaded}
                maxLength={2000}
                value={progress?.personalNote ?? ""}
                onChange={(e) => update({ personalNote: e.target.value })}
                rows={5}
              />
            </label>
            <ul>
              {act.mechanic.synthesisReflection.epistemicTakeaways.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className={styles.limit}>
              {act.mechanic.synthesisReflection.openTension}
            </p>
            <button
              type="button"
              disabled={!loaded}
              onClick={() => update({ markCompleted: true })}
            >
              Зафиксировать исследование
            </button>
            <p role="status">
              {progress?.completedAt
                ? "Исследование зафиксировано на этом устройстве. Его можно пересмотреть."
                : "Можно оставить вопрос открытым — завершение не требует правильного ответа."}
            </p>
          </section>
          <footer className={styles.section}>
            <h2>Продолжить исследование</h2>
            <div className={styles.actions}>
              {act.articleLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label} →
                </Link>
              ))}
              <Link href={data.contextNavigation.dossierHref}>Все улики</Link>
            </div>
            {legacyHref ? (
              <details>
                <summary>Следующие комнаты · прежняя версия</summary>
                <p>
                  Прежние механики FEAR и перестановки MEMORY сохранены
                  отдельно. Переход разрешает как минимум ранние спойлеры и не
                  понижает текущий уровень; прогресс этих комнат ещё не
                  сохраняется. SIRIUS сохранится отдельно.
                </p>
                <Link href={legacyHref}>
                  Разрешить ранние спойлеры и открыть прежние комнаты →
                </Link>
              </details>
            ) : null}
            <details>
              <summary>Начать текущий акт заново</summary>
              <button
                type="button"
                disabled={!loaded}
                onClick={() => {
                  const next = resetActProgress(stateRef.current, act.id);
                  stateRef.current = next;
                  setState(next);
                  try {
                    if (!saveInvestigationState(window.localStorage, next).ok)
                      setStorageWarning("Сброс не удалось сохранить.");
                  } catch {
                    setStorageWarning("Сброс не удалось сохранить.");
                  }
                }}
              >
                Удалить только выборы и заметку текущего акта
              </button>
            </details>
            <details>
              <summary>Удалить локальный прогресс</summary>
              <button
                type="button"
                disabled={!loaded}
                onClick={() => {
                  let ok = false;
                  try {
                    ok = clearInvestigationState(
                      window.localStorage,
                      data.filmSlug,
                    ).ok;
                  } catch {}
                  const empty = createEmptyInvestigationState(data.filmSlug);
                  stateRef.current = empty;
                  setState(empty);
                  if (!ok)
                    setStorageWarning(
                      "Не удалось удалить сохранение из хранилища браузера.",
                    );
                }}
              >
                Удалить все мои выборы и заметки этого фильма
              </button>
            </details>
          </footer>
        </>
      ) : (
        <p>Для выбранного уровня пока нет доступного акта.</p>
      )}
      <EvidencePanel card={selected} dialogRef={dialog} returnFocus={trigger} />
      {/* РЕД.68 kept this explanation alive for scripts-blocked readers, but as
          a paragraph in the flow: measured on this tree, hydration removed it
          and lifted everything below by 161px. РЕД.73 / docs/09 §38 — the
          explanation stays served and bound to the region, but costs no layout.
          The visible service sentence goes (editorial standard): the disabled
          controls already show their state, and the article link is permanently
          available in the header above, so no navigation is lost. */}
      {!hydrated && (
        <p id="investigation-scripts-unavailable" className="visuallyHidden">
          Интерактивные выборы и заметки недоступны, пока не загружены скрипты.
          Все каналы, шесть линз и возражения выше раскрываются без них.
        </p>
      )}
    </article>
  );
}
