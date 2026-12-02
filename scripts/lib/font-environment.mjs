/**
 * The measuring environment is part of the apparatus.
 *
 * A fontconfig setup that exposes no named families makes the browser render
 * every family — including `serif`, `monospace` and a family that does not
 * exist — with one built-in font. Cold font-swap measurements then compare the
 * web font against a degenerate fallback that happens to be close in width, so
 * layout shift reads far lower than a reader would see.
 *
 * Measured on this repo: with FONTCONFIG_PATH pointing at a stub fonts.conf
 * that omitted /usr/share/fonts, the rehearsal's worst cold CLS read 0.3425;
 * with the system fontconfig the same build read 0.9125. Every green taken in
 * the first environment was understated.
 *
 * The check is three widths, so it costs one page and no navigation.
 */
export async function probeFontEnvironment(browser, epsilon = 0.5) {
  const page = await browser.newPage();
  try {
    await page.setContent("<!doctype html><html><body>x</body></html>");
    const widths = await page.evaluate(() => {
      const measure = family => {
        const span = document.createElement("span");
        span.textContent = "Handgloves ABCabc 1234567890 Проверка";
        span.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;font-family:${family}`;
        document.body.appendChild(span);
        const width = span.getBoundingClientRect().width;
        span.remove();
        return +width.toFixed(2);
      };
      return {
        serif: measure("serif"),
        monospace: measure("monospace"),
        absent: measure('"NoSuchFamilyXYZ123"'),
        sans: measure("sans-serif"),
      };
    });
    const distinct = new Set([widths.serif, widths.monospace, widths.absent].map(value => Math.round(value / epsilon)));
    // A real environment separates serif from monospace. An absent family may
    // legitimately equal sans-serif, so it is not required to differ from both.
    const degenerate = distinct.size === 1;
    return {
      ...widths,
      degenerate,
      verdict: degenerate
        ? "degenerate: serif, monospace and an absent family render identically; the browser sees one font"
        : "ok: named families resolve separately",
    };
  } finally {
    await page.close();
  }
}

/**
 * Second, different check: are the product's own web fonts actually applied?
 *
 * The system check above runs on a blank page, where no web font is loaded, so
 * it can only ask generic families. Asking a declared family there would read
 * the default width and look degenerate even in a healthy environment — that
 * confusion is exactly what GAUGE §AP.1 hit. The two questions are separate:
 *
 *   system  — does the platform expose named families at all? (blank page)
 *   product — do the families in font-family render differently from an
 *             unregistered name, on a page that loads them? (product page)
 *
 * `document.fonts.check()` is deliberately not used: it returned true for every
 * name including a fictitious one while `document.fonts.size` was 0.
 */
export async function probeProductFonts(browser, url, families, epsilon = 0.5) {
  const context = await browser.newContext();
  const responses = [];
  try {
    context.on("response", response => {
      if (/\.woff2(\?|$)/.test(response.url())) {
        responses.push({ url: response.url().replace(/^https?:\/\/[^/]+/, ""), status: response.status() });
      }
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const measured = await page.evaluate(names => {
      const measure = family => {
        const span = document.createElement("span");
        span.textContent = "Handgloves ABCabc 1234567890 Проверка";
        span.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;font-family:${family}`;
        document.body.appendChild(span);
        const width = span.getBoundingClientRect().width;
        span.remove();
        return +width.toFixed(2);
      };
      const absent = measure('"NoSuchFamilyXYZ123"');
      return {
        absent,
        generic: { serif: measure("serif"), sans: measure("sans-serif"), monospace: measure("monospace") },
        declared: names.map(name => ({ name, width: measure(`"${name}"`) })),
        faces: [...document.fonts].map(face => ({ family: face.family, status: face.status })),
      };
    }, families);
    const same = (a, b) => Math.abs(a - b) <= epsilon;
    const unapplied = measured.declared.filter(entry => same(entry.width, measured.absent));
    return {
      url,
      ...measured,
      woff2: responses,
      woff2Ok: responses.length > 0 && responses.every(entry => entry.status === 200),
      unapplied: unapplied.map(entry => entry.name),
      ok: unapplied.length === 0 && responses.length > 0 && responses.every(entry => entry.status === 200),
    };
  } finally {
    await context.close();
  }
}

export function productFontsHint(probe) {
  return `product web fonts not applied: ${probe.unapplied.join(", ") || "none"} render at the same width as an unregistered family `
    + `(${probe.absent}); woff2 responses ${probe.woff2.length}, all 200: ${probe.woff2Ok}. `
    + "A cold font-swap measurement taken here compares the fallback against itself and proves nothing.";
}

export function fontEnvironmentHint(env) {
  return `font environment ${env.verdict} (serif=${env.serif}, monospace=${env.monospace}, absent=${env.absent}). `
    + "Cold font-swap numbers from a degenerate environment are understated and must not be reported as product stability. "
    + "Check FONTCONFIG_PATH: a fonts.conf that omits /usr/share/fonts hides every installed family. "
    + "Set ALLOW_DEGENERATE_FONTS=1 only for a deliberate experiment, and label its numbers accordingly.";
}
