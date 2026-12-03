/**
 * R63 / W21 — замена регулярки на строковый обход не должна менять измеренные
 * числа. Сверка на живых документах продукта и на граничных случаях.
 * Продукт не меняется; старое выражение существует только внутри этого зонда.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractScripts, stripScripts } from "../../../../../scripts/lib/html-scan.mjs";
import { retiredScriptScan } from "../../../../../scripts/lib/retired-script-scan.mjs";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3919").replace(/\/$/, "");
const out = process.env.R63_OUT_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r63-scan-"));
// R68 / W28: the retired expression itself was a CodeQL js/bad-tag-filter finding.
// The reference walker reproduces it exactly (40021 differential cases, 0 mismatches).
const retired = retiredScriptScan;
const flightOf = (list) => list.filter((s) => s.includes("self.__next_f.push")).join("");

const routes = ["/", "/films", "/films/the-truman-show", "/films/the-truman-show/article?spoilers=full", "/films/the-truman-show/making", "/methodology"];
const rows = [];
for (const route of routes) {
  const response = await fetch(`${base}${route}`);
  const html = await response.text();
  const before = retired(html);
  const after = extractScripts(html);
  const row = {
    route, status: response.status, bytes: html.length,
    scriptsBefore: before.length, scriptsAfter: after.length,
    flightUtf16Before: flightOf(before).length, flightUtf16After: flightOf(after).length,
    markupUtf16: stripScripts(html).length,
    identical: before.length === after.length && before.every((s, i) => s === after[i]),
  };
  rows.push(row);
  console.log(`${route}: ${row.status} scripts ${row.scriptsBefore}->${row.scriptsAfter} flight ${row.flightUtf16Before}->${row.flightUtf16After} identical=${row.identical}`);
}

const cases = [
  { name: "plain lower case", html: '<p>a</p><script>self.__next_f.push(1,"x")</script><p>b</p>' },
  { name: "upper case tags (D81)", html: '<SCRIPT>self.__next_f.push(1,"x")</SCRIPT>' },
  { name: "attributes on the open tag", html: '<script async="" type="text/javascript">self.__next_f.push(1,"x")</script>' },
  { name: "closing tag with a space", html: '<script>self.__next_f.push(1,"x")</script >' },
  { name: "closing token inside the payload", html: '<script>self.__next_f.push(1,"a</script>b")</script>' },
  { name: "two flight blocks", html: '<script>self.__next_f.push(1,"a")</script><script>self.__next_f.push(1,"b")</script>' },
  { name: "unterminated script", html: '<p>a</p><script>self.__next_f.push(1,"x")' },
  { name: "no scripts", html: "<p>plain</p>" },
  { name: "closing tag with an attribute (intentional divergence)", html: '<script>self.__next_f.push(1,"x")</script foo>' },
];
const edge = cases.map(({ name, html }) => {
  const before = retired(html), after = extractScripts(html);
  return { name, before: before.length, after: after.length, flightBefore: flightOf(before).length, flightAfter: flightOf(after).length, same: flightOf(before).length === flightOf(after).length };
});
for (const e of edge) console.log(`edge ${e.name}: count ${e.before}->${e.after} flight ${e.flightBefore}->${e.flightAfter} same=${e.same}`);

const report = {
  baseUrl: base, outDir: out,
  liveRoutes: rows,
  liveAllIdentical: rows.every((r) => r.identical && r.flightUtf16Before === r.flightUtf16After),
  edgeCases: edge,
  intentionalDivergence: "closing tag with an attribute: the walker accepts it (as stripScripts does), the retired regex did not",
};
writeFileSync(join(out, "script-scan-equivalence.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`live routes identical: ${report.liveAllIdentical}`);
