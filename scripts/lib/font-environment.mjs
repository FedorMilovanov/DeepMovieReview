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

export function fontEnvironmentHint(env) {
  return `font environment ${env.verdict} (serif=${env.serif}, monospace=${env.monospace}, absent=${env.absent}). `
    + "Cold font-swap numbers from a degenerate environment are understated and must not be reported as product stability. "
    + "Check FONTCONFIG_PATH: a fonts.conf that omits /usr/share/fonts hides every installed family. "
    + "Set ALLOW_DEGENERATE_FONTS=1 only for a deliberate experiment, and label its numbers accordingly.";
}
