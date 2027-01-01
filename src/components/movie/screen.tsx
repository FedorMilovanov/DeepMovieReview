"use client";
import { ScriptureText } from "@/components/scripture-text";
import { useState, useRef, useEffect, useLayoutEffect, useEffectEvent, useCallback } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import type { Edition, Publication } from "@/data/movie/project";
import { SPOILER_LEVELS, withSpoilerQuery } from "@/lib/spoilers";
import { useHydrated } from "@/lib/use-hydrated";
import { loadEdition } from "./load-edition";
import { MovieBrandMark } from "@/components/movie-brand-mark";
import { Modal, type Bookmark } from "./modal";
import { Art } from "./art";
import { takeFrame, type Splice } from "./optics";
import { Montage } from "./montage";
import { People } from "./people";

import { pad, I } from "./icons";
import { Reading, Note, Compare, Check } from "./reading";
type Position = { part: number; view: number; access: number; pair?: number; afterAdvice?: boolean };
type Approach = { origin?: Position; pair?: number };
type Panel = "compare" | "index" | "gate" | "reading" | "sources" | "settings" | "end" | "montage";
const start: Position = { part: 0, view: 0, access: 0 };
const previews = [
  "Утро в Сихейвене",
  "Странная погода",
  "Далёкий берег",
  "За семейным столом",
  "Горизонт",
  "Время в кадре",
  "Право выбирать",
  "Мы в зале",
  "Библейский взгляд",
  "Послесловие",
];
function save(pos: Position, replace = false) {
  try {
    const hash = "#scene-" + (pos.part + 1) + "-" + (pos.view + 1);
    if (replace) history.replaceState({ movie: pos }, "", hash);
    else history.pushState({ movie: pos }, "", hash);
  } catch {
    /* Embedded offline previews may not allow URL changes. */
  }
}
const names: Record<Exclude<Panel, "end" | "montage">, string> = {
  compare: "Два кадра",
  gate: "Дальше по сюжету",
  index: "Сцены фильма",
  sources: "Сверка с фильмом",
  reading: "Читать глубже",
  settings: "Режим просмотра",
};
export function Screen({
  book,
  initial,
  localChapters = false,
  openChapter = false,
  visit,
}: {
  book: Publication;
  initial: Edition;
  localChapters?: boolean;
  openChapter?: boolean;
  /** A temporary visit from the article. Its parent owns focus and history. */
  visit?: { position: Position; back: () => void; label: string };
}) {
  const { experienceMode, setExperienceMode, ambientMedia, reducedMotion, forcedColors, backend } =
    useExperienceQuality();
  const hydrated = useHydrated();
  const interactive =
    hydrated &&
    typeof HTMLDialogElement !== "undefined" &&
    typeof HTMLDialogElement.prototype.showModal === "function";
  const controller = useRef<AbortController | null>(null);
  const [bookmarks, setBookmarks] = useState<Record<string, Bookmark>>({});
  const [reply, setReply] = useState<number | null>(null);
  const [data, setData] = useState(initial);
  const activeEdition = useRef(initial);
  const [position, setPosition] = useState(visit?.position ?? start);
  const initialAccess = visit?.position.access ?? 0;
  const embedded = !!visit;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [conversation, setConversation] = useState<"here" | "directory" | null>(null);
  const [target, setTarget] = useState(0);
  const [cut, setCut] = useState(0);
  const [splice, setSplice] = useState<Splice | null>(null);
  const pending = useRef<{ view: number; approach?: Approach }>({ view: 0 });
  const allowed = useRef(initialAccess);
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const serial = useRef(0);
  const { part, view, access } = position;
  const scene = data.stops[part];
  const cue = scene.cues[view];
  const count = book.levels.length;
  // Restore focus once the incoming controls exist. A frame callback can run
  // before React commits the new view, or after the reader opens another panel.
  const movement = useRef<
    { position: Position; kind: "scene" } | { position: Position; kind: "view"; origin: Element | null } | null
  >(null);
  useLayoutEffect(() => {
    const move = movement.current;
    if (move?.position !== position) return;
    movement.current = null;
    const current = heading.current;
    if (!current || panel || conversation) return;
    const scroller = current.closest("dialog") ?? window;
    if (move.kind === "scene") {
      scroller.scrollTo({ top: 0, behavior: "instant" });
      current.focus({ preventScroll: true });
      return;
    }
    const stage = current.closest(".stage");
    if (move.origin && !move.origin.isConnected && document.activeElement === document.body)
      stage?.querySelector<HTMLElement>('.look[aria-pressed="true"]')?.focus({ preventScroll: true });
    const volume = stage?.querySelector(".volume")?.getBoundingClientRect();
    const words = stage?.querySelector(".words")?.getBoundingClientRect();
    if (!volume || !words || volume.top >= 0) return;
    // On short screens reveal the picture again, keeping the passage in view.
    const shift = Math.min(-volume.top + 6, innerHeight - words.bottom - 8);
    if (shift > 1) scroller.scrollBy({ top: -shift, behavior: "instant" });
  }, [position, panel, conversation]);
  const close = useCallback(() => {
    serial.current++;
    controller.current?.abort();
    setPanel(null);
    setBusy(false);
    setError("");
  }, []);
  const show = useCallback(
    async (pos: Position, push = true, origin?: Position) => {
      const seq = ++serial.current;
      try {
        setBusy(true);
        controller.current?.abort();
        controller.current = new AbortController();
        // Keep only the active edition. Returning to NONE drops all later evidence.
        const next =
          pos.access === initialAccess
            ? initial
            : pos.access === allowed.current
              ? activeEdition.current
              : await loadEdition(book.slug, pos.access, controller.current.signal);
        if (seq !== serial.current) return;
        if (!next.stops[pos.part] || !next.stops[pos.part].cues[pos.view]) throw Error("Invalid cut");
        if (push && !embedded) save(pos, location.hash === `#scene-${pos.part + 1}-${pos.view + 1}`);
        activeEdition.current = next;
        if (pos.access === 0 && allowed.current !== pos.access) {
          setBookmarks({});
          setReply(null);
          setCut(0);
        }
        // Only a deliberate step through the deck has a preceding frame.
        // Neither the URL nor remembered state grants access to an edition.
        setSplice(
          origin && Math.abs(origin.part - pos.part) === 1
            ? takeFrame(
                heading.current,
                next.stops[Math.min(origin.part, pos.part)].object,
                origin.part > pos.part,
              )
            : null,
        );
        allowed.current = pos.access;
        setData(next);
        setConversation(null);
        movement.current = { position: pos, kind: "scene" };
        setPosition(pos);
        setBusy(false);
        setError("");
        setPanel(null);
      } catch {
        if (seq === serial.current) {
          setError("Не удалось открыть сцену. Можно попробовать ещё раз.");
          setBusy(false);
        }
      }
    },
    [book.slug, initial, initialAccess, embedded],
  );
  useEffect(() => {
    if (!interactive) return;
    if (embedded) {
      heading.current?.focus({ preventScroll: true });
      return () => { controller.current?.abort(); };
    }
    const restore = () => {
      if (openChapter && location.hash === "#read") {
        setPanel("reading");
        return;
      }
      const match = location.hash.match(/^#scene-(10|[1-9])-([1-3])$/);
      if (!match) {
        void show({ ...start, access: allowed.current }, false);
        return;
      }
      const to = Number(match[1]) - 1,
        look = Number(match[2]) - 1;
      const required = book.levels[to];
      if (required > allowed.current) {
        serial.current++;
        controller.current?.abort();
        setError("");
        pending.current = { view: look };
        setBusy(false);
        setTarget(to);
        setPanel("gate");
        return;
      }
      const state = history.state?.movie;
      const sameEntry = state?.part === to && state?.view === look;
      const pair =
        sameEntry &&
        Number.isInteger(state.pair) &&
        activeEdition.current.joins[state.pair]?.points.some((point) => point.part === to)
          ? state.pair
          : undefined;
      void show(
        {
          part: to,
          view: look,
          access: allowed.current,
          pair,
          afterAdvice: sameEntry && state.afterAdvice === true,
        },
        false,
      );
    };
    const frame = location.hash ? requestAnimationFrame(restore) : 0;
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    window.addEventListener("popstate", restore);
    return () => {
      controller.current?.abort();
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", restore);
    };
  }, [show, book, interactive, openChapter, embedded]);
  function arrive(to: number, look: number, level: number, approach?: Approach) {
    const origin = approach?.origin;
    const afterAdvice =
      origin !== undefined && origin.part + 1 === to && !!data.stops[origin.part].prompt && reply !== null;
    void show({ part: to, view: look, access: level, pair: approach?.pair, afterAdvice }, true, origin);
  }
  const choose = (to: number, look = 0, approach?: Approach) => {
    if (to < 0 || busy) return;
    if (to >= count) {
      setCut(data.joins.length - 1);
      setPanel("end");
      return;
    }
    if (book.levels[to] > access) {
      pending.current = { view: look, approach };
      setTarget(to);
      setPanel("gate");
      return;
    }
    if (to === part && !panel) {
      if (look !== view) {
        const origin = document.activeElement;
        const pos = { ...position, view: look };
        if (!embedded) save(pos, true);
        setSplice(null);
        movement.current = { position: pos, kind: "view", origin };
        setPosition(pos);
      }
    } else arrive(to, look, access, approach);
  };
  function fromIndex(next: number) {
    if (next !== part) choose(next);
    else if (panel === "index") close();
  }
  function openMontage() {
    const related = data.joins.findIndex((pair) => pair.points.some((p) => p.part === part));
    setCut(position.pair ?? (related >= 0 ? related : data.joins.length - 1));
    setPanel("montage");
  }
  function openEdition(level: number) {
    if (target === part) void show({ ...position, access: level });
    else arrive(target, pending.current.view, level, pending.current.approach);
  }
  const advance = () => (view === 2 ? choose(part + 1, 0, { origin: position }) : choose(part, view + 1));
  const rewind = () => (view === 0 ? choose(part - 1, 2, { origin: position }) : choose(part, view - 1));
  // The disabled back button and a click on the backdrop can both send focus
  // outside the stage. Support the same arrows there, never inside a modal.
  const chooseByKey = useEffectEvent((e: KeyboardEvent) => {
    if (
      panel || conversation ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.defaultPrevented ||
      (e.key !== "ArrowLeft" && e.key !== "ArrowRight") ||
      (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input,textarea,select,dialog:not(.cinemaVisit),[role=slider]"))) ||
      window.getSelection()?.isCollapsed === false
    )
      return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      advance();
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      rewind();
    }
  });
  useEffect(() => {
    if (!interactive) return;
    const onKey = (e: KeyboardEvent) => chooseByKey(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [interactive]);
  const moveAllowed =
    interactive &&
    backend !== "unknown" &&
    backend !== "none" &&
    ambientMedia &&
    !reducedMotion &&
    !forcedColors;
  const requested = book.levels[target];
  const conclusion = target !== part && requested === 4 && access === 3;
  const sourceIds = cue.refs;
  const reflection =
    reply === null
      ? undefined
      : scene.prompt?.view === view
        ? scene.prompt.answers[reply].response
        : view === 0 && position.afterAdvice
          ? scene.afterthoughts?.[reply]
          : undefined;
  const article = withSpoilerQuery(`/films/${book.slug}#${scene.id}`, SPOILER_LEVELS[access]);
  const following = view === 2 && part + 1 < count;
  return (
    <div
      className={"hall hall-" + scene.object}
      data-part={part}
      data-motion={moveAllowed}
      data-ready={interactive}
    >
      <div className="set" aria-hidden="true">
        {(scene.object === "lamp" || cue.backdrop) && (
          <picture>
            <img
              src={data.images[scene.object === "lamp" ? "street" : (cue.backdrop ?? cue.img)].src}
              alt=""
            />
          </picture>
        )}
      </div>
      <header className="mast">
        {visit ? (
          <button type="button" className="backToArticle" onClick={visit.back}>
            <I name="left" />{visit.label}
          </button>
        ) : <a
          href={book.catalog}
          className="brand"
          aria-label="MOVIE · КИНО · ЧЕЛОВЕК · ИСТИНА. К фильмам"
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
        >
          <MovieBrandMark active={hover} motionAllowed={moveAllowed} />
        </a>}
        <div className="by">
          <b>{book.title}</b>
          <span>
            {book.director} · {book.year}
          </span>
        </div>
        <nav aria-label="Просмотр">
          <button className="menu" onClick={() => setPanel("index")}>
            <I name="list" /> Сцены
          </button>
          <button
            className="icon"
            aria-label="Режим просмотра"
            title="Режим просмотра"
            onClick={() => setPanel("settings")}
          >
            <I name={moveAllowed ? "pause" : "play"} />
          </button>
          {interactive && document.fullscreenEnabled && (
            <button
              className="icon wide"
              aria-label="Полный экран"
              onClick={() => {
                (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                ).catch(() => setError("Полный экран недоступен в этом окне."));
              }}
            >
              <I name="expand" />
            </button>
          )}
        </nav>
      </header>
      <section className="stage" key={scene.id}>
        <div className="intro">
          <p className="over">
            {position.pair !== undefined && data.joins[position.pair] ? (
              <button type="button" className="returnToPair" onClick={openMontage}>
                <I name="left" /> К монтажной
              </button>
            ) : (
              <>
                <i />
                Сцена {pad(part + 1)} <span>/ {count}</span>
              </>
            )}
          </p>
          <h1 ref={heading} tabIndex={-1}>
            {scene.title[0]} <em>{scene.title[1]}</em>
          </h1>
        </div>
        <Art
          suspended={!!conversation}
          splice={splice}
          reply={reply}
          respond={(n) => setReply(reply === n ? null : n)}
          compare={() => setPanel("compare")}
          part={scene}
          view={view}
          images={data.images}
          paused={!!panel}
          select={(n) => choose(part, n)}
        />
        <div className="script">
          <div className="views" role="group" aria-label="Сменить ракурс">
            {scene.cues.map((step, i) => (
              <button
                type="button"
                className="look"
                aria-pressed={i === view}
                key={i}
                onClick={() => choose(part, i)}
              >
                {step.label}
              </button>
            ))}
          </div>
          <div className="words" aria-live="polite" aria-atomic="true">
            <p key={view}>
              {reflection ?? <ScriptureText text={cue.words} references={cue.scriptureRefs} />}
            </p>
          </div>
          <div className="options">
            <button onClick={() => setPanel("sources")}>
              <I name="shot" />
              {cue.source && !sourceIds.length
                ? "Рассказ режиссёра"
                : part === 0 && view === 1
                  ? "Проверить версию"
                  : sourceIds.some((id) => data.images[id])
                    ? "Кадр и источник"
                    : "К источникам"}
            </button>
            {cue.conversation && (
              <button
                className="sideReading"
                aria-label={
                  cue.conversation.citation
                    ? cue.conversation.citation + " · " + cue.conversation.names
                    : "Герои и выбор · " + cue.conversation.names
                }
                onClick={() => setConversation("here")}
              >
                {cue.conversation.citation ?? "Герои"}
              </button>
            )}
            <button onClick={() => setPanel("reading")}>
              <I name="book" />
              Читать глубже
            </button>
          </div>
        </div>
      </section>
      {!interactive && !localChapters && (
        <a className="chapterLink fallbackLink" href={article}>
          Читать исследование без интерактива <I name="right" />
        </a>
      )}
      <footer className="deck">
        <button className="back icon" disabled={part === 0 && view === 0} onClick={rewind} aria-label="Назад">
          <I name="left" />
        </button>
        <div className="strip" role="group" aria-label="Перейти к сцене">
          {book.levels.map((tier, i) => (
            <button
              key={i}
              className="frame"
              onClick={() => fromIndex(i)}
              title={data.stops[i]?.title.join(" ") ?? previews[i]}
              aria-label={`Сцена ${pad(i + 1)}. ${data.stops[i]?.title.join(" ") ?? previews[i]}`}
              aria-current={i === part ? "step" : undefined}
              data-lock={tier > access}
              data-past={i < part}
            >
              <span>{pad(i + 1)}</span>
              <i style={{ transform: `scaleX(${i === part ? (view + 1) / 3 : i < part ? 1 : 0})` }} />
            </button>
          ))}
        </div>
        <button className="mini" onClick={() => setPanel("index")} aria-label="Выбрать сцену">
          {book.levels.map((_, i) => (
            <i key={i} style={{ opacity: i > part ? 0.23 : 1 }} />
          ))}
        </button>
        <button className={following ? "forward destination" : "forward"} onClick={advance}>
          {following ? (
            <span>
              <small>Сцена {pad(part + 2)}</small>
              {data.stops[part + 1]?.title.join(" ") ?? previews[part + 1]}
            </span>
          ) : view === 2 ? (
            "Завершить"
          ) : scene.object === "vessel" && view === 1 ? (
            "Открыть бутылку"
          ) : (
            "Дальше"
          )}
          <I name="right" />
        </button>
      </footer>
      {error && !panel && <p role="alert">{error}</p>}
      {(panel === "end" || panel === "montage") && (
        <Montage
          close={close}
          variant={panel}
          data={data}
          start={cut}
          visit={(pair, point) => {
            choose(point.part, point.view, { pair });
          }}
          index={() => setPanel("index")}
          reset={() => void show(start)}
          people={() => setConversation("directory")}
        />
      )}
      {conversation && (
        <People
          slug={book.slug}
          level={SPOILER_LEVELS[access]}
          meeting={cue.conversation?.key}
          passage={!!cue.conversation?.citation && conversation === "here"}
          directory={conversation === "directory"}
          close={() => setConversation(null)}
          visit={(to, look) => {
            setConversation(null);
            setPanel(null);
            choose(to, look);
          }}
        />
      )}
      {panel && panel !== "end" && panel !== "montage" && (
        <Modal
          key={panel}
          label={panel === "sources" && cue.source ? "За кадром" : names[panel]}
          toolbar={
            panel === "index" && data.joins.length > 0 ? (
              <button type="button" className="pairShortcut" onClick={openMontage}>
                <I name="shot" /> Как связаны сцены <I name="right" />
              </button>
            ) : undefined
          }
          close={() => {
            if (panel === "gate" && !embedded) save(position, true);
            close();
          }}
          variant={panel}
          mark={panel === "reading" ? bookmarks[scene.id] : undefined}
          remember={
            panel === "reading" ? (mark) => setBookmarks((old) => ({ ...old, [scene.id]: mark })) : undefined
          }
        >
          {panel === "compare" && <Compare data={data} index={part} />}
          {panel === "sources" &&
            (part === 0 && view === 1 ? (
              <Check data={data} ids={sourceIds} />
            ) : (
              <div className="notes">
                {cue.source && (
                  <section className="note">
                    <h3>{cue.label}</h3>
                    <p>{cue.source.note}</p>
                    <a href={cue.source.url} target="_blank" rel="noopener noreferrer">
                      {cue.source.label} <I name="right" />
                    </a>
                  </section>
                )}
                {sourceIds.map((id) => (
                  <Note data={data} key={id} id={id} />
                ))}
              </div>
            ))}
          {panel === "reading" && (
            <Reading
              startLong={bookmarks[scene.id]?.long ?? openChapter}
              data={data}
              index={part}
              article={localChapters ? undefined : article}
              embedded={embedded}
            />
          )}
          {panel === "index" && (
            <section className="contents">
              <h2>{book.title}</h2>
              {book.levels.map((tier, i) => (
                <button key={i} aria-current={i === part ? "step" : undefined} onClick={() => fromIndex(i)}>
                  <span>{pad(i + 1)}</span>
                  {data.stops[i] && (
                    <picture className="thumb">
                      <img alt="" src={data.images[data.stops[i].cues[i === part ? view : 0].img].src} />
                    </picture>
                  )}
                  <span className="sceneName">
                    {data.stops[i]?.title.join(" ") ?? previews[i]}
                    {i === part && <small>Вы здесь · {cue.label}</small>}
                    {tier > access && <small>{book.labels[tier]}</small>}
                  </span>
                  <I name={tier > access ? "lock" : "right"} />
                </button>
              ))}
              {localChapters ? (
                <button className="chapterLink" onClick={() => setPanel("reading")}>
                  К тексту главы <I name="book" />
                </button>
              ) : (
                <a className="chapterLink" href={article}>
                  К тексту исследования <I name="book" />
                </a>
              )}
              {access !== 4 && (
                <button
                  className="all"
                  onClick={() => {
                    setTarget(part);
                    setPanel("gate");
                  }}
                >
                  Открыть все сцены, включая финал
                </button>
              )}
              {access > 0 && (
                <button className="all" onClick={() => void show(start)}>
                  К началу без спойлеров
                </button>
              )}
            </section>
          )}
          {panel === "gate" && (
            <section className="gateText">
              <p className="slug">
                {book.title}　/　{target === part ? "Весь фильм" : `Сцена ${pad(target + 1)}`}
              </p>
              <h2>
                {conclusion
                  ? "После эфира"
                  : target === part || requested === 4
                    ? "Открыть весь разбор?"
                    : requested === 3
                      ? "Дальше — финал"
                      : requested === 2
                        ? "Сюжетный поворот"
                        : "Первые события фильма"}
              </h2>
              <p>
                {conclusion
                  ? "Финал уже открыт. Дальше — последняя реплика фильма и вывод автора о зрителе."
                  : target === part || requested >= 3
                    ? "Вы увидите развязку. Можно вернуться к текущей сцене и сохранить интригу."
                    : requested === 2
                      ? "Впереди разговор о близких Трумана. Он раскроет один из поворотов сюжета. Финал останется закрытым."
                      : "Дальше — ещё один случай в Сихейвене. Мы пока сохраним в тайне главные повороты и финал."}
              </p>
              <button
                className="forward"
                disabled={busy}
                onClick={() => openEdition(target === part ? 4 : requested)}
              >
                {busy
                  ? "Открываем…"
                  : conclusion
                    ? "Открыть послесловие"
                    : target === part
                      ? "Открыть все сцены"
                      : requested >= 3
                        ? "Открыть финал"
                        : "Продолжить"}
                <I name="right" />
              </button>
              {target !== part && requested < 4 && (
                <button type="button" className="allowFilm" disabled={busy} onClick={() => openEdition(4)}>
                  Открыть весь разбор с финалом
                </button>
              )}
              <button
                className="stay"
                onClick={() => {
                  if (!embedded) save(position, true);
                  close();
                }}
              >
                Остаться здесь
              </button>
            </section>
          )}
          {panel === "settings" && (
            <section className="gateText">
              <h2>Движение и свет</h2>
              <p>
                {moveAllowed
                  ? "Остановите движение, чтобы рассмотреть иллюстрации. Тексты и источники останутся доступны."
                  : "Сейчас открыты неподвижные иллюстрации. Меняйте ракурсы кнопками под изображением."}
              </p>
              {(moveAllowed || experienceMode === "lite") && (
                <button
                  className="forward"
                  onClick={() => setExperienceMode(experienceMode === "lite" ? "auto" : "lite")}
                >
                  {experienceMode === "lite" ? "Автоматический режим" : "Остановить движение"}
                </button>
              )}
              <p className="hint">
                {reducedMotion || forcedColors
                  ? "Приоритет у системных настроек доступности."
                  : "Стрелки клавиатуры меняют ракурс. Esc закрывает окно."}
              </p>
            </section>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </div>
  );
}
