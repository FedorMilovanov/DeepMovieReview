import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { serializeJsonForHtml } from "../src/lib/structured-data";

const payloads = [
  '</script><script>window.__jsonLdWitness=1</script>',
  '</ScRiPt ><img src=x onerror="window.__jsonLdWitness=1">',
  '<!--<script></script><script>window.__jsonLdWitness=1</script>',
  '</script\n><svg onload="window.__jsonLdWitness=1">',
];

for (const payload of payloads) {
  test(`JSON-LD keeps HTML delimiters inside data: ${JSON.stringify(payload)}`, () => {
    const data = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ name: payload, item: "/films/example" }] };
    const json = serializeJsonForHtml(data);
    assert.equal(json.includes("<"), false);
    assert.equal(json.includes(">"), false);
    assert.deepEqual(JSON.parse(json), data);
    const html = renderToStaticMarkup(createElement("script", { type: "application/ld+json", dangerouslySetInnerHTML: { __html: json } }));
    assert.equal((html.match(/<script\b/gi) ?? []).length, 1);
    assert.equal((html.match(/<\/script\s*>/gi) ?? []).length, 1);
    assert.equal(html, `<script type="application/ld+json">${json}</script>`);
  });
}

test("JSON-LD preserves Cyrillic, quotes, escapes, separators, ampersands and non-BMP text", () => {
  const data = { title: 'Глубокие воды & "Кино" 🎬', nested: ["a\\b", "\u2028\u2029", "<>&", "\\u003c/script>", null, 42, false] };
  const json = serializeJsonForHtml(data);
  assert.deepEqual(JSON.parse(json), data);
  assert.doesNotMatch(json, /[<>&\u2028\u2029]/);
});

test("JSON-LD preserves existing JSON semantics without HTML entity encoding", () => {
  const value = { omitted: undefined, values: [undefined, NaN, Infinity], toJSON: () => ({ title: "<Film> & friends", value: 2 }) };
  const json = serializeJsonForHtml(value);
  assert.deepEqual(JSON.parse(json), JSON.parse(JSON.stringify(value)));
  assert.equal(json.includes("&lt;"), false);
  for (const primitive of [null, false, 0, "text"]) assert.deepEqual(JSON.parse(serializeJsonForHtml(primitive)), primitive);
});

test("unserializable structured data fails rather than emitting undefined or partial markup", () => {
  for (const value of [undefined, () => undefined, Symbol("data")]) assert.throws(() => serializeJsonForHtml(value), /JSON representation/);
  assert.throws(() => serializeJsonForHtml(BigInt(1)), TypeError);
  const cycle: { self?: unknown } = {}; cycle.self = cycle;
  assert.throws(() => serializeJsonForHtml(cycle), TypeError);
});

test("article rendering uses the HTML-context serializer at its actual JSON-LD sink", () => {
  // Candidate #160 moves canonical reading to a component; its legacy route
  // redirects. Check the actual rendering owner without undoing that design.
  const component = "src/components/film-article/film-article-reading.tsx";
  const route = readFileSync(existsSync(component) ? component : "src/app/films/[slug]/article/page.tsx", "utf8");
  assert.match(route, /import\s*\{\s*serializeJsonForHtml\s*\}\s*from\s*"@\/lib\/structured-data"/);
  assert.match(route, /__html:\s*serializeJsonForHtml\(breadcrumbSchema\)/);
  assert.doesNotMatch(route, /__html:\s*JSON\.stringify/);
});
