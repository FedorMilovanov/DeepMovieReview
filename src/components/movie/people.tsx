"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { PeopleStudy } from "@/data/movie/people";
import type { Motive } from "@/data/movie/motives";
import { watchPath } from "@/lib/movie-path";
import { spoilerLevelName, type SpoilerLevel } from "@/lib/spoilers";
import type { ReverseProp } from "./scene/reverse";
import { countershotPrint, loadPeople, reversePrint } from "./load-people";
import { DoubleFrame } from "./double-frame";
import { MomentLens } from "./moment-lens";
import { Modal } from "./modal";
import { I } from "./icons";
import { ChapterLink, ScriptureText } from "@/components/scripture-text";
import type { Passage } from "@/lib/scripture";
import type { StudyBookmark } from "@/lib/movie/bookmark";
import { StudyLink } from "./study-link";
import { ProfileTurn } from "./profile-turn";
import { Reconsider, type Impression } from "./reconsider";

function Stage({ angle, prop }: { angle: number; prop?: ReverseProp }) {
  const { ambientMedia, backend, forcedColors, reducedMotion, reportRendererFailure } =
    useExperienceQuality();
  const enabled =
    ambientMedia && !forcedColors && !reducedMotion && backend !== "unknown" && backend !== "none";
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<(typeof import("./scene/countershot"))["mountCountershot"]> | null>(null);
  const latest = useRef(angle);
  useLayoutEffect(() => {
    latest.current = angle;
    model.current?.focus(angle);
  }, [angle]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || !enabled) return;
    let cancelled = false;
    const lost = () => {
      if (cancelled) return;
      el.dataset.live = "false";
      reportRendererFailure("movie-countershot");
    };
    import("./scene/countershot")
      .then(({ mountCountershot }) => {
        if (cancelled) return;
        model.current = mountCountershot(el, lost, prop);
        model.current.focus(latest.current, true);
        if (el.dataset.live !== "false") el.dataset.live = "true";
      })
      .catch(lost);
    return () => {
      cancelled = true;
      model.current?.dispose();
      model.current = null;
    };
  }, [enabled, prop, reportRendererFailure]);
  return (
    <div className="conversationStage" aria-hidden="true">
      <picture>
        <img src={prop && angle >= 3 ? reversePrint(prop, angle - 3) : countershotPrint(angle)} width="896" height="480" alt="" draggable={false} />
      </picture>
      {enabled && <canvas ref={canvas} />}
    </div>
  );
}

type Target = {
  slug: string;
  reconsider?: true;
  level: SpoilerLevel;
  key?: string;
  person?: string;
  reverse?: true;
  side?: number;
  split?: number;
  revisited?: boolean;
  passage?: boolean;
  moment?: number;
  backstage?: boolean;
  revealed?: Record<string, boolean>;
  landing?: boolean;
};

function Version({ views, face, active }: { views: [Motive, Motive]; face: 0 | 1; active?: boolean }) {
  const view = views[face];
  return (
    <div className="version" data-face={face} aria-live={active ? "polite" : undefined} aria-atomic={active}>
      <h3>{view.label}</h3>
      <p>{view.reading}</p>
    </div>
  );
}

function ReadingNote({ passage }: { passage: Passage }) {
  return (
    <div className="readingNote">
      <p><ScriptureText text={passage.context} references={passage.contextRefs} /></p>
      <ChapterLink
        reference={passage.ref}
        label={passage.contextRefs ? "Читать " + passage.ref.split(":")[0] + " целиком ↗" : "Читать главу целиком ↗"}
      />
      <p className="application">{passage.application}</p>
    </div>
  );
}
const bridges: Record<string, string> = {
  morning: "Когда я становлюсь соучастником зрелища?",
  kitchen: "Что двое вправе знать друг о друге?",
  album: "Кто в семье решает за остальных?",
  friend: "Когда верность становится соучастием?",
  power: "Кому служит человек, наделённый властью?",
};

type Trace = NonNullable<PeopleStudy["encounters"][number]["traces"]>[number];

function Witness({ trace }: { trace: Trace }) {
  const [unavailable, setUnavailable] = useState(false);
  const image = trace.still && !unavailable ? trace.still : undefined;
  return (
    <figure className="witnessFrame" aria-live="polite">
      <div>
        {image ? (
          <picture>
            <img src={image.src} alt={image.alt} onError={() => setUnavailable(true)} />
          </picture>
        ) : <p>{trace.words ? "«" + trace.words + "»" : trace.caption}</p>}
      </div>
      <figcaption>
        <span>{trace.words ? "Субтитры" : image ? "Кадр" : "Описание кадра"} · около {trace.time}</span>
        {(trace.words || image) && <p>{trace.caption}</p>}
        {image && <small>{image.credit}</small>}
      </figcaption>
    </figure>
  );
}

function Evidence({ study, ids, complete = false }: {
  study: PeopleStudy; ids: string[]; complete?: boolean;
}) {
  const [extra, setExtra] = useState<"idle" | "loading" | "retry" | PeopleStudy["records"]>("idle");
  useEffect(() => {
    if (extra !== "loading") return;
    const controller = new AbortController();
    loadPeople(study.slug, "FULL", controller.signal)
      .then((full) => { if (!controller.signal.aborted) setExtra(full.records); })
      .catch(() => { if (!controller.signal.aborted) setExtra("retry"); });
    return () => controller.abort();
  }, [study.slug, extra]);
  const records = ids.map((id) => (typeof extra === "object" && extra[id]) || study.records[id]);
  const linked = records.some((r) => r.href || r.additional.some((s) => s.href));
  return (
    <details className={complete ? "portraitSources" : "portraitEvidence"}>
      <summary>{complete ? "Все источники портрета" : "На чём основан разбор"}</summary>
      {study.provisional && study.level !== "FULL" && typeof extra === "string" && (
        <button type="button" className="lookSources" disabled={extra === "loading"} onClick={() => setExtra("loading")}>
          {extra === "loading" ? "Загружаем ссылки…" : extra === "retry" ? "Не удалось загрузить ссылки. Повторить?" :
            "Показать ссылки с полными спойлерами, включая финал"}
        </button>
      )}
      {linked && <p>Внешние страницы могут раскрывать сюжет.</p>}
      {records.map((r, i) => (
        <div key={ids[i]}>
          <strong>{r.title}</strong>
          {r.observation && <p>{r.observation}</p>}
          {r.research && <p>{r.research}</p>}
          {r.source &&
            (r.href ? (
              <a href={r.href} target="_blank" rel="noopener noreferrer">
                {r.source} ↗
              </a>
            ) : (
              <small>{r.source}</small>
            ))}
          {!!r.additional.length && <small>Дополнительные материалы по теме</small>}
          {r.additional.map((s) => s.href ? (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>
          ) : <small key={s.label}>{s.label}</small>)}
        </div>
      ))}
    </details>
  );
}

export function People({
  slug,
  level = "NONE",
  meeting,
  destination,
  passage,
  directory = false,
  close,
  visit,
}: {
  slug: string;
  level?: SpoilerLevel;
  meeting?: string;
  destination?: StudyBookmark;
  passage?: boolean;
  directory?: boolean;
  close: () => void;
  visit?: (part: number, look: number) => void;
}) {
  const [trail, setTrail] = useState<Target[]>([
    {
      slug, level, key: meeting, passage, person: directory ? "first" : undefined,
      landing: !!destination, moment: meeting === "friend" && passage ? 1 : 0,
    },
  ]);
  const target = trail[trail.length - 1];
  const [impressions, setImpressions] = useState<Record<string, number | undefined>>({});
  const impression = impressions[target.slug];
  // History can be popped without erasing a film's answers. This session
  // ends with the dialog and never becomes part of a shared address.
  const [responses, setResponses] = useState<Record<string, Impression>>({});
  const restore = useRef<string | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const railId = useId();
  const [expanded, setExpanded] = useState(false);
  const [pages, setPages] = useState<PeopleStudy[]>([]);
  const [failure, setFailure] = useState(false);
  const [retry, setRetry] = useState(0);
  const box = useRef<HTMLElement>(null);
  const study = pages.find((p) => p.slug === target.slug && p.level === target.level);
  const secondLook = study?.secondLook;
  const responseKey = secondLook && study.slug + "/" + secondLook.id;
  const response = target.reconsider && responseKey ? responses[responseKey] : undefined;
  const top = () => {
    const dialog = box.current?.closest("dialog");
    if (dialog) dialog.scrollTop = 0;
  };
  useEffect(() => {
    if (study) return;
    const controller = new AbortController();
    loadPeople(target.slug, target.level, controller.signal)
      .then((p) => {
        if (!controller.signal.aborted) setPages((old) => [...old, p]);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure(true);
      });
    return () => controller.abort();
  }, [target.slug, target.level, study, retry]);
  useLayoutEffect(() => {
    top();
    if (!study) return;
    const link = restore.current && box.current?.querySelector<HTMLButtonElement>(restore.current);
    restore.current = null;
    if (link) {
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: "center", behavior: "instant" });
    } else box.current?.querySelector("h2")?.focus({ preventScroll: true });
  }, [study, target.key, target.person, target.landing, target.reconsider, response?.step]);
  useLayoutEffect(() => {
    const active = rail.current?.querySelector("button[aria-pressed=true]");
    if (rail.current && active) {
      const bounds = rail.current.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      rail.current.scrollLeft += rect.left + rect.width / 2 - bounds.left - bounds.width / 2;
    }
  }, [study, target.person, expanded, target.landing]);
  function revisit() {
    revise({ moment: 0, passage: false });
    track.current?.querySelector("button")?.focus({ preventScroll: true });
    track.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  function go(next: Target) {
    setFailure(false);
    setTrail((old) => [...old, next]);
  }
  const back = () => {
    const parent = trail.at(-2);
    if (parent?.reconsider) restore.current = target.reconsider ? ".lookOther" : ".lookConversation";
    else if (target.reconsider && parent?.slug === target.slug) restore.current = ".lookInvite";
    setFailure(false);
    setTrail((old) => old.slice(0, -1));
  };
  const toolbar = (
    <>
      {trail.length > 1 ? (
        <button type="button" className="portraitBack" onClick={back}>
          <I name="left" /> Назад
        </button>
      ) : (
        <p>Герои и выбор</p>
      )}
      {study && (
        <span>
          {study.title}
          {study.provisional ? " · Черновик" : ""}
        </span>
      )}
    </>
  );
  const frame = target.key
    ? study?.encounters.find((m) => m.key === target.key)
    : study?.encounters[0];
  const person =
    target.person && study?.level === "FULL"
      ? (target.person === "first" ? study.people[0] : study.people.find((c) => c.id === target.person))
      : undefined;
  const portrait = person?.portrait;
  const face = target.reverse ? 1 : 0;
  const version = portrait?.motive.views[face];
  const side = target.side ?? 0;
  const moments = frame?.key === "friend" ? study?.moments : undefined;
  const index = moments ? (target.moment ?? 0) : 0;
  const shot = moments ? moments[index] : frame;
  const lens = moments?.[index]?.lens;
  const story = moments && study?.story;
  const backstage = !!(story && target.backstage);
  const outside = backstage ? moments?.[index]?.outside : undefined;
  const jump = index === 0 ? 2 : 0;
  const place: StudyBookmark | undefined = person
    ? { slug: target.slug, person: person.id, reverse: target.reverse }
    : frame && { slug: target.slug, key: frame.key, moment: index, side, backstage: backstage || undefined };
  const note = secondLook?.passage;
  const landingLevel = destination && study && destination.slug === study.slug
    ? "reconsider" in destination ? "MAJOR" : "person" in destination
      ? "FULL"
      : (destination.key === "friend" || destination.moment === 0) &&
          Object.hasOwn(study.levels, destination.key) ? study.levels[destination.key] : undefined
    : undefined;
  const trace = frame?.traces?.[side];
  const current = side === 0 ? undefined : shot?.sides[side - 1];
  const other = study?.people.find((c) => c.id === portrait?.other);
  const path = study && watchPath(study.slug);
  const linked = portrait?.scene;
  const partner = study?.partner;
  const peer = partner && pages.find((p) => p.slug === partner.slug && p.secondLook);
  const peerState = peer?.secondLook && responses[peer.slug + "/" + peer.secondLook.id];
  const bridge = frame && bridges[frame.key];
  const canRead = study?.level === "FULL";
  const read = (id?: string) => go({ slug: target.slug, level: "FULL", person: id ?? "first" });
  function revise(changes: Partial<Target>) {
    setTrail((old) => [...old.slice(0, -1), { ...old[old.length - 1], ...changes }]);
  }
  function setAngle(next: number) {
    revise({ side: next, split: undefined, backstage: false });
  }
  const required = frame && partner?.levels[frame.key];
  const known = [...pages].reverse().find((p) => p.slug === partner?.slug && p.encounters.some((m) => m.key === frame?.key));
  const previous = trail.at(-2);
  const across = previous && previous.slug !== target.slug &&
    pages.find((p) => p.slug === previous.slug && p.level === previous.level);
  const returning = across && (previous?.key ?? "morning") === frame?.key && (!moments || (previous?.moment === index && !!previous.backstage === backstage));
  const comparison = moments && across && previous?.key === "friend";
  const parallel = partner && frame && required && bridge && (
    <button
      type="button"
      onClick={() => returning ? back() : go({
        slug: partner.slug, level: known?.level ?? required, key: frame.key, moment: index, backstage,
      })}
    >
      {moments ? ["Зачем помогать другому?", "Что я должен знать о друге?", "Кто ещё платит за наш выбор?"][index] : bridge}
      <span>
        {returning ? "Вернуться" : required === "NONE" || known ? "В другом фильме" : "Открыть со спойлерами"} · {partner.title}
        {partner.provisional ? " (черновик)" : ""} →
      </span>
    </button>
  );
  return (
    <Modal label="Герои и выбор" variant="encounters" close={close} toolbar={toolbar}>
      <section ref={box} className="encounterBody">
        {study && target.landing && destination && landingLevel ? (
          <section className="studyGate">
            <p className="castEyebrow">{study.title}{study.provisional ? " · Черновик" : ""}</p>
            <h2 tabIndex={-1}>{"reconsider" in destination ? "Что меняет одна деталь?" :
              "person" in destination ? (destination.person === "first" ? "Мотивы героев" : "Портрет героя") :
              destination.key === "power" ? "Когда пора отпустить?" :
              destination.key === "friend" ? "Когда верность становится соучастием?" : "Разговор о сцене"}</h2>
            <p>{landingLevel === "FULL" ? "Один поступок можно понять по-разному. Сравните две версии и проверьте, на чём каждая основана. В портретах обсуждается весь фильм, включая финал."
              : landingLevel === "ENDING" ? "Разбор раскрывает финал фильма «" + study.title + "»."
              : landingLevel === "MAJOR" ? "В разборе есть важные повороты сюжета. Финал откроется только с вашего согласия."
              : landingLevel === "NONE" ? "Можно читать без спойлеров."
              : "В разбор войдут события фильма. Уровень раскрытия — " + spoilerLevelName(landingLevel) + "."}</p>
            <button type="button" onClick={() => revise({
              ...destination, landing: false, level: landingLevel,
            })}>{"person" in destination ? "Открыть портрет" : "Перейти к разбору"} →</button>
            {landingLevel !== "NONE" && (
              <button type="button" onClick={() => revise({ landing: false })}>Начать без спойлеров</button>
            )}
          </section>
        ) : study && (!frame || !shot || (target.person && !person) || (target.reconsider && !secondLook) || target.landing) ? (
          <div className="studyGate">
            <p>Этого места нет в доступном разборе.</p>
            <button type="button" onClick={close}>К фильмам</button>
          </div>
        ) : !study || !frame || !shot ? (
          <div className="castWaiting" role="status">
            {failure ? (
              <>
                <p>Не удалось открыть разбор.</p>
                <button
                  type="button"
                  onClick={() => {
                    setFailure(false);
                    setRetry((v) => v + 1);
                  }}
                >
                  Попробовать ещё раз
                </button>
              </>
            ) : (
              "Открываем разбор…"
            )}
          </div>
        ) : (
          <>
            {study.provisional && (
              <p className="castDisclaimer">
                Рабочее чтение по вторичным источникам. Детали ещё предстоит сверить с фильмом.
              </p>
            )}
            {target.reconsider && secondLook && responseKey ? (
              <Reconsider
                key={responseKey}
                story={secondLook}
                slug={study.slug}
                state={response ?? { step: 0 }}
                other={peer?.secondLook && peerState?.step === 2 ? {
                  story: peer.secondLook, title: peer.title, state: peerState, provisional: peer.provisional,
                } : undefined}
                change={(answer) => setResponses((saved) => ({ ...saved, [responseKey]: answer }))}
                sources={<Evidence key={study.slug} study={study} ids={[...new Set(secondLook.details.flatMap((d) => d.refs))]} />}
                passage={note && (
                  <details className="passage">
                    <summary>{note.heading} <span>{note.ref}</span></summary>
                    <ReadingNote passage={note} />
                  </details>
                )}
              >
                <button type="button" className="lookConversation" onClick={() => go({
                  slug: study.slug, level: study.level, key: secondLook.meeting, moment: secondLook.moment,
                })}>{study.encounters.find((m) => m.key === secondLook.meeting)?.traces
                  ? "Проверить два кадра и реплику" : "Посмотреть разговор с двух сторон"} →</button>
                {partner && (
                  <button type="button" className="lookOther"
                    onClick={() => previous?.reconsider && previous.slug === partner.slug ? back() :
                      go({ slug: partner.slug, level: "MAJOR", reconsider: true })}>
                    {peerState ? "Вернуться" : "Сравнить со спойлерами"} · {partner.title}
                    {partner.provisional ? " (черновик)" : ""} →
                  </button>
                )}
              </Reconsider>
            ) : person && portrait && version ? (
              <div className="portraitSpread">
                <div className="castChooser" data-expanded={expanded}>
                  <div className="castRail">
                    <div id={railId} ref={rail} role="group" aria-label="Выбрать героя">
                      {study.people.map((c) => (
                        <button
                          type="button"
                          key={c.id}
                          aria-pressed={person.id === c.id}
                          onClick={() => {
                            setExpanded(false);
                            if (person.id !== c.id) read(c.id);
                          }}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button type="button" className="showCast" aria-expanded={expanded} aria-controls={railId}
                    onClick={() => setExpanded(!expanded)}>
                    {expanded ? "Свернуть" : "Все " + study.people.length}
                    <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
                  </button>
                </div>
                <article className="portraitPage">
                  <div className="profileHeading">
                    <p className="castEyebrow">{person.name} · Два взгляда</p>
                    <h2 tabIndex={-1}>{portrait.motive.question}</h2>
                  </div>
                  <ProfileTurn
                    views={portrait.motive.views}
                    face={face}
                    choose={(n) => revise({ reverse: n ? true : undefined })}
                  />
                  <div className="profileReading" key={person.id}>
                    <p>{portrait.moment}</p>
                    <Version views={portrait.motive.views} face={face} active />
                    <Evidence key={"version-" + face} study={study} ids={version.evidence} />
                    <details className="weigh">
                      <summary>Сопоставить обе версии</summary>
                      <Version views={portrait.motive.views} face={face ? 0 : 1} />
                      <h3>{portrait.title}</h3>
                      <p>{portrait.reading}</p>
                      <p className="qualification">{portrait.caution}</p>
                      <Evidence complete study={study} ids={[...new Set([
                        ...portrait.evidence, ...portrait.motive.views.flatMap((v) => v.evidence),
                      ])]} />
                    </details>
                    {portrait.passage && (
                      <details className="passage">
                        <summary>{portrait.passage.heading} <span>{portrait.passage.ref}</span></summary>
                        <aside>
                          <ReadingNote passage={portrait.passage} />
                        </aside>
                      </details>
                    )}
                    <p className="portraitQuestion">{portrait.reflection}</p>
                    {place && <StudyLink key={"share-" + face} place={place} />}
                  </div>
                  <div className="portraitMoves" key={"links-" + person.id}>
                    {study.encounters
                      .filter((m) => m.sides.some((s) => s.id === person.id))
                      .map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() =>
                            go({
                              slug: target.slug, level: target.level,
                              key: m.key,
                              person: undefined,
                              side: m.sides.findIndex((s) => s.id === person.id) + 1,
                            })
                          }
                        >
                          {m.title} ↗
                        </button>
                      ))}
                    {linked &&
                      path &&
                      (visit && study.slug === slug ? (
                        <button type="button" onClick={() => visit(linked[0] - 1, linked[1] - 1)}>
                          К сцене {linked[0]} →
                        </button>
                      ) : (
                        <Link
                          prefetch={false}
                          onClick={close}
                          href={path + "#scene-" + linked[0] + "-" + linked[1]}
                        >
                          К сцене {linked[0]} →
                        </Link>
                      ))}
                    {other && (
                      <button type="button" className="followOther" onClick={() => read(other.id)}>
                        Другой портрет · {other.name} →
                      </button>
                    )}
                  </div>
                </article>
              </div>
            ) : (
              <>
                {moments && (
                  <div
                    ref={track}
                    className="storyTrack"
                    role="group"
                    aria-label={frame.sides.map((s) => s.name).join(" и ") + ". Выберите момент"}
                  >
                    {moments.map((m, i) => (
                      <button
                        type="button"
                        key={m.ordinal}
                        aria-pressed={i === index}
                        onClick={() => {
                          revise({ moment: i, passage: false });
                          top();
                        }}
                      >
                        <span className="beatNumber">{m.time ? (m.lens?.kind === "subtitle" ? "С " : "") + m.time : "Эпизод " + m.ordinal}</span>
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="shotSpread" data-side={backstage ? 0 : side} data-backstage={backstage}>
                  <div className="setFocus">
                    <div className="stageAngles">
                      {frame.pair ? (
                        <DoubleFrame pair={frame.pair} side={side} split={target.split ?? [50, 100, 0][side]}
                          onSplit={split => revise({ split, side: split > 60 ? 1 : split < 40 ? 2 : 0 })} />
                      ) : lens && !backstage ? (
                        <MomentLens key={lens.source} lens={lens} revealed={!!target.revealed?.[lens.source]}
                          onChange={() => revise({ revealed: {
                            ...target.revealed, [lens.source]: !target.revealed?.[lens.source],
                          } })} />
                      ) : trace ? <Witness trace={trace} key={trace.id} /> : <Stage angle={backstage ? 3 + index : side} prop={story?.reverse.prop} />}
                      <div className="chairs" role="group" aria-label={trace ? "Моменты ссоры" : "С чьего места посмотреть"}>
                        {(backstage ? [2, 0, 1] : [1, 0, 2]).map(n => {
                          // The two seats exchange screen positions when the camera crosses the axis.
                          const label = trace ? ["Просьба", "До просьбы", "После"][n]
                            : n ? frame.sides[n - 1].name : frame.pair ? "Сравнить" : "Общий план";
                          return (
                            <button type="button" key={n} data-seat={n} aria-pressed={!backstage && side === n} onClick={() => setAngle(n)}>
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {story && (
                      <div className="reverseView">
                        <button type="button" aria-pressed={backstage} onClick={() => revise({ backstage: !backstage })}>
                          <svg viewBox="0 0 32 22" width="32" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M12 16C-6 14 0 4 16 4s21 10 5 12m4-5-5 5 6 3" />
                            <circle cx="16" cy="10" r="2" fill="currentColor" />
                          </svg>
                          {backstage ? "К разговору" : story.reverse.label}
                        </button>
                        {backstage && <p>{story.reverse.caption}</p>}
                      </div>
                    )}
                  </div>
                  <article className="shotCopy">
                    <p className="castEyebrow">
                      {across
                        ? "Параллель с фильмом «" + across.title + "»"
                        : canRead
                          ? "Весь фильм"
                          : study.level === "NONE"
                            ? "Без спойлеров"
                            : study.level === "ENDING" ? "Финал" : "По ходу фильма"}
                    </p>
                    <div aria-live="polite">
                      <h2 tabIndex={-1}>{outside?.title ?? shot.title}</h2>
                      <p>{outside?.reading ?? shot.lead}</p>
                    </div>
                    {!backstage && story && index === 0 && (
                      <div className="firstLook" role="group" aria-label={story.first}>
                        <h3>{story.first}</h3>
                        {story.options.map((label, i) => (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={impression === i}
                            onClick={() => setImpressions((map) => ({
                              ...map, [study.slug]: map[study.slug] === i ? undefined : i,
                            }))}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div aria-live="polite" aria-atomic="true" className="witnessLine">
                      {outside ? <p className="portraitQuestion">{outside.question}</p> : current ? (
                        <>
                          <h3>{trace ? "Если мне ближе " + current.name : current.name}</h3>
                          <p>{current.text}</p>
                        </>
                      ) : (
                        <p className="portraitQuestion">{shot.question}</p>
                      )}
                    </div>
                    {outside && moments && (
                      <button type="button" className="lookInvite" onClick={() => {
                        revise({ moment: jump, passage: false });
                        track.current?.querySelectorAll("button")[jump]?.focus({ preventScroll: true });
                        top();
                      }}>
                        Сопоставить с эпизодом «{moments[jump].label}» →
                      </button>
                    )}
                    {frame.revisit && (
                      <div className="earlierMoment">
                        <button type="button" aria-expanded={!!target.revisited}
                          onClick={() => revise({ revisited: !target.revisited })}>
                          <span aria-hidden="true">{target.revisited ? "−" : "↶"}</span> {frame.revisit.label}
                        </button>
                        {target.revisited && (
                          <div>
                            <p>{frame.revisit.observation}</p>
                            <p>{frame.revisit.question}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {!backstage && story && index === 2 && (
                      <div className="memoryNote">
                        {impression !== undefined && <p>{story.answers[impression]}</p>}
                        <button type="button" onClick={revisit}>← {story.back}</button>
                        <details key={study.slug}>
                          <summary>Перед кем мы в ответе?</summary>
                          <p>{story.cost}</p>
                          <p>{story.limit}</p>
                        </details>
                      </div>
                    )}
                    {!backstage && story && index === 2 && study.levels.power && !study.encounters.some((m) => m.key === "power") && (
                      <details className="endingInvite" key={study.slug}>
                        <summary>Кому служит тот, у кого есть власть?</summary>
                        <p>Посмотрим, кто принимает решение и кто рискует в последней части фильма «{study.title}».</p>
                        <button
                          type="button"
                          onClick={() => go({ slug: study.slug, level: study.levels.power, key: "power" })}
                        >
                          Открыть разбор с финалом →
                        </button>
                      </details>
                    )}
                    {!backstage && shot.passage && (
                      <details
                        className="passage"
                        key={study.slug + frame.key}
                        open={target.passage}
                        onToggle={({ currentTarget: note }) => {
                          if (note.open) note.scrollIntoView({ block: "nearest", behavior: "instant" });
                        }}
                      >
                        <summary>{shot.passage.heading} <span>{shot.passage.ref}</span></summary>
                        <ReadingNote passage={shot.passage} />
                      </details>
                    )}
                    <Evidence key={study.slug + frame.key + index} study={study} ids={shot.refs} />
                    {!backstage && secondLook?.meeting === frame.key && secondLook.moment === index && (
                      <button type="button" className="lookInvite" onClick={() => previous?.reconsider && previous.slug === target.slug ? back() :
                        go({ slug: study.slug, level: study.level, reconsider: true })}>
                        {previous?.reconsider && previous.slug === target.slug ? "Вернуться к своей оценке" : "Как сочувствие меняет мой взгляд?"} →
                      </button>
                    )}
                    {place && <StudyLink key={study.slug + frame.key + index + "-" + side + "-" + backstage} place={place} />}
                  </article>
                </div>
                <div className="castJunction">
                  {study.encounters.length > 1 && (
                    <div className="threadList">
                      <h3>Другие встречи</h3>
                      {study.encounters
                        .filter((m) => m !== frame)
                        .map((m) => (
                          <button
                            type="button"
                            key={m.key}
                            onClick={() => go({ slug: target.slug, level: target.level, key: m.key })}
                          >
                            {m.sides.map((s) => s.name).join(" и ")}
                            <span>{m.title}</span>
                          </button>
                        ))}
                    </div>
                  )}
                  <div className="crossing">
                    {returning && frame.key === "power" && (
                      <aside className="twoCases">
                        <h3>Что значит «отпустить»?</h3>
                        <p>Труман хочет распоряжаться собственной жизнью. Когда Брайан отпускает друга, он принимает решение и за тех, кого должен защищать. Кто из этих людей мог бы сказать «нет» и быть услышанным?</p>
                      </aside>
                    )}
                    {comparison && across.story && story && (
                      <aside className="twoCases">
                        <h3>Где кончается сходство?</h3>
                        <p>{index === 0
                          ? "На мосту мы видим привычную близость. В погоне — риск ради человека, с которым едва знаком. Ни давность дружбы, ни смелый поступок сами по себе не доказывают искренности."
                          : index === 1
                            ? "Один друг просит заверить его, что ему не лгут. Другой доверяет семейную историю, не зная, кто его слушает. В какой момент молчание уже помогает обману?"
                            : "В одной истории тайна остаётся в руках тех, кто распоряжается встречей. В другой ради раненого человека приходится раскрыться. Всегда ли сберечь доверие друга — лучшее, что можно для него сделать?"}</p>
                      </aside>
                    )}
                    {parallel && required && required !== "NONE" && !known ? (
                      <details key={frame.key}>
                        <summary>
                          Сравнить с фильмом «{partner.title}» · {spoilerLevelName(required)}
                        </summary>
                        {parallel}
                      </details>
                    ) : (
                      parallel
                    )}
                  </div>
                  <div className="allPeople">
                    {study.storyLevel && !study.moments && (
                      <details className="storyInvite">
                        <summary>Как меняется доверие?</summary>
                        <p>Три эпизода о дружбе. Важные повороты сюжета фильма «{study.title}», без финала.</p>
                        <button
                          type="button"
                          onClick={() =>
                            go({ slug: study.slug, level: study.storyLevel!, key: "friend", moment: 0 })
                          }
                        >
                          {study.provisional ? "К первой поездке" : "К первому разговору"} →
                        </button>
                      </details>
                    )}
                    {canRead ? (
                      <button type="button" onClick={() => read(current?.id ?? undefined)}>
                        {current?.id ? "Портрет · " + current.name : "Все портреты"} →
                      </button>
                    ) : (
                      <details>
                        <summary>Все герои и библейский разбор</summary>
                        <p>
                          Портреты раскрывают финал фильма «{study.title}». Эти страницы можно оставить до
                          конца чтения.
                        </p>
                        <button type="button" onClick={() => read(current?.id ?? undefined)}>
                          Открыть портреты с финалом
                        </button>
                      </details>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </Modal>
  );
}
