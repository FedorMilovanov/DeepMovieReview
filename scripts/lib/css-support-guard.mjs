/**
 * R62 / D88 — a bare `:has()` rule silently does nothing in a browser that does not
 * support the selector, and the loss is invisible to every gate that runs in a
 * modern engine.
 *
 * Measured on the integration candidate 9bd677f, chromium 153: the reel's focus
 * gutter `.coverReelTrack:has(.coverReelLink:focus-visible)` is the only thing that
 * keeps the focus ring inside the clipping track. With that one rule inert — which
 * is exactly what an engine without `:has()` does — the ring's left edge is clipped
 * by 5.00 px at 320, 390, 820 and 1440. The owner's W13 decision says the focus
 * contour must remain fully visible, so this is a decision regression on older
 * engines, not a proven WCAG failure: the rest of the ring stays visible.
 *
 * This product already has the convention: `src/styles/optics/lenses.css` wraps its
 * `:has()` work in `@supports selector(:has(*))` and ships an explicit
 * `@supports not selector(:has(*))` fallback. The detector below reports rules that
 * do not follow it, and separates the focus-critical ones from decorative ones so
 * the report does not inflate a hover flourish into an accessibility defect.
 *
 * Pure text analysis: it never edits the product and never claims to have run an
 * old engine. An unsupported engine is modelled by disabling the rule, and that
 * modelling is labelled wherever it is used.
 */

const HAS_SUPPORTS = /@supports\s+(not\s+)?selector\(\s*:has\(/i;

/** Ranges of every `@supports selector(:has(…))` block, including the `not` form. */
function supportRanges(css) {
  const ranges = [];
  const stack = [];
  let index = 0;
  while (index < css.length) {
    const char = css[index];
    if (char === "/" && css[index + 1] === "*") {
      const end = css.indexOf("*/", index + 2);
      index = end === -1 ? css.length : end + 2;
      continue;
    }
    if (char === "{") {
      const preludeStart = css.lastIndexOf("}", index) + 1;
      const prelude = css.slice(preludeStart, index);
      const at = prelude.lastIndexOf("@");
      const isHasSupport = at !== -1 && HAS_SUPPORTS.test(prelude.slice(at));
      stack.push({ hasSupport: isHasSupport, negated: isHasSupport && /@supports\s+not/i.test(prelude.slice(at)), start: index });
      index += 1;
      continue;
    }
    if (char === "}") {
      const frame = stack.pop();
      if (frame?.hasSupport) ranges.push({ start: frame.start, end: index, negated: frame.negated });
      index += 1;
      continue;
    }
    index += 1;
  }
  return ranges;
}

/**
 * Every `:has(` occurrence that is not inside a `:has()` support query.
 * `focusCritical` marks the ones whose loss removes a focus indication.
 */
export function hasSupportGaps(css, file = "(inline)") {
  if (typeof css !== "string") throw new TypeError("CSS text is required");
  // Comments are blanked, not removed, so line numbers and offsets stay true.
  // Without this a comment ending just before a rule leaks into the selector, and
  // the `:has(` inside an `@supports` prelude is mistaken for a usage.
  // Newlines inside comments are preserved, otherwise every reported line number
  // after a multi-line comment is wrong — measured: the reel rule reported 19
  // instead of its true line 35.
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "));
  const ranges = supportRanges(text);
  const guarded = (position) => ranges.some((range) => position > range.start && position < range.end);
  const gaps = [];
  const pattern = /:has\(/g;
  for (const match of text.matchAll(pattern)) {
    const position = match.index;
    if (guarded(position)) continue;
    // The selector runs from the previous boundary to the next `{`.
    const start = Math.max(text.lastIndexOf("}", position), text.lastIndexOf("{", position), text.lastIndexOf(";", position)) + 1;
    const end = text.indexOf("{", position);
    const selector = text.slice(start, end === -1 ? undefined : end).trim().replace(/\s+/g, " ");
    // A support query's own prelude is not a usage of the selector.
    if (/@supports[^{}]*$/.test(text.slice(start, position))) continue;
    const line = text.slice(0, position).split("\n").length;
    gaps.push({
      file,
      line,
      selector: selector.slice(0, 200),
      focusCritical: /:focus-visible|:focus-within|:focus\b/.test(selector),
    });
  }
  return gaps;
}

/** Summarise a set of files; the focus-critical subset is the actionable one. */
export function supportGuardReport(files) {
  if (!Array.isArray(files)) throw new TypeError("An array of {file, css} is required");
  const gaps = files.flatMap(({ file, css }) => hasSupportGaps(css, file));
  return {
    files: files.length,
    gaps: gaps.length,
    focusCritical: gaps.filter((gap) => gap.focusCritical),
    decorative: gaps.filter((gap) => !gap.focusCritical),
  };
}
