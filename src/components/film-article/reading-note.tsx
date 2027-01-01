"use client";

import { useEffect, useRef, useState } from "react";
import { readingPlace } from "./reading-place";
import { flushSync } from "react-dom";

type Note = {
  title: string;
  body: string;
  context: string;
  detail?: string;
  original?: string;
  record: string;
  image?: { src: string; alt: string };
};

// Read only marked fields from the projected, printable register. Never send
// another copy of the full edition (including hidden scenes) to the client.
function readNote(link: HTMLAnchorElement, article: HTMLElement): Note | undefined {
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname ||
      !/^#(evidence|source)-[\w-]+$/.test(url.hash)) return;
  const entry = document.getElementById(url.hash.slice(1));
  if (!entry?.hasAttribute("data-reading-note")) return;
  const text = (field: string) => entry.querySelector("[data-note-" + field + "]")?.textContent?.trim();
  const title = text("title");
  const body = text("body");
  if (!title || !body) return;
  const frame = article.querySelector<HTMLImageElement>('img[data-note-frame="' + entry.id + '"]');
  return {
    title, body,
    record: link.href,
    context: [text("time"), text("context")].filter(Boolean).join(" · "),
    detail: [
      text("detail"),
      link.closest("[data-reading-block]")?.nextElementSibling?.closest("[data-note-check]")?.textContent?.trim(),
    ].filter(Boolean).join(" "),
    original: entry.querySelector<HTMLAnchorElement>("a[data-note-original]")?.href,
    image: frame ? { src: frame.getAttribute("src")!, alt: frame.alt } : undefined,
  };
}

export function ReadingNote() {
  const box = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState<Note>();
  useEffect(() => {
    const modal = box.current;
    const article = modal?.closest("article");
    if (!modal || !article || !modal.showModal) return;
    const selector = 'a[href*="#evidence-"], .productionRefs a[href^="#source-"]';
    const links = Array.from(article.querySelectorAll<HTMLAnchorElement>(selector))
      .filter(link => document.getElementById(link.hash.slice(1))?.hasAttribute("data-reading-note"));
    for (const link of links) link.setAttribute("aria-haspopup", "dialog");
    let returnToText: (() => void) | undefined;
    let closing = false;
    const show = (link: HTMLAnchorElement) => {
      const current = readNote(link, article);
      if (!current || modal.open) return false;
      flushSync(() => setNote(current));
      returnToText = readingPlace(link);
      modal.showModal();
      modal.scrollTop = 0;
      return true;
    };
    const hide = () => {
      closing = false;
      modal.close();
      returnToText?.();
      returnToText = undefined;
      setNote(undefined);
    };
    // Same URL, one transient entry. The Next router adds its own state.
    // Back dismisses a note without touching the chapter fragment or scrolling.
    const follow = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey ||
          event.metaKey || event.shiftKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>(selector);
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const index = links.indexOf(link);
      if (index < 0 || !show(link)) return;
      try {
        history.pushState({ movieNote: { index, href: link.href } }, "", location.href);
        event.preventDefault();
      } catch {
        hide(); // Fall through to the real fragment when history is unavailable.
      }
    };
    const navigate = () => {
      const target = history.state?.movieNote;
      const link = target && links[target.index];
      if (link && link.href === target.href && !modal.open) show(link);
      else if (modal.open) hide();
    };
    const dismiss = (event: Event) => {
      event.preventDefault();
      if (closing) return;
      if (history.state?.movieNote) {
        closing = true;
        history.back();
      } else hide();
    };
    const click = (event: MouseEvent) => {
      if (event.target === modal || (event.target instanceof Element && event.target.closest("[data-dismiss]"))) dismiss(event);
    };
    article.addEventListener("click", follow);
    modal.addEventListener("cancel", dismiss);
    modal.addEventListener("click", click);
    window.addEventListener("popstate", navigate);
    article.dataset.notes = "ready";
    return () => {
      article.removeEventListener("click", follow);
      modal.removeEventListener("cancel", dismiss);
      modal.removeEventListener("click", click);
      window.removeEventListener("popstate", navigate);
      for (const link of links) link.removeAttribute("aria-haspopup");
      delete article.dataset.notes;
      modal.close();
    };
  }, []);
  return (
    <dialog ref={box} className="readingNote" aria-labelledby="reading-note-title">
      {note && <div className="notePaper">
        <header><span>{note.original ? "Источник" : "В фильме"}</span>
          <button type="button" data-dismiss aria-label="Закрыть и вернуться к тексту">×</button>
        </header>
        {note.image && <picture><img src={note.image.src} alt={note.image.alt} /></picture>}
        <div className="noteCopy">
          <small>{note.context}</small>
          <h2 id="reading-note-title">{note.title}</h2>
          <p>{note.body}</p>
          {note.detail && <details><summary>Об источнике</summary><p>{note.detail}</p></details>}
          {note.original && <a href={note.original} target="_blank" rel="noopener noreferrer">Открыть публикацию ↗</a>}
          <a href={note.record} target="_blank" rel="noopener noreferrer">Все сведения ↗</a>
          <button type="button" data-dismiss>Вернуться к тексту</button>
        </div>
      </div>}
    </dialog>
  );
}
