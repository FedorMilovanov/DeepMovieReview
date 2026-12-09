"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EvidencePanel } from "@/components/investigation/evidence-panel";
import type { ProjectedEvidenceCard } from "@/lib/film-investigation";

/** Progressive enhancement of real server-rendered links. One dialog for the
 * entire reading surface; no hash mutation, scroll owner or client-side corpus. */
export function ArticleEvidenceReader({
  cards,
  children,
}: {
  cards: ProjectedEvidenceCard[];
  children: ReactNode;
}) {
  const article = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLAnchorElement | null>(null);
  const [selected, setSelected] = useState<ProjectedEvidenceCard | null>(null);

  useEffect(() => {
    const root = article.current;
    const modal = dialog.current;
    if (!root || !modal || typeof modal.showModal !== "function") return;
    const byId = new Map(cards.map((card) => [card.id, card]));
    function cardFor(anchor: HTMLAnchorElement) {
      const id = anchor.dataset.readerEvidence;
      const card = id ? byId.get(id) : undefined;
      return card && anchor.getAttribute("href") === card.dossierAnchorHref
        ? card : undefined;
    }

    const links = [...root.querySelectorAll<HTMLAnchorElement>("a[data-reader-evidence]")]
      .filter((link) => cardFor(link));
    for (const link of links) link.setAttribute("aria-haspopup", "dialog");

    function inspect(event: MouseEvent) {
      // New tabs, downloads, modified clicks and unsupported cards retain the
      // exact original href. A failed enhancement must not cancel navigation.
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
          event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>("a[data-reader-evidence]") : null;
      if (!anchor || !root!.contains(anchor) ||
          (anchor.target && anchor.target !== "_self") ||
          anchor.hasAttribute("download")) return;
      const card = cardFor(anchor);
      if (!card || !modal!.isConnected || modal!.open) return;
      trigger.current = anchor;
      // showModal synchronously moves focus; the named content must already
      // exist when the browser announces the dialog to assistive technology.
      flushSync(() => setSelected(card));
      try {
        modal!.showModal();
      } catch {
        trigger.current = null;
        setSelected(null);
        return;
      }
      event.preventDefault();
    }

    root.addEventListener("click", inspect);
    root.dataset.readerEvidenceReady = "true";
    return () => {
      root.removeEventListener("click", inspect);
      delete root.dataset.readerEvidenceReady;
      for (const link of links) link.removeAttribute("aria-haspopup");
    };
  }, [cards]);

  return (
    <>
      <article ref={article} className="articleShell">{children}</article>
      <EvidencePanel
        card={selected}
        dialogRef={dialog}
        returnFocus={trigger}
        presentation="reader"
        onDismiss={() => {
          trigger.current = null;
          setSelected(null);
        }}
        onFollowDossier={() => {
          // Explicit navigation to the full register belongs to the existing
          // fragment/focus owners, not the dialog's focus-return handler.
          trigger.current = null;
          dialog.current?.close();
        }}
      />
    </>
  );
}
