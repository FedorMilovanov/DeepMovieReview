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

/**
 * R69 / W30. Elements whose content is not markup. Inside them a `<script`
 * token is text, not an element, so the scanner must step over the whole
 * element instead of pairing that token with a later real closing tag.
 * `noscript` is deliberately absent: its content model depends on whether
 * scripting is enabled, and the audits run both paths.
 */
const RAW_TEXT = new Set(["style", "xmp", "iframe", "noembed", "noframes", "plaintext"]);
const RCDATA = new Set(["title", "textarea"]);

function tagNameAt(lower, start) {
  let index = start;
  while (index < lower.length) {
    const code = lower.charCodeAt(index);
    const isName = (code >= 97 && code <= 122) || (code >= 48 && code <= 57);
    if (!isName) break;
    index += 1;
  }
  return lower.slice(start, index);
}

function scanScriptElements(html) {
  if (typeof html !== "string") throw new TypeError("HTML must be a string");
  const lower = html.toLowerCase();
  const elements = [];
  let cursor = 0;
  for (;;) {
    const open = lower.indexOf("<", cursor);
    if (open === -1) return elements;

    // A comment is not markup. Before this guard a `<script` inside a comment
    // was paired with the next real closing tag and everything between them —
    // including text the reader sees — was removed (MAX 7365564576).
    if (lower.startsWith("<!--", open)) {
      const close = html.indexOf("-->", open + 4);
      cursor = close === -1 ? html.length : close + 3;
      continue;
    }

    if (lower.startsWith("<script", open) && hasTagBoundary(lower, open + "<script".length)) {
      const openingEnd = findTagEnd(html, open);
      if (openingEnd === -1) {
        elements.push({ start: open, end: html.length, bodyStart: html.length, bodyEnd: html.length });
        return elements;
      }
      const closing = findTag(lower, "</script", openingEnd + 1);
      if (closing === -1) {
        elements.push({ start: open, end: html.length, bodyStart: openingEnd + 1, bodyEnd: html.length });
        return elements;
      }
      const closingEnd = findTagEnd(html, closing);
      if (closingEnd === -1) {
        elements.push({ start: open, end: html.length, bodyStart: openingEnd + 1, bodyEnd: html.length });
        return elements;
      }
      elements.push({ start: open, end: closingEnd + 1, bodyStart: openingEnd + 1, bodyEnd: closing });
      cursor = closingEnd + 1;
      continue;
    }

    const next = lower[open + 1];
    // Doctype and processing instructions are skipped to their first '>'.
    if (next === "!" || next === "?") {
      const end = html.indexOf(">", open);
      cursor = end === -1 ? html.length : end + 1;
      continue;
    }
    if (next === "/") {
      const end = findTagEnd(html, open);
      cursor = end === -1 ? html.length : end + 1;
      continue;
    }
    if (next !== undefined && next >= "a" && next <= "z") {
      const name = tagNameAt(lower, open + 1);
      // findTagEnd tracks quotes, so a `<script` inside a quoted attribute
      // value is stepped over with the whole tag and never becomes an element.
      const end = findTagEnd(html, open);
      if (end === -1) { cursor = html.length; continue; }
      if (RAW_TEXT.has(name) || RCDATA.has(name)) {
        const close = findTag(lower, `</${name}`, end + 1);
        if (close === -1) { cursor = html.length; continue; }
        const closeEnd = findTagEnd(html, close);
        cursor = closeEnd === -1 ? html.length : closeEnd + 1;
        continue;
      }
      cursor = end + 1;
      continue;
    }
    // A '<' that opens nothing is ordinary text.
    cursor = open + 1;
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
