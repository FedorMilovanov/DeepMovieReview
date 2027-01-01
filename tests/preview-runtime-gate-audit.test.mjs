import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import {
  auditPreviewGate,
  classifyInventory,
  classifyRow,
  NOT_FOUND_MARKER,
  PUBLISHED_ANCHOR,
} from "../scripts/preview-runtime-gate-audit.mjs";

/**
 * The audit must distinguish a leaky artifact from a clean one — and a status
 * can never turn into a PASS: 5xx and redirects fail, absent routes require the
 * semantic not-found (404 or the streamed 200 + canonical boundary), and the
 * expect=on control fails when the audit would be blind. These synthetic pages
 * stand in for the measured surfaces: a statically frozen homepage card
 * (visible DOM + RSC payload) and runtime-gated film routes.
 */

const LEAKY_HOME =
  '<html><body><a class="coverReelLink filmRow" data-upcoming="true" aria-label="Форсаж (2001) — в разработке">' +
  `<strong>Форсаж</strong></a><script>self.__next_f.push("slug:\\"the-fast-and-the-furious\\"")</script></body></html>`;
const CLEAN_HOME = "<html><body><h1>Глубокие воды</h1><p>Шоу Трумана</p></body></html>";
const CLEAN_INDEX = `<html><body><h1>Фильмы</h1><p>${PUBLISHED_ANCHOR}</p></body></html>`;
const PREVIEW_INDEX = CLEAN_INDEX + "<p>Форсаж</p>";
const NOT_FOUND_BODY = `<html><body><div class="sectionIndex">${NOT_FOUND_MARKER}</div></body></html>`;
const SLUG_ECHO_404 = `<html><body><div>${NOT_FOUND_MARKER}</div><script>self.__next_f.push("pilot-film")</script></body></html>`;

/** Default: semantic not-found (404 + boundary). Overrides per test. */
function serve(overrides) {
  const pages = {
    "/": { status: 200, body: CLEAN_HOME },
    "/films": { status: 200, body: CLEAN_INDEX },
    ...overrides,
  };
  const server = createServer((request, response) => {
    const page = pages[request.url] ?? { status: 404, body: NOT_FOUND_BODY };
    response.writeHead(page.status, { "content-type": "text/html; charset=utf-8" });
    response.end(page.body);
  });
  server.listen(0, "127.0.0.1");
  return server;
}

async function withServer(overrides, expect, run) {
  const server = serve(overrides);
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    return await run(baseUrl, expect);
  } finally {
    server.close();
    await once(server, "close");
  }
}

const audit = (overrides, expect) => withServer(overrides, expect, (baseUrl, mode) => auditPreviewGate(baseUrl, mode));

test("a frozen draft card on the homepage fails the opt-out audit by name", async () => {
  const result = await audit({ "/": { status: 200, body: LEAKY_HOME } }, "off");
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((f) => f.startsWith("/:") && f.includes('"Форсаж"')), JSON.stringify(result.findings));
  assert.ok(result.findings.some((f) => f.includes('"the-fast-and-the-furious"')), JSON.stringify(result.findings));
});

test("a clean artifact passes the opt-out audit", async () => {
  const result = await audit({}, "off");
  assert.deepEqual({ ok: result.ok, findings: result.findings }, { ok: true, findings: [] });
});

test("an empty or wrong index cannot masquerade as a clean one", async () => {
  const result = await audit({ "/films": { status: 200, body: "<html></html>" } }, "off");
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((f) => f.includes("identity anchor")), JSON.stringify(result.findings));
});

test("a server error on a content route is a FAIL, never a silent pass", async () => {
  const result = await audit({ "/": { status: 500, body: "boom" } }, "off");
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((f) => f.includes("got server error 500")), JSON.stringify(result.findings));
});

test("a redirect on a content route is a FAIL, never a silent pass", async () => {
  const result = await audit({ "/films": { status: 302, body: "" } }, "off");
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((f) => f.includes("redirect 302")), JSON.stringify(result.findings));
});

test("a streamed not-found (200 + canonical boundary) counts as absent; the slug echo is not a leak", async () => {
  const result = await audit(
    { "/films/pilot-film": { status: 200, body: SLUG_ECHO_404 } },
    "off",
  );
  assert.deepEqual({ ok: result.ok, findings: result.findings }, { ok: true, findings: [] });
});

test("a bare 200 without the not-found boundary fails an absent route even when marker-free", async () => {
  const result = await audit(
    { "/films/pilot-film": { status: 200, body: "<html><body>quiet wrong page</body></html>" } },
    "off",
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((f) => f.includes("semantic not-found")), JSON.stringify(result.findings));
});

test("the visibility positive control passes only when draft content is really visible", async () => {
  const visible = await audit(
    {
      "/films": { status: 200, body: PREVIEW_INDEX },
      "/films/the-fast-and-the-furious": { status: 200, body: "<html><body>Форсаж</body></html>" },
      "/films/pilot-film": { status: 200, body: "<html><body>Pilot Film</body></html>" },
      "/films/second-fixture": { status: 200, body: "<html><body>Second Fixture</body></html>" },
    },
    "on",
  );
  assert.deepEqual({ ok: visible.ok, findings: visible.findings }, { ok: true, findings: [] });

  const blind = await audit(
    {
      "/films": { status: 200, body: PREVIEW_INDEX },
      "/films/the-fast-and-the-furious": { status: 404, body: NOT_FOUND_BODY },
    },
    "on",
  );
  assert.equal(blind.ok, false, "an audit that sees nothing must fail the expect=on control");
  assert.ok(blind.findings.some((f) => f.includes("blind")), JSON.stringify(blind.findings));
});

test("an absent/absent row is a content assertion, not gate evidence (AXIOM admissibility rule)", () => {
  assert.equal(classifyRow({ off: "absent", on: "absent" }), "content-assertion-only");
  assert.equal(classifyRow({ off: "absent", on: "visible:Форсаж" }), "gate-evidence");
  assert.equal(classifyRow({ off: "content", on: "content" }), "gate-evidence");
  assert.equal(classifyRow({ off: "content", on: "visible:Форсаж" }), "gate-evidence");
  const roles = classifyInventory();
  assert.deepEqual(
    roles.filter((r) => r.role === "content-assertion-only").map((r) => r.route),
    [
      "/films/the-fast-and-the-furious/making",
      "/films/the-fast-and-the-furious/article",
      "/films/pilot-film/making",
      "/films/pilot-film/article",
    ],
  );
  assert.equal(roles.filter((r) => r.role === "gate-evidence").length, 5);
});

test("content on a making route fails even though the row cannot witness the flag", async () => {
  const result = await audit(
    {
      "/films/pilot-film/making": {
        status: 200,
        body: "<html><body><h1>Pilot Film</h1><p>Производство</p></body></html>",
      },
    },
    "off",
  );
  assert.equal(result.ok, false);
  assert.ok(
    result.findings.some((f) => f.startsWith("/films/pilot-film/making:") && f.includes("semantic not-found")),
    JSON.stringify(result.findings),
  );
  assert.ok(result.contentOnly.includes("/films/pilot-film/making"));
  assert.equal(result.gateEvidence.length, 5);
});

test("an inventory with zero gate-evidence rows fails: it cannot witness the flag", async () => {
  const result = await withServer({}, "off", (baseUrl, mode) =>
    auditPreviewGate(baseUrl, mode, [
      { route: "/films/pilot-film/making", kind: { off: "absent", on: "absent" } },
    ]),
  );
  assert.equal(result.ok, false);
  assert.ok(
    result.findings.some((f) => f.includes("no admissible gate-evidence route")),
    JSON.stringify(result.findings),
  );
  const positive = await withServer({}, "off", (baseUrl, mode) =>
    auditPreviewGate(baseUrl, mode, [
      { route: "/films/the-fast-and-the-furious", kind: { off: "absent", on: "visible:Форсаж" } },
    ]),
  );
  assert.equal(positive.ok, true, JSON.stringify(positive.findings));
});

test("the public release teaser never permits a draft route, title elsewhere or leaked copy", async () => {
  const banner = "<h3>«Форсаж» · 2001</h3>";
  const result = await audit({ "/": { status: 200, body: CLEAN_HOME + banner } }, "off");
  assert.deepEqual(result.findings, []);
  for (const extra of ["Форсаж", "the-fast-and-the-furious", "Доминик Торетто"]) {
    const leaked = await audit({ "/": { status: 200, body: CLEAN_HOME + banner + extra } }, "off");
    assert.ok(leaked.findings.some(f => f.includes(extra)));
  }
});
