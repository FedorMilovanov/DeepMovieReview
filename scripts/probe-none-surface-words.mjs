#!/usr/bin/env node
/**
 * Where do the flagged words sit in a *rendered* NONE page?
 *
 * `tests/regression.test.ts` guards a list of tokens (`декораци`, `нарисованн`,
 * `увидит только в`, `Край неба`, `EXIT`) by projecting the **article** at NONE
 * with `projectArticleSections`. The film page renders more than that projection:
 * the analytical dossier sits in modules and in a closed appendix, and a word can
 * therefore reach the page without any test seeing it.
 *
 * This script answers the only question that decides whether such a word is a
 * leak: *where in the rendered document does it sit, and does the reader have to
 * act to see it?* It parses the served HTML with a real HTML parser — a raw
 * `grep` cannot tell a `<details>` body from its summary, and the Next.js client
 * payload repeats every string inside a `<script>` — and reports, per word, the
 * enclosing section and whether any closed `<details>` is above it.
 *
 * Usage:
 *   node scripts/probe-none-surface-words.mjs <file-or-url> [more words…]
 *
 * With a URL it fetches with `Accept-Encoding: identity`, so byte counts mean
 * what they say. Defaults to the project guard's token list.
 *
 * Exit code 0 whatever it finds: this is an instrument for a judgement the
 * editorial side makes, not a gate.
 */
import { readFileSync } from "node:fs";

const DEFAULT_WORDS = ["декораци", "нарисованн", "увидит только в", "Край неба", "EXIT"];
const SKIP_SUBTREES = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);

const [target, ...extraWords] = process.argv.slice(2);
if (!target) {
  console.error("usage: node scripts/probe-none-surface-words.mjs <file-or-url> [words…]");
  process.exit(2);
}
const words = extraWords.length ? extraWords : DEFAULT_WORDS;

/**
 * Minimal tree builder for the subset of HTML that matters here.
 *
 * A tokenizer is enough — the page is server-rendered and well formed — and it
 * keeps this script dependency-free, which is the point: it has to be runnable
 * on any checkout without installing a parser first.
 */
function parse(html) {
  const root = { tag: "#root", attrs: {}, children: [] };
  const stack = [root];
  const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
  let index = 0;
  const text = (value) => stack[stack.length - 1].children.push({ text: value });
  while (index < html.length) {
    const open = html.indexOf("<", index);
    if (open === -1) { text(html.slice(index)); break; }
    if (open > index) text(html.slice(index, open));
    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      index = end === -1 ? html.length : end + 3;
      continue;
    }
    const close = html.indexOf(">", open);
    if (close === -1) { text(html.slice(open)); break; }
    const raw = html.slice(open + 1, close);
    index = close + 1;
    if (raw.startsWith("/")) {
      const name = raw.slice(1).trim().toLowerCase();
      for (let depth = stack.length - 1; depth > 0; depth -= 1) {
        if (stack[depth].tag === name) { stack.length = depth; break; }
      }
      continue;
    }
    const nameMatch = /^([a-zA-Z0-9-]+)/.exec(raw);
    if (!nameMatch) continue;
    const name = nameMatch[1].toLowerCase();
    const attrs = {};
    for (const attr of raw.slice(name.length).matchAll(/([a-zA-Z0-9_:.-]+)(?:\s*=\s*"([^"]*)")?/g)) {
      attrs[attr[1].toLowerCase()] = attr[2] ?? "";
    }
    const node = { tag: name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!voidTags.has(name) && !raw.endsWith("/")) stack.push(node);
  }
  return root;
}

function describe(node) {
  const id = node.attrs.id ? `#${node.attrs.id}` : "";
  const cls = node.attrs.class ? `.${node.attrs.class.trim().split(/\s+/).join(".")}` : "";
  return `${node.tag}${id}${cls}`;
}

function decode(value) {
  return value
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function collect(node, stack, found) {
  if (node.text !== undefined) {
    const plain = decode(node.text);
    for (const word of words) {
      if (!plain.includes(word)) continue;
      const closed = stack.filter((entry) => entry.tag === "details" && !("open" in entry.attrs));
      const sections = stack.filter((entry) => entry.tag === "section");
      found.push({
        word,
        container: closed.length ? describe(closed[closed.length - 1]) : "OPEN",
        section: sections.length ? describe(sections[sections.length - 1]) : "—",
        snippet: plain.slice(Math.max(0, plain.indexOf(word) - 40), plain.indexOf(word) + 60).replace(/\s+/g, " ").trim(),
      });
    }
    return;
  }
  if (SKIP_SUBTREES.has(node.tag.toUpperCase())) return;
  const next = node.tag === "#root" ? stack : [...stack, node];
  for (const child of node.children) collect(child, next, found);
}

const html = /^https?:/.test(target)
  ? await (await fetch(target, { headers: { "accept-encoding": "identity" } })).text()
  : readFileSync(target, "utf8");

const found = [];
collect(parse(html), [], found);

console.log(`${target}: ${html.length} bytes, ${found.length} flagged hits in rendered markup (script/style excluded)`);
for (const word of words) {
  const hits = found.filter((hit) => hit.word === word);
  if (!hits.length) { console.log(`  ${word.padEnd(18)} 0`); continue; }
  const byContainer = new Map();
  for (const hit of hits) byContainer.set(`${hit.container} ✕ ${hit.section}`, (byContainer.get(`${hit.container} ✕ ${hit.section}`) ?? 0) + 1);
  for (const [where, count] of byContainer) console.log(`  ${word.padEnd(18)} ${String(count).padStart(2)}× ${where}`);
}
const open = found.filter((hit) => hit.container === "OPEN");
console.log(`\n${open.length} of ${found.length} hits are visible with no disclosure opened.`);
for (const hit of open) console.log(`  OPEN: «${hit.snippet}»  [${hit.section}]`);
