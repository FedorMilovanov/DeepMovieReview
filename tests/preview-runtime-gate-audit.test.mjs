import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { auditPreviewGate } from "../scripts/preview-runtime-gate-audit.mjs";

/**
 * The audit must distinguish a leaky artifact from a clean one, in both
 * directions: a red verdict on real leak content and a green verdict on the
 * clean page, plus a visibility positive control so "no findings" can never
 * mean "the audit cannot see". These synthetic pages stand in for the exact
 * measured surfaces: a statically frozen homepage card (visible DOM + RSC
 * payload) and a runtime-gated film index.
 */

const CLEAN_INDEX = "<html><body><h1>Фильмы</h1><p>Шоу Трумана</p></body></html>";
const LEAKY_HOME =
  '<html><body><a class="coverReelLink filmRow" data-upcoming="true" aria-label="Форсаж (2001) — в разработке">' +
  '<strong>Форсаж</strong></a><script>self.__next_f.push("slug:\\"the-fast-and-the-furious\\"")</script></body></html>';
const CLEAN_HOME = "<html><body><h1>Глубокие воды</h1></body></html>";
const PREVIEW_DRAFT = "<html><body><h1>Форсаж</h1><p>Источники и издание — Форсаж</p></body></html>";

function serve(pages) {
  const server = createServer((request, response) => {
    const body = pages[request.url] ?? "";
    const status = body === "" ? 404 : 200;
    response.writeHead(status, { "content-type": "text/html; charset=utf-8" });
    response.end(body === "" ? "<html><body>Not Found</body></html>" : body);
  });
  server.listen(0, "127.0.0.1");
  return server;
}

async function withServer(pages, run) {
  const server = serve(pages);
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    return await run(baseUrl);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("a frozen draft card on the homepage fails the opt-out audit by name", async () => {
  const result = await withServer({ "/": LEAKY_HOME, "/films": CLEAN_INDEX }, async (baseUrl) =>
    auditPreviewGate(baseUrl, "off"),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.startsWith("/:") && finding.includes('"Форсаж"')), JSON.stringify(result.findings));
  assert.ok(result.findings.some((finding) => finding.includes("the-fast-and-the-furious")), JSON.stringify(result.findings));
});

test("a clean artifact passes the opt-out audit", async () => {
  const result = await withServer({ "/": CLEAN_HOME, "/films": CLEAN_INDEX }, async (baseUrl) =>
    auditPreviewGate(baseUrl, "off"),
  );
  assert.deepEqual(result, { ok: true, findings: [] });
});

test("an empty index cannot masquerade as a clean one", async () => {
  const result = await withServer({ "/": CLEAN_HOME, "/films": "<html></html>" }, async (baseUrl) =>
    auditPreviewGate(baseUrl, "off"),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.includes("published anchor")), JSON.stringify(result.findings));
});

test("the visibility positive control passes only when draft content is really visible", async () => {
  const visible = await withServer(
    { "/films": CLEAN_INDEX + "<p>Форсаж</p>", "/films/the-fast-and-the-furious": PREVIEW_DRAFT },
    async (baseUrl) => auditPreviewGate(baseUrl, "on"),
  );
  assert.deepEqual(visible, { ok: true, findings: [] });

  const blind = await withServer({ "/films": CLEAN_INDEX, "/films/the-fast-and-the-furious": "" }, async (baseUrl) =>
    auditPreviewGate(baseUrl, "on"),
  );
  assert.equal(blind.ok, false, "an audit that sees nothing must fail the expect=on control");
  assert.ok(blind.findings.some((finding) => finding.includes("blind")), JSON.stringify(blind.findings));
});
