/**
 * Small, dependency-free scanners for the audit scripts.
 *
 * The audits have to look at real rendered HTML. A regular expression is not a
 * safe HTML script-element scanner: raw-text payloads contain their own closing
 * tokens, tag names are case-insensitive, and malformed end tags may carry
 * whitespace/attributes. These helpers walk the source and preserve boundaries.
 */
const isAsciiSpace = (character) =>
  character === " " || character === "\t" || character === "\n" || character === "\r" || character === "\f";

function hasTagBoundary(source, index) {
  const character = source[index];
  return character === undefined || character === ">" || character === "/" || isAsciiSpace(character);
}

function findTag(source, token, from) {
  let index = source.indexOf(token, from);
  while (index !== -1) {
    if (hasTagBoundary(source, index + token.length)) return index;
    index = source.indexOf(token, index + token.length);
  }
  return -1;
}

function findTagEnd(html, start) {
  let quote = null;
  for (let index = start; index < html.length; index += 1) {
    const character = html[index];
    if (quote !== null) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") return index;
  }
  return -1;
}

function scanScriptElements(html) {
  if (typeof html !== "string") throw new TypeError("HTML must be a string");
  const lower = html.toLowerCase();
  const elements = [];
  let cursor = 0;
  for (;;) {
    const start = findTag(lower, "<script", cursor);
    if (start === -1) return elements;
    const openingEnd = findTagEnd(html, start);
    if (openingEnd === -1) {
      elements.push({ start, end: html.length, bodyStart: html.length, bodyEnd: html.length });
      return elements;
    }
    const closing = findTag(lower, "</script", openingEnd + 1);
    if (closing === -1) {
      elements.push({ start, end: html.length, bodyStart: openingEnd + 1, bodyEnd: html.length });
      return elements;
    }
    const closingEnd = findTagEnd(html, closing);
    if (closingEnd === -1) {
      elements.push({ start, end: html.length, bodyStart: openingEnd + 1, bodyEnd: html.length });
      return elements;
    }
    elements.push({ start, end: closingEnd + 1, bodyStart: openingEnd + 1, bodyEnd: closing });
    cursor = closingEnd + 1;
  }
}

/** Removes every <script>…</script> element, tags included. */
export function stripScripts(html) {
  const elements = scanScriptElements(html);
  let output = "";
  let cursor = 0;
  for (const element of elements) {
    output += html.slice(cursor, element.start);
    cursor = element.end;
  }
  return output + html.slice(cursor);
}

/** Returns complete script elements, including their opening and closing tags. */
export function extractScripts(html) {
  return scanScriptElements(html).map(({ start, end }) => html.slice(start, end));
}

/** Removes markup, leaving the text a reader would see. */
export function stripTags(fragment) {
  let output = "";
  let cursor = 0;
  for (;;) {
    const open = fragment.indexOf("<", cursor);
    if (open === -1) return output + fragment.slice(cursor);
    output += fragment.slice(cursor, open);
    const close = fragment.indexOf(">", open);
    if (close === -1) return output + fragment.slice(open);
    cursor = close + 1;
  }
}

/** Collapses runs of whitespace, the way a browser would when rendering. */
export function normaliseSpace(text) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Every <script type="application/ld+json">…</script> payload on the page.
 * Returned raw: the caller decides whether a payload is valid JSON, and one
 * broken block should not hide the others.
 */
export function extractJsonLd(html) {
  const blocks = [];
  for (const element of scanScriptElements(html)) {
    const openingTag = html.slice(element.start, element.bodyStart);
    if (/application\/ld\+json/i.test(openingTag)) {
      blocks.push(html.slice(element.bodyStart, element.bodyEnd));
    }
  }
  return blocks;
}
