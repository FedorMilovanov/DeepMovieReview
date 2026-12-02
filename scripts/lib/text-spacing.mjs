/**
 * R57 / D73 — text spacing is judged at the clipping ancestor, not at the document.
 *
 * Both existing reflow assertions ask the document one question:
 * `document.documentElement.scrollWidth <= innerWidth + 1`. Measured on the
 * production build over 11 routes x 3 widths, that question answered "no
 * overflow" on all 33 combinations *while the WCAG 1.4.12 text-spacing override
 * was cutting text off the screen*. The reason is structural: `src/app/layout.tsx`
 * wraps every page in `.appShell`, and `src/styles/shell/header.css` gives that
 * wrapper `overflow: clip`. A clipped ancestor absorbs the overflow, so the
 * document never grows and the document-level gate is blind by construction.
 *
 * The same wrapper hid a defect that needs no override at all: the living-frame
 * lab's `.frame` used `aspect-ratio` with a definite `min-height`, which transfers
 * into the used WIDTH (the hero frame documents this trap in styles/home/hero.css).
 * At 390px the frame was 520px wide and 149.5px of it — caption and controls
 * included — was clipped away.
 *
 * So the unit of measurement here is a text run and the ancestor that clips it.
 * Three classes of census row exist and only one is a defect:
 *   - "content": rendered text a reader cannot reach. A violation.
 *   - "screenReaderOnly": the 1px + clip-path inset(50%) technique. Its overflow
 *     is the technique, present before any override; never a violation.
 *   - "decoration": no text of its own and hidden from assistive technology
 *     (`.lfGrain`, the moral-lens cursor ring). Nothing to read, nothing lost.
 *
 * Limits, stated on purpose: this measures the horizontal and vertical clip of
 * text runs in the current layout. It does not judge whether a scroll container
 * is discoverable, and `overflow: auto|scroll` is deliberately not a loss — that
 * content is reachable. A census with no measured element is an error, not a pass.
 */

/** The WCAG 2.2 SC 1.4.12 technique, plus the reflow widths this product declares. */
export const TEXT_SPACING = Object.freeze({
  lineHeight: 1.5,
  letterSpacingEm: 0.12,
  wordSpacingEm: 0.16,
  paragraphSpacingEm: 2,
  widths: Object.freeze([1440, 390, 320]),
  tolerancePx: 1,
});

/**
 * The override a reader's own stylesheet would apply. `!important` is required:
 * the product's type scale sets line-height on nearly every text owner, and a
 * user stylesheet must win. This string is injected by the audit, never shipped.
 */
export function textSpacingOverride(spacing = TEXT_SPACING) {
  return "*, *::before, *::after {" +
    ` line-height: ${spacing.lineHeight} !important;` +
    ` letter-spacing: ${spacing.letterSpacingEm}em !important;` +
    ` word-spacing: ${spacing.wordSpacingEm}em !important;` +
    " }" +
    ` p { margin-bottom: ${spacing.paragraphSpacingEm}em !important; }`;
}

/**
 * Page-side census. Serialised with fn.toString(), so it must stay self-contained:
 * no module-scope helper, no import, no closure over TEXT_SPACING.
 *
 * Returns one row per text-bearing element that a hidden/clip ancestor cuts, plus
 * the document-level numbers the old gate used — kept so the report can show that
 * they stayed green while the content was being cut.
 */
export function collectSpacingClips(options) {
  const tolerance = options && Number.isFinite(options.tolerancePx) ? options.tolerancePx : 1;
  const controlAttribute = options && options.controlAttribute ? options.controlAttribute : "data-spacing-control";
  const clipControlAttribute = options && options.clipControlAttribute ? options.clipControlAttribute : "data-spacing-clip-control";
  const controlKind = (element) => {
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      const value = node.getAttribute(controlAttribute);
      if (value) return value;
    }
    return null;
  };
  const describe = (element) => {
    const cls = typeof element.className === "string" ? element.className.trim() : "";
    return element.tagName.toLowerCase() +
      (element.id ? `#${element.id}` : "") +
      (cls ? `.${cls.split(/\s+/).slice(0, 3).join(".")}` : "");
  };
  const clipsOverflow = (style) => ["hidden", "clip"].includes(style.overflowX) ||
    ["hidden", "clip"].includes(style.overflowY);
  // The screen-reader-only technique: a 1px box that clips, or clip-path inset(50%).
  // Checked on the element AND its ancestors, because the text owner is usually a
  // child of the hidden wrapper.
  const screenReaderOnly = (element) => {
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/inset\(50%\)/.test(style.clipPath || "")) return true;
      const box = node.getBoundingClientRect();
      if (box.width <= 1 && box.height <= 1 && clipsOverflow(style)) return true;
      if (style.clip && style.clip !== "auto" && /rect\(0/.test(style.clip.replace(/\s/g, ""))) return true;
    }
    return false;
  };
  const hiddenFromAssistive = (element) => {
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      if (node.getAttribute("aria-hidden") === "true") return true;
    }
    return false;
  };
  const textRuns = (element) => {
    const runs = [];
    for (const node of element.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) {
        if (box.width > 0 && box.height > 0) runs.push(box);
      }
      range.detach();
    }
    return runs;
  };
  // Geometry is read once per node: the article has ~1600 text owners sharing a
  // few hundred ancestors, and recomputing styles per run dominated the runtime.
  const cache = new Map();
  const geometry = (node) => {
    let entry = cache.get(node);
    if (entry) return entry;
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    // An inline box has no client geometry; its border box is the clip rect.
    const hasClientBox = node.clientWidth > 0 || node.clientHeight > 0;
    const left = rect.left + (hasClientBox ? node.clientLeft : 0);
    const top = rect.top + (hasClientBox ? node.clientTop : 0);
    entry = {
      style, left, top,
      right: hasClientBox ? left + node.clientWidth : rect.right,
      bottom: hasClientBox ? top + node.clientHeight : rect.bottom,
    };
    cache.set(node, entry);
    return entry;
  };
  const scrollable = (value) => value === "auto" || value === "scroll";
  const hides = (value) => value === "hidden" || value === "clip";
  /**
   * Walk every ancestor, not just the nearest one that clips. The first version
   * of this probe stopped at the innermost clipper and therefore missed the
   * living-frame defect entirely: the caption sits inside the frame's own
   * `overflow: hidden` box, and it is the OUTER `.appShell` clip that cuts it.
   *
   * A user-scrollable axis is reachable, so it constrains the region without
   * ever recording a loss — that is what keeps the article's table viewport and
   * the six-lenses snap rail from being reported as lost text.
   */
  const lossFor = (element, box) => {
    const region = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    let dx = 0;
    let dy = 0;
    let clipper = null;
    // A fixed-position box escapes ancestor overflow unless an ancestor
    // establishes its containing block. Without this, every fixed toast or
    // toggle would be blamed on .appShell for simply sitting near an edge.
    const establishesBlock = (style) => style.transform !== "none" || style.filter !== "none" ||
      style.perspective !== "none" || style.backdropFilter !== "none" ||
      /layout|paint|strict|content/.test(style.contain || "") || /transform|filter|perspective|contain/.test(style.willChange || "");
    let escapes = false;
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      const bounds = geometry(node);
      if (escapes && !establishesBlock(bounds.style)) continue;
      escapes = bounds.style.position === "fixed";
      for (const [axis, lo, hi, overflow] of [["x", "left", "right", bounds.style.overflowX], ["y", "top", "bottom", bounds.style.overflowY]]) {
        if (!hides(overflow) && !scrollable(overflow)) continue;
        const over = Math.max(region[hi] - bounds[hi], bounds[lo] - region[lo]);
        if (hides(overflow) && over > 0) {
          const worst = axis === "x" ? dx : dy;
          if (over > worst) {
            if (axis === "x") dx = over; else dy = over;
            clipper = node;
          }
        }
        region[lo] = Math.max(region[lo], bounds[lo]);
        region[hi] = Math.min(region[hi], bounds[hi]);
      }
    }
    return { dx, dy, clipper };
  };
  const rows = [];
  let measured = 0;
  for (const element of document.querySelectorAll("body *")) {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const runs = textRuns(element);
    if (runs.length === 0) continue;
    measured += 1;
    let worst = { dx: 0, dy: 0, clipper: null };
    for (const box of runs) {
      const loss = lossFor(element, box);
      if (Math.max(loss.dx, loss.dy) > Math.max(worst.dx, worst.dy)) worst = loss;
    }
    if (Math.max(worst.dx, worst.dy) <= tolerance || !worst.clipper) continue;
    const kind = screenReaderOnly(element) ? "screenReaderOnly"
      : hiddenFromAssistive(element) ? "decoration" : "content";
    rows.push({
      target: describe(element), clipper: describe(worst.clipper), kind,
      control: controlKind(element),
      clipperControl: worst.clipper.hasAttribute(clipControlAttribute),
      dx: Math.round(Math.max(0, worst.dx) * 100) / 100,
      dy: Math.round(Math.max(0, worst.dy) * 100) / 100,
      text: element.textContent.trim().slice(0, 80),
    });
  }
  return {
    measured, rows,
    documentOverflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
    innerWidth,
  };
}

/**
 * Node-side verdict. Only unreachable text is a defect, and an unmeasured page is
 * an error rather than an empty pass — the R52 lesson (PE01) applied to layout.
 */
export function spacingViolations(census, tolerancePx = TEXT_SPACING.tolerancePx) {
  if (!census || typeof census !== "object") throw new TypeError("A spacing census is required");
  if (!Number.isFinite(census.measured) || census.measured <= 0) {
    throw new Error("The spacing census measured no text run: an unmeasured page is not a pass");
  }
  if (!Array.isArray(census.rows)) throw new TypeError("The spacing census rows must be an array");
  return census.rows.filter((row) => row.kind === "content" &&
    (row.dx > tolerancePx || row.dy > tolerancePx));
}

/**
 * The instrument must prove it can see. Three controls are planted on every
 * measured page: clipped text (must be reported), screen-reader-only text and
 * aria-hidden decoration (must not be). A run that misses the positive control
 * or reports a negative one is broken evidence, never a green page.
 */
export function verifySpacingControls(rows) {
  if (!Array.isArray(rows)) throw new TypeError("The spacing control census must be an array");
  const clipped = rows.find((row) => row.control === "clipped");
  if (!clipped || clipped.kind !== "content" || clipped.clipperControl !== true) {
    throw new Error("The spacing audit failed to detect planted clipped text: the instrument is blind");
  }
  // Both negative controls must be exercised, not merely absent: a control the
  // census never saw proves nothing about how it would be classified.
  for (const [control, kind] of [["sr", "screenReaderOnly"], ["decoration", "decoration"]]) {
    const row = rows.find((entry) => entry.control === control);
    if (!row) throw new Error(`The spacing census never measured the planted ${control} control`);
    if (row.kind !== kind) {
      throw new Error(`The planted ${control} control must be classified ${kind}, measured ${row.kind}`);
    }
  }
  return true;
}

/**
 * Page-side planter. The clip wrapper is fixed to the viewport's right edge so the
 * planted text is cut on every width, and the text is long enough that the 1.4.12
 * override cannot make it fit. Removed again by removeSpacingControls.
 */
export function plantSpacingControls() {
  const host = document.createElement("div");
  host.setAttribute("data-spacing-controls", "true");
  // In flow inside the product's own clip wrapper, and positioned, so every
  // control shares the containing-block chain that makes .appShell clip it.
  // A fixed-position control would escape that clip and prove nothing.
  // The host is a zero-height block at the END of the wrapper, so the controls
  // are anchored `bottom: 0` and grow upwards: anchored `top: 0` they would hang
  // below the wrapper's own box and be clipped vertically instead of horizontally.
  host.style.cssText = "position:relative;width:100%;height:0;overflow:visible;";
  const clip = document.createElement("div");
  clip.setAttribute("data-spacing-clip-control", "true");
  clip.style.cssText = "position:absolute;left:calc(100% - 40px);bottom:0;width:40px;height:40px;overflow:hidden;";
  const clipped = document.createElement("span");
  clipped.setAttribute("data-spacing-control", "clipped");
  clipped.style.cssText = "white-space:nowrap;font-size:16px;";
  clipped.textContent = "Planted clipped text that a reader cannot reach";
  clip.appendChild(clipped);
  const sr = document.createElement("span");
  sr.setAttribute("data-spacing-control", "sr");
  sr.style.cssText = "position:absolute;left:0;bottom:0;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:clip;clip-path:inset(50%);white-space:nowrap;font-size:16px;";
  sr.textContent = "Planted screen-reader-only text";
  const decoration = document.createElement("span");
  decoration.setAttribute("data-spacing-control", "decoration");
  decoration.setAttribute("aria-hidden", "true");
  decoration.style.cssText = "position:absolute;left:calc(100% - 10px);bottom:0;white-space:nowrap;font-size:16px;";
  decoration.textContent = "Planted decorative overflow";
  host.append(clip, sr, decoration);
  (document.querySelector(".appShell") ?? document.body).appendChild(host);
  return true;
}

/**
 * Page-side stylesheet integrity. Measured necessity, not paranoia: a production
 * server holding a stale manifest answered a CSS chunk with HTTP 500 and
 * `text/plain`, Chromium logged "Refused to apply style", and the lab module's
 * layout simply was not there. A layout audit that cannot see its own stylesheets
 * reports the absence of a defect as its absence in the product.
 */
export function stylesheetIntegrity() {
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.href);
  const sheets = [...document.styleSheets];
  const broken = [];
  let rules = 0;
  for (const href of links) {
    const sheet = sheets.find((entry) => entry.href === href);
    if (!sheet) { broken.push({ href, reason: "no CSSStyleSheet for the link" }); continue; }
    try {
      if (sheet.cssRules.length === 0) { broken.push({ href, reason: "stylesheet parsed to zero rules" }); continue; }
      rules += sheet.cssRules.length;
    } catch (error) {
      broken.push({ href, reason: `cssRules unreadable: ${String((error && error.name) || error)}` });
    }
  }
  return { links: links.length, rules, broken };
}

/** Page-side teardown; the product DOM is left exactly as it was found. */
export function removeSpacingControls() {
  for (const node of document.querySelectorAll("[data-spacing-controls]")) node.remove();
  return true;
}
