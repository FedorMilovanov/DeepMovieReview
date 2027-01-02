"use client";

import { useEffect, useRef, useState } from "react";
import { readingPlace } from "./reading-place";
import { createPortal } from "react-dom";
import type { Publication } from "@/data/movie/project";
import { canRevealSpoiler, SPOILER_LEVELS, type SpoilerLevel } from "@/lib/spoilers";
import { parseStudyHash } from "@/lib/movie/bookmark";
import { watchPath } from "@/lib/movie-path";
import type { CinemaStage, Destination } from "./cinema-stage";

// Only links rendered for this edition may launch a visit. Pasted links use
// the standalone reader's normal spoiler prompt. History cannot grant consent.
function destination(link: HTMLAnchorElement, book: Publication, level: SpoilerLevel): Destination | null {
  if (link.origin !== location.origin) return null;
  if (link.pathname === watchPath(book.slug)) {
    if (!link.hash) return { part: 0, view: 0 };
    const match = /^#scene-(10|[1-9])-([1-3])$/.exec(link.hash);
    if (!match) return null;
    const part = Number(match[1]) - 1;
    return book.levels[part] <= SPOILER_LEVELS.indexOf(level) ? { part, view: Number(match[2]) - 1 } : null;
  }
  const study = parseStudyHash(link.hash);
  if (!study || study.slug !== book.slug) return null;
  if ("person" in study && level === "FULL") return { person: study.person };
  if ("key" in study && study.key === "power" && study.moment === 0 && canRevealSpoiler(level, "ENDING")) {
    return { meeting: study.key, moment: study.moment, side: study.side };
  }
  if ("key" in study && (study.key === "friend" || (study.key === "kitchen" && study.moment === 0)) && canRevealSpoiler(level, "MAJOR")) {
    return { meeting: study.key, moment: study.moment, side: study.side, backstage: study.backstage };
  }
  return null;
}

type Visit = { link: HTMLAnchorElement; target: Destination; scene?: { part: number; view: number } };

export function ArticleCinema({ book, level }: { book: Publication; level: SpoilerLevel }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [Stage, setStage] = useState<typeof CinemaStage>();
  useEffect(() => {
    const article = marker.current?.closest("article");
    if (!article || typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;
    const links = Array.from(article.querySelectorAll<HTMLAnchorElement>("a[data-cinema]"));
    for (const link of links) link.setAttribute("aria-haspopup", "dialog");
    let active: HTMLAnchorElement | undefined;
    let returnToText: (() => void) | undefined;
    function open(link: HTMLAnchorElement, scene?: Visit["scene"]) {
      const target = destination(link, book, level);
      if (!target) return false;
      if (!active) returnToText = readingPlace(link);
      active = link;
      setVisit({ link, target, scene });
      import("./cinema-stage").then(({ CinemaStage }) => {
        if (active) setStage(() => CinemaStage);
      }).catch(() => {
        if (active === link) location.replace(link.href);
      });
      return true;
    }
    const follow = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey ||
          event.metaKey || event.shiftKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-cinema]");
      if (!link || !links.includes(link)) return;
      if (active) {
        event.preventDefault();
        return;
      }
      if (!open(link)) return;
      try {
        history.pushState({ cinema: { href: link.href } }, "", location.href);
        event.preventDefault();
      } catch {
        active = undefined;
        setVisit(null);
      }
    };
    const restore = () => {
      const item = history.state?.cinema;
      const link = item && links.find(l => l.href === item.href);
      const scene = item?.scene;
      if (link && (!scene || (level === "FULL" && Number.isInteger(scene.part) &&
        book.levels[scene.part] !== undefined && [0, 1, 2].includes(scene.view))) && open(link, scene)) return;
      if (!active) return;
      active = undefined;
      setVisit(null);
      returnToText?.();
    };
    article.addEventListener("click", follow);
    window.addEventListener("popstate", restore);
    return () => {
      active = undefined;
      article.removeEventListener("click", follow);
      window.removeEventListener("popstate", restore);
      for (const link of links) link.removeAttribute("aria-haspopup");
    };
  }, [book, level]);

  function enterScene(part: number, view: number) {
    if (!visit || level !== "FULL" || book.levels[part] === undefined || ![0, 1, 2].includes(view)) return;
    const scene = { part, view };
    history.pushState({ cinema: { href: visit.link.href, scene } }, "", location.href);
    setVisit({ ...visit, scene });
  }
  return <><span hidden ref={marker} />
    {visit && createPortal(Stage ?
      <Stage book={book} level={level} target={visit.target} scene={visit.scene}
        close={() => history.back()} visit={level === "FULL" ? enterScene : undefined} /> :
      <div className="cinemaWaiting">
        <span role="status">Открываем разбор…</span>
        <button type="button" onClick={() => history.back()}>Отмена</button>
      </div>, document.body)}
  </>;
}
