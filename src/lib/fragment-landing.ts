/**
 * The geometry of arriving at a fragment.
 *
 * A fragment target is only reachable once everything above it has its final
 * height. Two things break that on this site, and both of them are structural
 * rather than stylistic:
 *
 * 1. `html { scroll-behavior: smooth }` (shell/base.css). A smooth scroll
 *    computes its destination when it starts and rides a delta for the whole
 *    animation. If the document grows underneath it — and it does, by 160% when
 *    the evidence appendix expands — the reader ends up the height of that
 *    growth away from the row they asked for.
 * 2. Evidence rows live inside `<details id="film-evidence-appendix">`. A
 *    collapsed disclosure has no height, so the target's position while closed
 *    is not its position once open.
 *
 * Nothing here touches the DOM tree; these are the two numbers a lander needs,
 * kept in one place so the entry path, the in-page path and their tests agree on
 * what "landed" means.
 */

/**
 * The offset a fragment target is supposed to sit at, once the sticky header
 * and the target's own scroll margin are accounted for.
 *
 * Read from computed style rather than hard-coded: the shell owns both numbers
 * (the header is 78 px tall, the register rows carry a 96 px scroll margin) and
 * a lander that assumed either would drift the first time the shell changed.
 */
export function expectedLandingOffset(element: Element, doc: Document = element.ownerDocument): number {
  const root = doc.documentElement;
  const view = doc.defaultView;
  if (!view) return 0;
  const padding = Number.parseFloat(view.getComputedStyle(root).scrollPaddingTop) || 0;
  const margin = Number.parseFloat(view.getComputedStyle(element).scrollMarginBlockStart) || 0;
  return padding + margin;
}

/**
 * Every closed `<details>` between the target and the document root.
 *
 * Returned outside-in, which is the order they have to be opened in: opening an
 * outer disclosure changes whether the inner one is rendered at all, and a
 * target inside a closed ancestor cannot be measured at any depth.
 */
export function closedDetailsAncestors(element: Element): HTMLDetailsElement[] {
  const closed: HTMLDetailsElement[] = [];
  // The element itself counts. A deep link may name the disclosure rather than
  // something inside it (`#truman-article-craft-windows` is the <details>), and
  // walking only ancestors left that fragment closed: measured, both the craft
  // windows and the corrections table stayed shut on land, so the reader arrived
  // at a collapsed summary with the cited table hidden behind it.
  let node: Element | null = element;
  while (node) {
    if (node instanceof node.ownerDocument.defaultView!.HTMLDetailsElement && !node.open) closed.push(node);
    node = node.parentElement;
  }
  return closed.reverse();
}

/**
 * A fragment identifier from an `href`, or `null` when the link is not a
 * same-document fragment.
 *
 * Only a bare `#id` on the current document is a fragment navigation. A link to
 * another route keeps its native behaviour: the landing happens on the next
 * document, before this one can interfere.
 */
export function fragmentIdFromHref(href: string | null | undefined): string | null {
  if (!href || !href.startsWith("#") || href.length < 2) return null;
  try {
    return decodeURIComponent(href.slice(1));
  } catch {
    return href.slice(1);
  }
}

/** Whether a fragment id names a destination that is actually in this document. */
export function fragmentTarget(doc: Document, id: string): HTMLElement | null {
  if (!id) return null;
  const found = doc.getElementById(id);
  return found instanceof doc.defaultView!.HTMLElement ? found : null;
}
