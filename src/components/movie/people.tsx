"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { PeopleStudy } from "@/data/movie/people";
import { watchPath } from "@/lib/movie-path";
import { spoilerLevelName, type SpoilerLevel } from "@/lib/spoilers";
import { countershotPrint, loadPeople } from "./load-people";
import { Modal } from "./modal";
import { I } from "./icons";
import { ChapterLink } from "@/components/scripture-text";
import type { Passage } from "@/lib/scripture";

function Stage({ angle }: { angle: number }) {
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
        model.current = mountCountershot(el, lost);
        model.current.focus(latest.current, true);
        if (el.dataset.live !== "false") el.dataset.live = "true";
      })
      .catch(lost);
    return () => {
      cancelled = true;
      model.current?.dispose();
      model.current = null;
    };
  }, [enabled, reportRendererFailure]);
  return (
    <div className="conversationStage" aria-hidden="true">
      <picture>
        <img src={countershotPrint(angle)} width="896" height="480" alt="" draggable={false} />
      </picture>
      {enabled && <canvas ref={canvas} />}
    </div>
  );
}

type Target = {
  slug: string;
  level: SpoilerLevel;
  key?: string;
  person?: string;
  side?: number;
  passage?: boolean;
  moment?: number;
  impression?: number;
};

function ReadingNote({ passage }: { passage: Passage }) {
  return (
    <div className="readingNote">
      <p>{passage.context}</p>
      <ChapterLink reference={passage.ref} label="Читать главу целиком ↗" />
      <p className="application">{passage.application}</p>
    </div>
  );
}
const bridges: Record<string, string> = {
  morning: "Когда я становлюсь соучастником зрелища?",
  kitchen: "Что двое вправе знать друг о друге?",
  album: "Кто в семье решает за остальных?",
  friend: "Кто расплачивается за желание остаться своим?",
  power: "Кому служит человек, наделённый властью?",
};

function Evidence({ study, ids }: { study: PeopleStudy; ids: string[] }) {
  const records = ids.map((id) => study.records[id]);
  const linked = records.some((r) => r.href);
  return (
    <details className="portraitEvidence">
      <summary>На чём основан разбор</summary>
      {linked && <p>Внешние страницы могут раскрывать сюжет.</p>}
      {records.map((r, i) => (
        <div key={ids[i]}>
          <strong>{r.title}</strong>
          {r.observation && <p>{r.observation}</p>}
          {r.source &&
            (r.href ? (
              <a href={r.href} target="_blank" rel="noopener noreferrer">
                {r.source} ↗
              </a>
            ) : (
              <small>{r.source}</small>
            ))}
        </div>
      ))}
    </details>
  );
}

export function People({
  slug,
  level = "NONE",
  meeting,
  passage,
  directory = false,
  close,
  visit,
}: {
  slug: string;
  level?: SpoilerLevel;
  meeting?: string;
  passage?: boolean;
  directory?: boolean;
  close: () => void;
  visit?: (part: number, look: number) => void;
}) {
  const [trail, setTrail] = useState<Target[]>([
    { slug, level, key: meeting, passage, person: directory ? "first" : undefined },
  ]);
  const target = trail[trail.length - 1];
  const [pages, setPages] = useState<PeopleStudy[]>([]);
  const [failure, setFailure] = useState(false);
  const [retry, setRetry] = useState(0);
  const box = useRef<HTMLElement>(null);
  const study = pages.find((p) => p.slug === target.slug && p.level === target.level);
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
    if (study) box.current?.querySelector("h2")?.focus({ preventScroll: true });
  }, [study, target.key, target.person]);
  function go(next: Target) {
    setFailure(false);
    setTrail((old) => [...old, next]);
  }
  const back = () => {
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
  const frame = study?.encounters.find((m) => m.key === target.key) ?? study?.encounters[0];
  const person =
    target.person && study?.level === "FULL"
      ? (study.people.find((c) => c.id === target.person) ?? study.people[0])
      : undefined;
  const portrait = person?.portrait;
  const side = target.side ?? 0;
  const moments = frame?.key === "friend" ? study?.moments : undefined;
  const index = target.moment ?? 1;
  const shot = moments?.[index] ?? frame;
  const current = side === 0 ? undefined : shot?.sides[side - 1];
  const other = study?.people.find((c) => c.id === portrait?.other);
  const path = study && watchPath(study.slug);
  const linked = portrait?.scene;
  const partner = study?.partner;
  const bridge = frame && bridges[frame.key];
  const canRead = study?.level === "FULL";
  const read = (id?: string) => go({ slug: target.slug, level: "FULL", person: id ?? "first" });
  function revise(changes: Partial<Target>) {
    setTrail((old) => [...old.slice(0, -1), { ...old[old.length - 1], ...changes }]);
  }
  function setAngle(next: number) {
    revise({ side: next });
  }
  const required = frame && partner?.levels[frame.key];
  const known = pages.find((p) => p.slug === partner?.slug && p.encounters.some((m) => m.key === frame?.key));
  const parallel = partner && frame && required && bridge && (
    <button
      type="button"
      onClick={() => go({ slug: partner.slug, level: known?.level ?? required, key: frame.key })}
    >
      {bridge}
      <span>
        {required === "NONE" || known ? "В другом фильме" : "Открыть со спойлерами"} · {partner.title}
        {partner.provisional ? " (черновик)" : ""} →
      </span>
    </button>
  );
  const previous = trail.at(-2);
  const across = previous && previous.slug !== target.slug && pages.find((p) => p.slug === previous.slug);
  return (
    <Modal label="Герои и выбор" variant="encounters" close={close} toolbar={toolbar}>
      <section ref={box} className="encounterBody">
        {!study || !frame || !shot ? (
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
            {person && portrait ? (
              <div className="portraitSpread">
                <div className="castRail">
                  <p>Все герои разбора · {study.people.length}</p>
                  <div role="group" aria-label="Выбрать героя">
                    {study.people.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        aria-pressed={person.id === c.id}
                        onClick={() => {
                          if (person.id !== c.id) read(c.id);
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
                <article key={person.id} className="portraitPage">
                  <p className="castEyebrow">{person.name}</p>
                  <h2 tabIndex={-1}>{portrait.title}</h2>
                  <p>{portrait.moment}</p>
                  <p>{portrait.reading}</p>
                  <p className="qualification">{portrait.caution}</p>
                  {portrait.passage && (
                    <aside>
                      <h3>{portrait.passage.ref}</h3>
                      <ReadingNote passage={portrait.passage} />
                    </aside>
                  )}
                  <p className="portraitQuestion">{portrait.reflection}</p>
                  <Evidence study={study} ids={portrait.evidence} />
                  <div className="portraitMoves">
                    {study.encounters
                      .filter((m) => m.sides.some((s) => s.id === person.id))
                      .map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() =>
                            go({
                              ...target,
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
                <div className="shotSpread" data-side={side}>
                  <div className="setFocus">
                    <Stage angle={side} />
                    <div className="chairs" role="group" aria-label="С чьего места посмотреть">
                      {[frame.sides[0].name, "Общий план", frame.sides[1].name].map((label, i) => {
                        const n = [1, 0, 2][i];
                        return (
                          <button type="button" key={n} aria-pressed={side === n} onClick={() => setAngle(n)}>
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <article className="shotCopy">
                    <p className="castEyebrow">
                      {across
                        ? "Параллель с фильмом «" + across.title + "»"
                        : canRead
                          ? "Весь фильм"
                          : study.level === "NONE"
                            ? "Без спойлеров"
                            : "По ходу фильма"}
                    </p>
                    {moments && (
                      <div
                        className="storyTrack"
                        role="group"
                        aria-label="Дружба Трумана и Марлона. Выберите момент"
                      >
                        {moments.map((m, i) => (
                          <button
                            type="button"
                            key={m.time}
                            aria-pressed={i === index}
                            onClick={() => revise({ moment: i, passage: false })}
                          >
                            <time>{m.time}</time>
                            {m.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div aria-live="polite">
                      <h2 tabIndex={-1}>{shot.title}</h2>
                      <p>{shot.lead}</p>
                    </div>
                    <div aria-live="polite" aria-atomic="true" className="witnessLine">
                      {current ? (
                        <>
                          <h3>{current.name}</h3>
                          <p>{current.text}</p>
                        </>
                      ) : (
                        <p className="portraitQuestion">{shot.question}</p>
                      )}
                    </div>
                    {moments && index === 0 && (
                      <div className="firstLook" role="group" aria-label="Что вы заметили первым?">
                        <h3>Что вы заметили первым?</h3>
                        {["Близость", "Рекламу", "И то и другое"].map((label, i) => (
                          <button
                            key={i}
                            type="button"
                            aria-pressed={target.impression === i}
                            onClick={() => revise({ impression: target.impression === i ? undefined : i })}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    {moments && index === 2 && target.impression !== undefined && (
                      <div className="memoryNote">
                        <button type="button" onClick={() => revise({ moment: 0 })}>
                          ← К первому разговору
                        </button>
                        <p>
                          {
                            [
                              "На мосту вы прежде всего заметили близость. Меняет ли её смысл то, что за объятием отца и сына наблюдали в аппаратной?",
                              "На мосту вы сразу заметили рекламу. Значит ли это, что и в объятии отца и сына вы видите только работу на камеру?",
                              "На мосту вы увидели и близость, и рекламу. Могло ли шоу воспользоваться тем, что для самого Трумана по-настоящему дорого?",
                            ][target.impression]
                          }
                        </p>
                      </div>
                    )}
                    {shot.passage && (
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
                        <p>Три эпизода о дружбе. Откроются события до середины фильма «{study.title}».</p>
                        <button
                          type="button"
                          onClick={() =>
                            go({ slug: study.slug, level: study.storyLevel!, key: "friend", moment: 0 })
                          }
                        >
                          К первому разговору →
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
