import { expectedDocument404Log } from "../scripts/lib/browser-audit-exceptions.mjs";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { hasUnprefixedDeclaration } from "../scripts/lib/style-compat.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { readStylesheet } from "../scripts/lib/style-sources.mjs";
import { measureHtmlSize } from "../scripts/lib/html-size.mjs";
import { checkPageCanonical, checkPageIndexability } from "../scripts/lib/page-indexability.mjs";
import { gzipSync } from "node:zlib";

const script = resolve("scripts/style-contract.mjs");

test("shared editorial surfaces and frames remain neutral black, not a second blue theme", () => {
  const root = postcss.parse(readFileSync("src/styles/tokens.css", "utf8")).nodes
    .find(node => node.type === "rule" && node.selector === ":root");
  assert.ok(root, "canonical colour tokens");
  const values = new Map(root.nodes.filter(node => node.type === "decl").map(node => [node.prop, node.value]));
  function resolveColour(name, depth = 0) {
    assert.ok(depth < 5, `cyclic colour token: ${name}`);
    const value = values.get(name);
    assert.ok(value, `missing colour token: ${name}`);
    const alias = /^var\((--[\w-]+)\)$/.exec(value);
    if (alias) return resolveColour(alias[1], depth + 1);
    assert.match(value, /^#[0-9a-f]{6}$/i, name);
    return value.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16));
  }
  for (const name of ["--instrument-base", "--instrument-panel", "--instrument-raised", "--instrument-selected", "--instrument-line", "--instrument-line-strong"]) {
    const channels = resolveColour(name);
    assert.ok(Math.max(...channels) - Math.min(...channels) <= 2, `${name} must be achromatic`);
    if (!name.includes("-line")) assert.ok(Math.max(...channels) <= 40, `${name} must remain a dark surface`);
  }
});


test("HTML budgets distinguish UTF-16 units, UTF-8 bytes and estimated gzip bytes", () => {
  const html = "А😀";
  const size = measureHtmlSize(html);
  assert.equal(size.utf16CodeUnits, 3);
  assert.equal(size.utf8Bytes, 6);
  assert.equal(size.gzipBytes, gzipSync(Buffer.from(html, "utf8")).length);
  assert.throws(() => measureHtmlSize(null), /HTML must be a string/);
});

test("article metadata audit distinguishes preview and published indexable builds", () => {
  const pathname = "/films/the-truman-show/article";
  const canonical = `https://example.test${pathname}`;
  const html = `<link href="${canonical}" rel="canonical">`;
  const noindex = `${html}<meta content="noindex, nofollow" name="robots">`;
  const open = "User-Agent: *\nAllow: /\nDisallow: /labs/\n";
  const closed = "User-Agent: *\nDisallow: /\n";
  const xml = ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  const empty = `<urlset${xml}></urlset>`;
  const listed = `<urlset${xml}><url><loc>${canonical}</loc></url></urlset>`;
  assert.equal(checkPageCanonical(html, pathname), true);
  assert.equal(checkPageIndexability(noindex, closed, empty, pathname), true);
  assert.equal(checkPageIndexability(html, open, listed, pathname), true);
  const home = '<link rel="canonical" href="https://example.test/">';
  assert.equal(checkPageIndexability(`${home}<meta name="robots" content="noindex, nofollow">`, closed, empty, "/"), true);
  assert.equal(checkPageIndexability(home, open, `<urlset${xml}><url><loc>https://example.test/</loc></url></urlset>`, "/"), true);
  assert.notEqual(checkPageIndexability(home, open, `<urlset${xml}><url><loc>https://wrong.test/</loc></url></urlset>`, "/"), true);
  for (const [page, robots, sitemap] of [
    [html, closed, empty], [noindex, open, listed], [html, open, empty],
    [noindex, closed, listed], [noindex, "", empty], [noindex, closed, "broken"],
    [noindex, closed, `<urlset${xml}><url><loc>https://wrong.test${pathname}</loc></url></urlset>`],
    [html, open, `<urlset${xml}><url><loc>https://wrong.test${pathname}</loc></url></urlset>`],
  ]) assert.notEqual(checkPageIndexability(page, robots, sitemap, pathname), true);
  for (const href of ["", "https://example.test/films/the-truman-show", `${canonical}?spoilers=full`, `${canonical}#section`]) {
    assert.notEqual(checkPageCanonical(`<link rel="canonical" href="${href}">`, pathname), true);
  }
});

test("indexability audit checks the actual URL and never borrows another crawler's policy", () => {
  const pathname = "/films/the-truman-show/article";
  const canonical = `https://example.test${pathname}`;
  const html = `<link rel="canonical" href="${canonical}">`;
  const noindex = `${html}<meta name="robots" content="noindex, nofollow">`;
  const xml = ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  const listed = `<urlset${xml}><url><loc>${canonical}</loc></url></urlset>`;
  const empty = `<urlset${xml}></urlset>`;

  for (const robots of [
    "User-Agent: *\nAllow: /\nDisallow: /films/",
    "User-Agent: *\nAllow: /\nDisallow: /films/*/article$",
    "User-Agent: Googlebot\nDisallow: /films/\n\nUser-Agent: *\nAllow: /",
    "User-Agent: ExampleBot\nAllow: /\n\nUser-Agent: *\nDisallow: /films/",
    "Allow: /\nDisallow: /labs/",
    "User-Agent: *\nAllow: /\nDisallow: /fi%6cms/",
    "User-Agent: *\nAllow: /\nSitemap: https://wrong.test/sitemap.xml",
  ]) assert.notEqual(checkPageIndexability(html, robots, listed, pathname), true, robots);

  assert.notEqual(checkPageIndexability(noindex,
    "User-Agent: *\nDisallow: /\nAllow: /films/the-truman-show/article$", empty, pathname), true);
  assert.notEqual(checkPageIndexability(`${html}<link rel="canonical" href="https://wrong.test/">`,
    "User-Agent: *\nAllow: /", listed, pathname), true);
  assert.equal(checkPageIndexability(html,
    "User-Agent: *\nAllow: /\nDisallow: /films/\nAllow: /films/the-truman-show/article", listed, pathname), true);
  assert.equal(checkPageIndexability(html,
    "User-Agent: *\nAllow: /\nDisallow: /films/the-truman-show/article/", listed, pathname), true);
});

test("indexability audit rejects malformed XML, wrong sitemap structure and ambiguous wildcard conflicts", () => {
  const pathname = "/page.htm", canonical = `https://example.test${pathname}`;
  const html = `<link rel="canonical" href="${canonical}">`;
  const robots = "User-Agent: *\nAllow: /";
  const xml = ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  const valid = `<urlset${xml}><url><loc>${canonical}</loc></url></urlset>`;
  assert.equal(checkPageIndexability(html, robots, valid, pathname), true);
  assert.equal(checkPageIndexability(html, robots,
    `<sm:urlset xmlns:sm="http://www.sitemaps.org/schemas/sitemap/0.9"><sm:url><sm:loc>${canonical}</sm:loc><sm:lastmod>2026-10-31</sm:lastmod></sm:url></sm:urlset>`, pathname), true);
  for (const invalid of [
    `<urlset${xml}><url><loc>${canonical}</loc></urlset>`,
    `<urlset${xml}><loc>${canonical}</loc></urlset>`,
    `<urlset><url><loc>${canonical}</loc></url></urlset>`,
    `<urlset${xml}><url><loc>${canonical}</loc><loc>${canonical}</loc></url></urlset>`,
    `<urlset${xml}><url>unexpected<loc>${canonical}</loc></url></urlset>`,
    `<urlset${xml}><url><loc>${canonical}</loc></url><![CDATA[unexpected]]></urlset>`,
    `<urlset${xml}><url><loc>${canonical}</loc></url><url><loc>https://wrong.test/other</loc></url></urlset>`,
    `<!DOCTYPE urlset><urlset${xml}><url><loc>${canonical}</loc></url></urlset>`,
  ]) assert.notEqual(checkPageIndexability(html, robots, invalid, pathname), true, invalid);
  // Google uses the full rule length (including '*'): /*.htm beats /page.
  // Do not silently pass conflicting wildcard rules with crawler-dependent semantics.
  assert.notEqual(checkPageIndexability(html,
    "User-Agent: *\nAllow: /\nAllow: /page\nDisallow: /*.htm", valid, pathname), true);
});

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "dmr-style-contract-"));
  try {
    cpSync("src/styles", join(root, "src/styles"), { recursive: true });
    mkdirSync(join(root, "src/data/films"), { recursive: true });
    mkdirSync(join(root, "src/app"), { recursive: true });
    cpSync("src/app/globals.css", join(root, "src/app/globals.css"));
    mkdirSync(join(root, "src/components/experience"), { recursive: true });
    cpSync("src/components/experience/verdict-core.module.css", join(root, "src/components/experience/verdict-core.module.css"));
    cpSync("src/components/labs", join(root, "src/components/labs"), { recursive: true });
    const write = (path, text) => writeFileSync(join(root, path), text);
    const check = () => spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8" });
    run({ root, write, check });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function rejects(name, mutate, message) {
  test(name, () => fixture((context) => {
    mutate(context);
    const result = context.check();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, message);
  }));
}

test("shared style contract accepts another data-only article", () => fixture(({ write, check }) => {
  write("src/data/films/another-film.ts", 'export const article = { title: "Another film", blocks: [{ kind: "paragraph", text: "Text" }] };');
  const result = check();
  assert.equal(result.status, 0, result.stderr);
}));

rejects("composition entries reject appended rules", ({ write }) => {
  write("src/styles/homepage.css", '@import "./home/hero.css";\n.newArticle { color: red; }');
}, /put rules in the responsible file/);

rejects("style imports reject cycles", ({ write }) => {
  write("src/styles/article/body.css", '@import "../film-article.css";');
}, /CSS import cycle/);

// The study surface once sat outside both guards: its entry was not checked
// for appended rules and its parts were not checked for force-priority. These
// two cases keep it inside the same contract as every other owner (MAX1
// review, 7258669579 §4).
rejects("study entry cannot become a catch-all stylesheet", ({ write }) => {
  write("src/styles/study.css", '@import "./study/base.css";\n.siteHeader { display: none; }');
}, /put rules in the responsible file/);

rejects("study parts obey the same force-priority budget", ({ write }) => {
  write("src/styles/study/base.css", ".studyBench { color: red !important; }");
}, /do not resolve cascade conflicts by force/);

rejects("style imports reject missing owners", ({ write }) => {
  write("src/styles/article/body.css", '@import "./missing.css";');
}, /ENOENT/);

rejects("shared owners cannot grow beyond the line budget", ({ write }) => {
  write("src/styles/article/body.css", "\n".repeat(451));
}, /450 lines/);

rejects("new priority overrides fail closed", ({ write }) => {
  write("src/styles/modules/analysis.css", ".shared { color: red !important; }");
}, /do not resolve cascade conflicts by force/);

rejects("film-specific shared styles fail closed", ({ write }) => {
  write("src/styles/article/body.css", '.the-truman-show { color: red; }');
}, /cannot know film identity/);

rejects("film data cannot ship its own stylesheet", ({ write }) => {
  write("src/data/films/another-film.css", ".newArticle { color: red; }");
}, /article data cannot own styles/);

rejects("film data cannot import styles", ({ write }) => {
  write("src/data/films/another-film.ts", 'import "./article.css";');
}, /use shared renderers/);

rejects("film data cannot choose presentation classes", ({ write }) => {
  write("src/data/films/another-film.ts", 'export const block = { className: "bespokeArticle" };');
}, /content cannot select presentation/);

rejects("film data cannot bypass styles with inline declarations", ({ write }) => {
  write("src/data/films/another-film.ts", 'export const block = { style: { color: "red" } };');
}, /content cannot select presentation/);

test("import reader preserves declarations in cascade order", () => fixture(({ root }) => {
  const surface = readStylesheet(join(root, "src/styles/film-article.css"));
  const expected = ["body", "tables", "entry", "entry-plate", "production", "reading", "reading-apparatus", "duel", "outline", "dive", "dive-fear", "dive-atlas"]
    .map((name) => readFileSync(join(root, `src/styles/article/${name}.css`), "utf8")).join("");
  const rules = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s/g, "");
  // The scene-study surface is composed into the film-article entry; its rules
  // are the study owner's, appended after the article's own cascade. The study
  // side is enumerated part by part, exactly like the article side: reading
  // study.css back would compare the surface with itself and accept any rule
  // smuggled into the entry (MAX1 review, 7258669579 §4).
  const studyExpected = ["base", "bench", "timeline", "responsive"]
    .map((name) => readFileSync(join(root, `src/styles/study/${name}.css`), "utf8")).join("");
  assert.equal(rules(surface), rules(expected) + rules(studyExpected));
}));

rejects("shell entry cannot become a new catch-all stylesheet", ({ write }) => {
  write("src/app/globals.css", '@import "../styles/shell/base.css";\n.customArticle { color: red; }');
}, /put rules in the responsible file/);

test("vendor twins are accepted before or after the standard declaration", () => {
  for (const declarations of [
    "-webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);",
    "backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);",
  ]) assert.equal(hasUnprefixedDeclaration(`.header { ${declarations} }`, "backdrop-filter"), false);
});

test("vendor twins cannot come from a neighbouring selector or a comment", () => {
  for (const css of [
    ".other {-webkit-backdrop-filter: blur(10px)} .header {backdrop-filter: blur(10px)}",
    ".header {/* -webkit-backdrop-filter: blur(10px); */ backdrop-filter: blur(10px)}",
    ".header {-webkit-backdrop-filter: blur(5px); backdrop-filter: blur(10px)}",
  ]) assert.equal(hasUnprefixedDeclaration(css, "backdrop-filter"), true);
});

rejects("migrated components cannot return to legacy tokens", ({ write }) => {
  write("src/styles/modules/analysis.css", ".shared { color: var(--text); }");
}, /use --ink-1 instead of --text/);

rejects("compatibility aliases cannot silently change meaning", ({ root, write }) => {
  const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
  write("src/styles/tokens.css", tokens.replace("--text: var(--ink-1)", "--text: var(--ink-4)"));
}, /--text: must map to --ink-1/);

rejects("compatibility aliases cannot reference missing canonical tokens", ({ root, write }) => {
  const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
  write("src/styles/tokens.css", tokens.replace(/--ink-1:[^;]+;/, ""));
}, /missing canonical token --ink-1/);

rejects("compatibility aliases cannot acquire per-component overrides", ({ root, write }) => {
  const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
  write("src/styles/tokens.css", tokens + "\n.article { --text: red; }");
}, /keep one compatibility definition/);

for (const path of [
  "src/styles/methodology.css",
  "src/components/experience/verdict-core.module.css",
  "src/styles/home/hero.css",
]) {
  rejects(`${path}: migrated styles reject legacy tokens`, ({ write }) => {
    write(path, ".shared { color: var(--text); }");
  }, /use --ink-1 instead of --text/);
}

rejects("new CSS Modules cannot escape canonical token governance", ({ write }) => {
  write("src/components/experience/new-component.module.css", ".copy { color: var(--text); }");
}, /use --ink-1 instead of --text/);

rejects("components cannot redefine the legacy compatibility bridge", ({ write }) => {
  write("src/components/labs/six-lenses-lab.module.css", ".copy { --text: red; }");
}, /do not redefine legacy alias --text/);

rejects("platform utilities cannot return to legacy tokens", ({ write }) => {
  write("src/styles/platform.css", "@utility dmr-example { color: var(--muted); }");
}, /use --ink-3 instead of --muted/);

test("Tailwind bridge emits canonical font and colour utilities without font self-reference", async () => {
  const result = await postcss([tailwind({ base: process.cwd() })]).process(
    '@import "./platform.css"; @source inline("font-body font-display bg-dmr-canvas text-dmr-muted");',
    { from: resolve("src/styles/font-contract.css") },
  );
  const tree = postcss.parse(result.css);
  for (const [selector, prop, value] of [
    [".font-body", "font-family", "var(--font-body)"],
    [".font-display", "font-family", "var(--font-display)"],
    [".bg-dmr-canvas", "background-color", "var(--surface-canvas)"],
    [".text-dmr-muted", "color", "var(--ink-3)"],
  ]) {
    const values = [];
    tree.walkRules(selector, (rule) => rule.walkDecls(prop, (node) => values.push(node.value)));
    assert.deepEqual(values, [value], selector);
  }
  for (const name of ["--font-body", "--font-display"]) {
    tree.walkDecls(name, (node) => {
      assert.notEqual(node.value, `var(${name})`, `${name}: circular theme definition`);
    });
  }
});

// Native audit environment selection must not depend on the runner's old default.
test("Apple toolchain selection ignores beta/default aliases and rejects incompatible iOS majors", async () => {
  const { newestStableXcode, runtimeMatchesSdk } = await import("../scripts/lib/apple-toolchain.mjs");
  assert.equal(newestStableXcode(["Xcode.app", "Xcode_16.4.app", "Xcode_26.2.app", "Xcode_26.3.app", "Xcode_27_beta.app"]), "Xcode_26.3.app");
  assert.throws(() => newestStableXcode(["Xcode.app", "Xcode_27_beta.app"]), /No versioned stable/);
  assert.equal(runtimeMatchesSdk("com.apple.CoreSimulator.SimRuntime.iOS-26-2", "18.5"), false);
  assert.equal(runtimeMatchesSdk("com.apple.CoreSimulator.SimRuntime.iOS-18-6", "18.5"), true);
  assert.equal(runtimeMatchesSdk("com.apple.CoreSimulator.SimRuntime.iOS-26-2", "26.2"), true);
  assert.equal(runtimeMatchesSdk("com.apple.CoreSimulator.SimRuntime.tvOS-26-2", "26.2"), false);
  assert.equal(runtimeMatchesSdk("invalid", "invalid"), false);
});

test("Safari diagnostics are bounded and isolated to the actual driver pid", async () => {
  const { safariDriverLog } = await import("../scripts/lib/apple-toolchain.mjs");
  const directory = mkdtempSync(join(tmpdir(), "dmr-safari-logs-"));
  try {
    writeFileSync(join(directory, "safaridriver.42.session.txt"), "x".repeat(14000) + "RWI startup failed");
    writeFileSync(join(directory, "safaridriver.43.session.txt"), "unrelated driver");
    const log = safariDriverLog(directory, 42);
    assert.ok(log.length <= 12000);
    assert.ok(log.endsWith("RWI startup failed"));
    assert.ok(!log.includes("unrelated driver"));
    assert.match(safariDriverLog(directory, 99), /No SafariDriver diagnostic file/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});


test("VoiceOver shortcuts retain native command codes without app activation", async () => {
  const { macKeyboardShortcut } = await import("../scripts/lib/assistive-commands.mjs");
  const { voiceOverKeyCodeCommands: commands, MacOSKeyCodes } = await import("@guidepup/guidepup");
  for (const name of ["openItemChooser", "openWebItemRotor", "interactWithItem", "findNextTable", "findNextLink", "moveToNextColumn", "moveDown", "moveToNext", "describeItem", "readTableRow"]) {
    const command = commands[name];
    const parts = macKeyboardShortcut(command).split("+");
    assert.equal(MacOSKeyCodes[parts.pop()], command.keyCode);
    assert.deepEqual(parts, command.modifiers.map(modifier => ({ control: "Control", option: "Alt", command: "Meta", shift: "Shift" })[modifier]));
  }
  assert.throws(() => macKeyboardShortcut({ keyCode: -1 }), /Unknown native key/);
  assert.throws(() => macKeyboardShortcut({ keyCode: 34, modifiers: ["unsupported"] }), /Unknown native modifier/);
});


test("host Simulator diagnostics do not get displaced by runtime daemon paths", async () => {
  const { nativeSimulatorProcessLines } = await import("../scripts/lib/apple-toolchain.mjs");
  const host = "1 /Applications/Xcode_26.3.app/Contents/Developer/Applications/Simulator.app/Contents/MacOS/Simulator";
  const safari = "2 /Library/Developer/CoreSimulator/Volumes/iOS/RuntimeRoot/Applications/MobileSafari.app/MobileSafari";
  const guests = Array(500).fill("3 /Library/Developer/CoreSimulator/Volumes/iOS/RuntimeRoot/usr/libexec/guestd");
  assert.equal(nativeSimulatorProcessLines([host, safari, ...guests].join("\n")), `${host}\n${safari}`);
});

test("evidence transport verifies provenance and rejects corruption without hiding audit failures", async () => {
  const { decodeEvidence } = await import("../scripts/lib/evidence-transfer.mjs");
  const { gzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const revision = "a".repeat(40), otherHead = "b".repeat(40);
  const data = { summary: { revision, failures: ["real native AT failure"] }, scans: [] };
  const bytes = gzipSync(Buffer.from(JSON.stringify(data)));
  const encoded = bytes.toString("base64");
  const half = Math.floor(encoded.length / 2);
  const rows = [{ title: "chunk-0001", message: encoded.slice(0, half) }, { title: "chunk-0002", message: encoded.slice(half) }];
  const manifest = { revision, encoding: "gzip+base64", chunks: 2, bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex") };
  const check = { app: { slug: "github-actions" }, name: "Accessibility evidence (current)", head_sha: revision, status: "completed", conclusion: "success", output: { summary: JSON.stringify(manifest) } };
  assert.deepEqual(decodeEvidence(check, rows.toReversed(), revision).payload, data);
  assert.throws(() => decodeEvidence({ ...check, app: { slug: "other" } }, rows, revision), /Unexpected publisher/);
  assert.throws(() => decodeEvidence(check, rows, otherHead), /Unexpected check head/);
  assert.throws(() => decodeEvidence({ ...check, status: "in_progress" }, rows, revision), /not complete/);
  assert.throws(() => decodeEvidence(check, [rows[0], rows[0]], revision), /Duplicate or missing/);
  assert.throws(() => decodeEvidence(check, rows.slice(1), revision), /Missing or extra/);
  assert.throws(() => decodeEvidence(check, [{ ...rows[0], message: "!" + rows[0].message.slice(1) }, rows[1]], revision), /base64/);
  assert.throws(() => decodeEvidence({ ...check, output: { summary: JSON.stringify({ ...manifest, sha256: "0".repeat(64) }) } }, rows, revision), /SHA256/);
  assert.throws(() => decodeEvidence({ ...check, output: { summary: JSON.stringify({ ...manifest, bytes: bytes.length + 1 }) } }, rows, revision), /size mismatch/);
  assert.throws(() => decodeEvidence({ ...check, head_sha: otherHead }, rows, revision), /Unexpected check head/);
  assert.deepEqual(decodeEvidence({ ...check, head_sha: otherHead }, rows, revision, otherHead).payload, data);
});

test("SafariDriver log PIDs come from the observed launcher tree, not arithmetic", async () => {
  const { safariDriverPids } = await import("../scripts/lib/apple-toolchain.mjs");
  const processes = "997 81 /actual/safaridriver\n81 40 /bin/sh\n40 1 /usr/bin/safaridriver\n41 2 /other/safaridriver\n998 81 /helper/service";
  assert.deepEqual(safariDriverPids(processes, 40), [40, 997]);
  assert.deepEqual(safariDriverPids("", 40), [40]);
});

test("launchd SafariDriver listener ownership is checked independently of parent PID", async () => {
  const { safariListenerPids } = await import("../scripts/lib/apple-toolchain.mjs");
  const processes = "901 1 /installed/safaridriver\n902 1 /other/server\n903 1 /unrelated/safaridriver";
  assert.deepEqual(safariListenerPids("p901\np902\n", processes), [901]);
  assert.deepEqual(safariListenerPids("p904\n", processes), []);
});

test("native navigation has its own bounded deadline, not a generic 30s command timeout", async () => {
  const { safariRequestTimeout } = await import("../scripts/lib/native-safari.mjs");
  assert.equal(safariRequestTimeout("/session"), 90000);
  assert.equal(safariRequestTimeout("/session/id/url"), 90000);
  assert.equal(safariRequestTimeout("/status"), 1500);
  assert.equal(safariRequestTimeout("/session/id/execute/sync"), 60000);
  assert.equal(safariRequestTimeout("/session/id/screenshot"), 30000);
});

test("native Safari read-only probes preserve values without injected focus or CSS", async () => {
  const { safariProbe } = await import("../scripts/lib/safari-desktop.mjs");
  const { runInNewContext } = await import("node:vm");
  const value = runInNewContext(safariProbe("geometry"), {
    innerWidth: 480, outerWidth: 960, devicePixelRatio: 2, document: { documentElement: { scrollWidth: 480 } },
  });
  assert.deepEqual(JSON.parse(value), { width: 480, outer: 960, dpr: 2, scroll: 480 });
});

test("native Safari restores CI-only JavaScript preference on close and setup failure", async () => {
  const { safariDesktop } = await import("../scripts/lib/safari-desktop.mjs");
  const calls = [];
  const run = async (file, args) => {
    calls.push([file, ...args]);
    if (file === "defaults" && args[0] === "read") throw Object.assign(new Error("absent"), { code: 1 });
    if (file === "/usr/bin/osascript" && args[1].includes("make new document")) return "99";
    if (file === "/usr/bin/osascript" && args[1].includes("get version")) return "26.6.1";
    return "";
  };
  const browser = await safariDesktop({ run, ci: true });
  assert.equal(browser.version, "26.6.1");
  await browser.close();
  assert.ok(calls.some(row => row[0] === "defaults" && row[1] === "delete"));
  calls.length = 0;
  await assert.rejects(safariDesktop({ run, ci: false }), /local preferences are not changed/);
  assert.ok(!calls.some(row => row[0] === "defaults" && row[1] === "write"));
  calls.length = 0;
  await assert.rejects(safariDesktop({ ci: true, run: async (file, args) => {
    if (file === "/usr/bin/osascript" && args[1].includes("make new document")) throw new Error("window failed");
    return run(file, args);
  } }), /window failed/);
  assert.ok(calls.some(row => row[0] === "defaults" && row[1] === "delete"));
});

test("native Safari Apple Events adapter waits for real DOM/fonts and reads geometry", async () => {
  const { safariDesktop } = await import("../scripts/lib/safari-desktop.mjs");
  const { runInNewContext } = await import("node:vm");
  let url = "about:blank", checks = 0;
  const browser = await safariDesktop({ ci: false, run: async (file, args) => {
    if (file === "defaults") return "1";
    const script = args[1];
    if (script.includes("make new document")) return "321";
    if (script.includes("get version")) return "26.6.1";
    if (script.includes("set URL")) { url = args.at(-1); return ""; }
    if (script.includes("do JavaScript")) {
      assert.equal(args[2], "321", "Probe must target the owned native window");
      checks++;
      return runInNewContext(args[3], { devicePixelRatio: 3, location: { href: url }, innerWidth: 320,
        outerWidth: 960, document: { readyState: "complete", fonts: { status: "loaded" }, documentElement: { scrollWidth: 320 } } });
    }
    return "";
  } });
  await browser.goto("http://127.0.0.1:3213/films");
  assert.ok(checks > 0, "Navigation must actually verify page/font readiness");
  assert.deepEqual(await browser.geometry(), { width: 320, outer: 960, dpr: 3, scroll: 320 });
  await browser.close();
});

test("native row capture observes the real phrase during one command without accepting stale speech", async () => {
  const { libraryDetectionRowSpeech, observeNativeSpeechDuring } = await import("../scripts/lib/assistive-commands.mjs");
  const observation = { speech: [], readErrors: [] };
  const values = ["previous help", "previous help", "row 2 of 5", "Библиотека: Труман", "0 обнаруженных переходов"];
  let calls = 0, release;
  const run = () => { calls++; return new Promise(resolve => { release = resolve; }); };
  const read = async () => {
    const phrase = values.shift() ?? "0 обнаруженных переходов";
    if (phrase === "0 обнаруженных переходов") setImmediate(release);
    return phrase;
  };
  const pause = () => new Promise(resolve => setImmediate(resolve));
  await observeNativeSpeechDuring(run, observation, { read, pause });
  assert.equal(calls, 1);
  assert.equal(observation.baselineEstablished, true);
  assert.deepEqual(observation.speech, ["row 2 of 5", "Библиотека: Труман", "0 обнаруженных переходов"]);
  assert.match(observation.speech.join(" "), libraryDetectionRowSpeech);
  assert.doesNotMatch("row 2 of 5", libraryDetectionRowSpeech);
});

test("native row capture fails closed when the pre-command phrase is unavailable", async () => {
  const { observeNativeSpeechDuring } = await import("../scripts/lib/assistive-commands.mjs");
  const observation = { speech: [], readErrors: [] };
  let reads = 0, release;
  const run = () => new Promise(resolve => { release = resolve; });
  const read = async () => {
    if (!reads++) throw new Error("reader unavailable");
    setImmediate(release);
    return "Библиотека: Труман 0 обнаруженных переходов";
  };
  await observeNativeSpeechDuring(run, observation, { read, pause: () => new Promise(resolve => setImmediate(resolve)) });
  assert.equal(observation.baselineEstablished, false);
  assert.deepEqual(observation.speech, []);
  assert.deepEqual(observation.readErrors, ["reader unavailable"]);
});

test("native row capture preserves command failures and observation errors", async () => {
  const { observeNativeSpeechDuring } = await import("../scripts/lib/assistive-commands.mjs");
  const observation = { speech: [], readErrors: [] };
  let reads = 0;
  const read = async () => { if (reads++) throw new Error("poll failed"); return "previous"; };
  await assert.rejects(observeNativeSpeechDuring(async () => { throw new Error("command failed"); }, observation,
    { read, pause: () => new Promise(resolve => setImmediate(resolve)) }), /command failed/);
  assert.deepEqual(observation.speech, []);
  assert.deepEqual(observation.readErrors, ["poll failed"]);
});

test("late native VoiceOver speech is awaited without replaying navigation", async () => {
  const { settleNativeSpeech } = await import("../scripts/lib/assistive-commands.mjs");
  const values = ["Page Menu", "VoiceOver Menu"], reads = [];
  let clock = 0;
  const result = await settleNativeSpeech(["old phrase"], /VoiceOver Menu/, async () => {
    const value = values.shift(); reads.push(value); return value;
  }, { now: () => clock++, pause: async () => {}, timeout: 10 });
  assert.deepEqual(result.speech, ["old phrase", "Page Menu", "VoiceOver Menu"]);
  assert.equal(reads.length, 2);
  assert.deepEqual(result.readErrors, []);
});

test("VoiceOver entry and on-demand skip-link description remain distinct, with native focus required", async () => {
  const { validateVoiceOverSkipLink } = await import("../scripts/lib/assistive-commands.mjs");
  const focus = { tag: "A", text: "Перейти к содержимому", href: "#main" };
  const description = ["Перейти к содержимому link is in the VoiceOver cursor"];
  assert.deepEqual(validateVoiceOverSkipLink(["You are currently on a link, inside of web content"], description, focus),
    { automaticNameObserved: false });
  assert.deepEqual(validateVoiceOverSkipLink(["web content link Перейти к содержимому"], description, focus),
    { automaticNameObserved: true });
  assert.throws(() => validateVoiceOverSkipLink(["web content"], ["link"], focus), /must speak the link name/);
  assert.throws(() => validateVoiceOverSkipLink(["web content"], ["Перейти к содержимому"], focus), /must speak the link role/);
  assert.throws(() => validateVoiceOverSkipLink(["window"], description, focus), /must enter web content/);
  assert.throws(() => validateVoiceOverSkipLink(["web content"], description, { ...focus, href: "#elsewhere" }), /must target main/);
  assert.throws(() => validateVoiceOverSkipLink(["web content"], description, { ...focus, text: "другая ссылка" }), /named skip link/);
});

test("cold Simulator boot diagnostics preserve the bounded final output", async () => {
  const { simulatorBootLog } = await import("../scripts/lib/apple-toolchain.mjs");
  const output = `start-${"x".repeat(13000)}-last phase`;
  const stderr = `${"e".repeat(5000)}-last error`;
  const log = simulatorBootLog("boot note", output, stderr);
  assert.ok(log.startsWith("boot note\n"));
  assert.ok(!log.includes("start-"));
  assert.ok(log.includes("-last phase"));
  assert.ok(log.endsWith("-last error"));
  assert.ok(log.length <= "boot note".length + 12000 + 4000 + 2);
  assert.equal(simulatorBootLog("", undefined, undefined), "");
});

test("native speech timeout never manufactures a semantic pass", async () => {
  const { settleNativeSpeech } = await import("../scripts/lib/assistive-commands.mjs");
  let clock = 0;
  const result = await settleNativeSpeech(["Page Menu"], /VoiceOver Menu/, async () => { throw new Error("reader unavailable"); },
    { now: () => clock++, pause: async () => {}, timeout: 3 });
  assert.deepEqual(result.speech, ["Page Menu"]);
  assert.ok(result.readErrors.length > 0);
  assert.doesNotMatch(result.speech.join(" "), /VoiceOver Menu/);
});

test("NVDA table captions are not mistaken for an active table cell", async () => {
  const { firstTableCellSpoken, firstTableHeaderSpoken } = await import("../scripts/lib/assistive-commands.mjs");
  // These two are actual utterances from 4ec11cb; the second caption has no
  // literal "caption" word even though row navigation says "Not in a table cell".
  assert.equal(firstTableCellSpoken(["table, with 7 rows and 1 column, caption, Сцены фильма"]), false);
  assert.equal(firstTableCellSpoken(["table, with 8 rows and 1 column, Реестр проверок: таймкод, сцена, запись"]), false);
  assert.equal(firstTableCellSpoken(["out of caption, row 1, column 1, ЗАПИСЬ"]), true);
  assert.equal(firstTableCellSpoken(["строка 1, столбец 1, Запись"]), true);
  assert.equal(firstTableHeaderSpoken(["caption, Реестр проверок: таймкод, сцена, запись"], /запись/i), false);
  assert.equal(firstTableHeaderSpoken(["caption, Реестр проверок: запись", "row 1, column 1, ВРЕМЯ"], /запись/i), false);
  assert.equal(firstTableHeaderSpoken(["out of caption, row 1, column 1, ЗАПИСЬ"], /запись/i), true);
});

test("scene disclosure speech identifies the visible count, scene, role, and collapsed state", async () => {
  const { sceneSupportDisclosureSpeech, sceneSupportDisclosureRole, sceneSupportDisclosureCollapsed } = await import("../scripts/lib/assistive-commands.mjs");
  // Actual NVDA and VoiceOver utterances on 88571cd: NVDA omits the visual dot.
  for (const speech of [
    "button, collapsed, Опоры 6 — сцена «День 10 909»",
    "Опоры · 6 — сцена «День 10 909» collapsed summary",
  ]) {
    assert.match(speech, sceneSupportDisclosureSpeech);
    assert.match(speech, sceneSupportDisclosureRole);
    assert.match(speech, sceneSupportDisclosureCollapsed);
  }
  for (const speech of [
    "Опоры сцены «День 10 909»", // the old name lacks the visible count
    "Опоры 1 — сцена «День 10 909»", // another count is not this control
    "Опоры 6 — сцена «Пролог: интервью без героя»",
    "row 3, День 10 909Сцена 02, Шесть прочтений одной сцены",
  ]) assert.doesNotMatch(speech, sceneSupportDisclosureSpeech);
  assert.doesNotMatch("Опоры 6 — сцена «День 10 909»", sceneSupportDisclosureRole);
  assert.doesNotMatch("button, expanded, Опоры 6 — сцена «День 10 909»", sceneSupportDisclosureCollapsed);
});

test("VoiceOver chooser may name its selected skip link but not generic page help alone", async () => {
  const { voiceOverChooserSpeech, validateVoiceOverSkipLink } = await import("../scripts/lib/assistive-commands.mjs");
  assert.match("On item Перейти к содержимому. Page Menu, Translation Available", voiceOverChooserSpeech);
  assert.match("You are currently in a VoiceOver Menu", voiceOverChooserSpeech);
  assert.doesNotMatch("Page Menu, Translation Available", voiceOverChooserSpeech);
  assert.doesNotMatch("On item Другая ссылка. Page Menu", voiceOverChooserSpeech);
  // The bare item name without the page-menu suffix was actually spoken on
  // 662d287 (run 47576042975). It stays NOT sufficient: the audit dismisses,
  // re-opens the chooser once and still requires the full phrase.
  assert.doesNotMatch("On item Перейти к содержимому", voiceOverChooserSpeech);
  // Recognising the setup phrase does not replace actual link speech/focus.
  assert.throws(() => validateVoiceOverSkipLink(["web content"], ["generic help"],
    { tag: "A", href: "#main", text: "Перейти к содержимому" }), /must speak the link name/);
});

test("a typed keystroke echo is not a heading announcement", async () => {
  const { isBareKeystrokeEcho } = await import("../scripts/lib/assistive-commands.mjs");
  // NVDA in focus mode typed the navigation key instead of moving by headings
  // on 662d287 (run 47576042975): the log held the bare letter, no heading name.
  assert.equal(isBareKeystrokeEcho("h"), true);
  assert.equal(isBareKeystrokeEcho(["h"]), true);
  assert.equal(isBareKeystrokeEcho([" h. "]), true);
  assert.equal(isBareKeystrokeEcho("Шоу Трумана: человек, который заметил камеру heading level 1"), false);
  assert.equal(isBareKeystrokeEcho("Заголовок 1, Шоу Трумана heading"), false);
  assert.equal(isBareKeystrokeEcho("Google Chrome window"), false);
  assert.equal(isBareKeystrokeEcho(""), false);
});

test("VoiceOver table help is not a named table announcement", async () => {
  const { needsNamedTableRead } = await import("../scripts/lib/assistive-commands.mjs");
  const name = /сцены фильма/i;
  // Actual generic hint on f8efc3d; even the correct-looking cursor screenshot
  // cannot substitute for the name and role in real speech.
  assert.equal(needsNamedTableRead(["You are currently in a table. To navigate the cells within this table press Control-Option."], name), true);
  assert.equal(needsNamedTableRead(["Сцены фильма"], name), true);
  assert.equal(needsNamedTableRead(["Реестр проверок table"], name), true);
  assert.equal(needsNamedTableRead(["Сцены фильма: начало, название, состояние проверки и число опор table 1 column, 7 rows"], name), false);
  assert.equal(needsNamedTableRead(["Сцены фильма", "таблица"], name), false);
});

test("actual screen reader table assertion requires the named row and detected count", async () => {
  const { libraryDetectionRowSpeech, needsTableRowRead } = await import("../scripts/lib/assistive-commands.mjs");
  // Actual speech from the c3f1771 NVDA and VoiceOver runs; neither is a mock
  // substitute for running the real AT scenario after a change.
  assert.match("Библиотека: Труман, посетители и девушка в красном 22:00–23:00 1:00 0,0 перехода в минуту, row 2, 0 обнаруженных переходов", libraryDetectionRowSpeech);
  assert.match("row 2 of 5 Библиотека: Труман, посетители и девушка в красном and 22:00–23:00 · 1:00 · 0,0 перехода в минуту 0 обнаруженных переходов", libraryDetectionRowSpeech);
  assert.doesNotMatch("Библиотека · 0,0 перехода в минуту", libraryDetectionRowSpeech);
  assert.doesNotMatch("Библиотека · 10 обнаруженных переходов", libraryDetectionRowSpeech);
  assert.doesNotMatch("Стена · 0 обнаруженных переходов", libraryDetectionRowSpeech);
  assert.doesNotMatch("Библиотека · 0 переходов", libraryDetectionRowSpeech);
  assert.equal(needsTableRowRead(["You are currently on a selectable text, inside of a cell."]), true);
  assert.equal(needsTableRowRead(["Библиотека", "0 обнаруженных переходов"]), false);
  assert.equal(needsTableRowRead(["Библиотека · 10 обнаруженных переходов"]), true);
});

test("scoped rendered contrast bounds skip unrelated page tiles without changing whole-document scope", async () => {
  const { restrictContrastToTargets } = await import("../scripts/lib/rendered-contrast.mjs");
  assert.equal(restrictContrastToTargets("document", false), false);
  assert.equal(restrictContrastToTargets("document", true), true); // Film BATTLE-only assessment.
  assert.equal(restrictContrastToTargets(".siteHeader", false), true);
  assert.equal(restrictContrastToTargets(".articleAnalysis", false), true);
  assert.equal(restrictContrastToTargets(".readingOutline", false), true);
});

test("rendered contrast bounds use every background pixel, not averages or rounding", async () => {
  const { contrast, rectangleContrast } = await import("../scripts/lib/contrast-pixels.mjs");
  assert.equal(contrast([255, 255, 255, 1], [0, 0, 0]), 21);
  assert.ok(contrast([119, 119, 119, 1], [255, 255, 255]) < 4.5);
  const image = { width: 2, height: 1, data: Buffer.from([0, 0, 0, 255, 255, 255, 255, 255]) };
  const result = rectangleContrast(image, { x: 0, y: 0, width: 2, height: 1 }, [255, 255, 255, 1]);
  assert.equal(result.minimum, 1);
  assert.equal(result.pixels, 2);
  assert.deepEqual(result.worstBackground.rgb, [255, 255, 255]);
  assert.ok(contrast([255, 255, 255, 0.5], [0, 0, 0]) < 6);
  assert.throws(() => rectangleContrast(image, { x: 0, y: 0, width: 2, height: 1 }, [255, 255, 255, 0]));
});

test("contrast background isolation preserves color/currentColor paint and restores inline style", async () => {
  const { maskTextPaint, restoreTextPaint } = await import("../scripts/lib/rendered-contrast.mjs");
  const values = new Map([["color", "rgb(200, 200, 200)"], ["background-color", "currentColor"], ["-webkit-text-fill-color", "rgb(200, 200, 200)"]]);
  const style = { getPropertyValue: name => values.get(name) ?? "", getPropertyPriority: () => "",
    setProperty: (name, value) => values.set(name, value), removeProperty: name => values.delete(name) };
  const state = { records: [{ id: 0, element: { style, namespaceURI: "http://www.w3.org/1999/xhtml" } }], visibleIds: new Set([0]) };
  const before = [...values];
  const { runInNewContext } = await import("node:vm");
  runInNewContext(`(${maskTextPaint.toString()})(state)`, { state, getComputedStyle: () => ({ textDecorationLine: "none" }) });
  assert.equal(values.get("color"), "rgb(200, 200, 200)");
  assert.equal(values.get("background-color"), "currentColor");
  assert.equal(values.get("-webkit-text-fill-color"), "transparent");
  restoreTextPaint(state);
  assert.deepEqual([...values], before);
});


test("contrast coverage does not demand a line box that draws nothing", async () => {
  const { missingRangeIds } = await import("../scripts/lib/rendered-contrast.mjs");
  const measurements = new Map([["0:0:1", {}]]);
  // A wrapped trailing space produces a zero-area line box: nothing is painted
  // there, so it can never be sampled and must not read as uncovered text.
  assert.deepEqual([...missingRangeIds([{ id: 0, connected: true, version: 0, lines: 2, emptyLines: [0] }], measurements)], []);
  assert.deepEqual([...missingRangeIds([{ id: 0, connected: true, version: 0, lines: 2 }], measurements)], [0]);
});

test("contrast coverage rejects a disappearing target even after prior measurements", async () => {
  const { missingRangeIds } = await import("../scripts/lib/rendered-contrast.mjs");
  const measurements = new Map([["0:0:0", {}], ["1:0:0", {}], ["2:0:0", {}], ["3:0:0", {}]]);
  assert.deepEqual([...missingRangeIds([
    { id: 0, connected: true, lines: 1 },
    { id: 1, connected: false, lines: 1 },
    { id: 2, connected: true, lines: 0 },
    { id: 3, connected: true, lines: 2 },
  ], measurements)], [1, 2, 3]);
});

test("text decoration paint is isolated at its ancestor without changing background paint", async () => {
  const { maskTextPaint, restoreTextPaint } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  const makeElement = (values, parentElement = null) => ({ parentElement, namespaceURI: "http://www.w3.org/1999/xhtml",
    style: { getPropertyValue: name => values.get(name) ?? "", getPropertyPriority: () => "",
      setProperty: (name, value) => values.set(name, value), removeProperty: name => values.delete(name) } });
  const ancestorValues = new Map([["text-decoration-color", "red"], ["color", "white"], ["background-color", "currentColor"]]);
  const ancestor = makeElement(ancestorValues), childValues = new Map(), child = makeElement(childValues, ancestor);
  const state = { records: [{ id: 0, element: child }], visibleIds: new Set([0]) };
  const original = [...ancestorValues];
  runInNewContext(`(${maskTextPaint.toString()})(state)`, { state,
    getComputedStyle: element => ({ textDecorationLine: element === ancestor ? "line-through" : "none" }) });
  assert.equal(ancestorValues.get("text-decoration-color"), "transparent");
  assert.equal(ancestorValues.get("color"), "white");
  assert.equal(ancestorValues.get("background-color"), "currentColor");
  assert.equal(ancestorValues.has("-webkit-text-fill-color"), false);
  restoreTextPaint(state);
  assert.deepEqual([...ancestorValues], original);
  assert.deepEqual([...childValues], []);
});


test("Safari XPC diagnostic log requires exact system executable and actual TCP ownership", async () => {
  const { safariHttpServicePids } = await import("../scripts/lib/apple-toolchain.mjs");
  const executable = "/System/Volumes/Preboot/Cryptexes/App/System/Library/StagedFrameworks/Safari/WebDriver.framework/Versions/A/XPCServices/com.apple.WebDriver.HTTPService.xpc/Contents/MacOS/com.apple.WebDriver.HTTPService";
  const processes = `8798 1 ${executable}\n8799 1 ${executable}\n8800 1 /tmp/com.apple.WebDriver.HTTPService\n8801 1 ${executable}.fake`;
  assert.deepEqual(safariHttpServicePids("p8798\np8800\np8801\n", processes), [8798]);
  assert.deepEqual(safariHttpServicePids("p8797\n", processes), []);
});


test("iOS automation switch is CI-only, verified, exactly restored and idempotent", async () => {
  const { simulatorAutomation } = await import("../scripts/lib/simulator-automation.mjs");
  const udid = "f0c70c77-e423-4478-b648-3d25045b311b";
  for (const original of [null, false, true]) {
    let value = original, timeout = 30000; const writes = [];
    const run = (file, args, options) => {
      assert.equal(file, "xcrun"); assert.deepEqual(args.slice(0, 4), ["simctl", "spawn", udid, "defaults"]);
      assert.equal(options.timeout, timeout);
      if (args[4] === "read") {
        if (value === null) throw Object.assign(new Error("absent"), { status: 1, stderr: "domain/default pair does not exist" });
        return value ? "1" : "0";
      }
      writes.push(args);
      value = args[4] === "delete" ? null : args.at(-1) === "true";
      return "";
    };
    if (original !== true) assert.throws(() => simulatorAutomation(udid, { run }), /local preferences are not changed/);
    assert.equal(writes.length, 0);
    timeout = 120000;
    const automation = simulatorAutomation(udid, { ci: true, run });
    assert.equal(value, true); assert.equal(automation.original, original);
    automation.restore(); assert.equal(value, original);
    const count = writes.length; automation.restore(); assert.equal(writes.length, count);
  }
});

test("macOS26 XPC diagnostic identity is still a sealed-system path, not a look-alike", async () => {
  const { safariHttpServicePids } = await import("../scripts/lib/apple-toolchain.mjs");
  const executable = "/System/Library/PrivateFrameworks/WebDriver.framework/Versions/A/XPCServices/com.apple.WebDriver.HTTPService.xpc/Contents/MacOS/com.apple.WebDriver.HTTPService";
  assert.deepEqual(safariHttpServicePids("p2017\np2018\n", `2017 1 ${executable}\n2018 1 /tmp${executable}\n2019 1 ${executable}`), [2017]);
});


test("live text ranges refresh on the same node and old versions cannot cover new text", async () => {
  const { refreshTextRanges, missingRangeIds } = await import("../scripts/lib/rendered-contrast.mjs");
  const text = { isConnected: true, textContent: "MEDIUM / unknown" }; let selections = 0;
  const record = { id: 0, version: 0, text, content: text.textContent, range: { selectNodeContents: node => { assert.equal(node, text); selections++; } } };
  const state = { records: [record], textChanges: [] };
  refreshTextRanges(state); assert.equal(record.version, 0);
  text.textContent = "LOW / webgl2"; refreshTextRanges(state);
  assert.equal(record.version, 1); assert.equal(selections, 2); assert.equal(state.textChanges.length, 1);
  assert.deepEqual([...missingRangeIds([{ id: 0, connected: true, version: 1, lines: 1 }], new Map([["0:0:0", {}]]))], [0]);
  assert.deepEqual([...missingRangeIds([{ id: 0, connected: true, version: 1, lines: 1 }], new Map([["0:1:0", {}]]))], []);
  text.isConnected = false; refreshTextRanges(state); assert.equal(selections, 2);
});


test("native Safari probes reject arbitrary code and hostile URL data", async () => {
  const { safariProbe } = await import("../scripts/lib/safari-desktop.mjs");
  const hostile = 'https://example.test/Кино?x=";globalThis.injected=true;//\\\n`</script>\u2028\u2029';
  for (const value of [hostile, "return location.href", "__proto__", "constructor"]) {
    assert.throws(() => safariProbe(value), /Unknown native Safari read-only probe/);
  }
  assert.ok(!safariProbe("ready").includes(hostile));
  assert.equal(safariProbe("ready"), "JSON.stringify({href:location.href,readyState:document.readyState,fonts:document.fonts.status})");
});


test("real VoiceOver CI preflight starts once and waits for actual service output", async () => {
  const { warmVoiceOver } = await import("../scripts/lib/assistive-commands.mjs");
  let starts = 0, clock = 0; const phrases = ["", "missing value", " MISSING VALUE\n", "Real desktop speech"];
  const start = async () => { starts++; };
  await assert.rejects(warmVoiceOver({ start }), /CI-only/); assert.equal(starts, 0);
  const receipt = await warmVoiceOver({ ci: true, start, now: () => clock++, pause: async () => {}, read: async () => phrases.shift(), timeout: 10 });
  assert.equal(starts, 1); assert.equal(receipt.lastPhrase, "Real desktop speech");
  await assert.rejects(warmVoiceOver({ ci: true, start, now: () => clock++, pause: async () => {}, read: async () => "missing value", timeout: 3 }), /did not become responsive/);
  await assert.rejects(warmVoiceOver({ ci: true, start, now: () => clock++, pause: async () => {}, read: async () => "", timeout: 3 }), /did not become responsive/);
});


test("reader image check waits for intrinsic data and rejects a blank render", async () => {
  const { waitForImageResource, waitForImagePaint, hasVariedImagePixels, imagePixelSample } = await import("../scripts/lib/reader-image.mjs");
  const { PNG } = await import("pngjs");
  let clock = 0, reads = 0;
  const loaded = await waitForImageResource(async () => ++reads < 3
    ? { complete: false, width: 0, height: 0 } : { complete: true, width: 800, height: 450 },
  { now: () => clock++, pause: async () => {}, timeout: 10 });
  assert.equal(loaded.width, 800);
  await assert.rejects(waitForImageResource(async () => ({ complete: true, width: 0, height: 0 }),
    { now: () => clock++, pause: async () => {}, timeout: 2 }), /did not load/);
  const image = new PNG({ width: 16, height: 16 });
  for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = 255;
  const blank = PNG.sync.write(image);
  assert.equal(hasVariedImagePixels(blank), false);
  assert.deepEqual(imagePixelSample(blank), { width: 16, height: 16, colors: ["0:0:0"], varied: false });
  for (let i = 0; i < image.data.length; i += 4) image.data[i] = (i / 4) % 256;
  const painted = PNG.sync.write(image);
  assert.equal(hasVariedImagePixels(painted), true);
  let captures = 0;
  assert.equal((await waitForImagePaint(async () => ++captures === 1 ? blank : painted, { pause: async () => {} })).attempts, 2);
  assert.equal((await waitForImagePaint(async () => blank, { pause: async () => {} })).varied, false);
});

test("iOS spoiler audit requires the exact NONE projection, not just a changed URL", async () => {
  const { noneArticleProjectionReached, parseArticleSectionIds } = await import("../scripts/lib/ios-spoiler-observation.mjs");
  const expectedUrl = "http://127.0.0.1:3213/films/the-truman-show/article";
  const baseline = '<html><body><section class="sectionShell articleSection" id="method"></section></body></html>';
  const expectedSectionIds = parseArticleSectionIds(baseline);
  assert.deepEqual(expectedSectionIds, ["method"]);
  assert.throws(() => parseArticleSectionIds('<html><body><section class="articleSection"></section></body></html>'), /id/i);
  assert.throws(() => parseArticleSectionIds('<html><body><section class="articleSection" id="x"></section><section class="articleSection" id="x"></section></body></html>'), /duplicat/i);
  const options = { expectedUrl, beforeSections: 11, expectedSectionIds };
  const ready = { url: expectedUrl, sectionIds: ["method"], noneSelected: true, lastSectionPresent: false };
  assert.equal(noneArticleProjectionReached(ready, options), true);
  assert.equal(noneArticleProjectionReached({ ...ready, url: `${expectedUrl}?spoilers=NONE` }, options), true);
  for (const partial of [
    { ...ready, sectionIds: ["method", "ending"], lastSectionPresent: true }, // URL changed before React content.
    { ...ready, sectionIds: ["method", "major"] }, // Partially projected is still not NONE.
    { ...ready, url: `${expectedUrl}?spoilers=full` },
    { ...ready, url: `${expectedUrl}?spoilers=none&spoilers=full` },
    { ...ready, url: "https://other.test/films/the-truman-show/article" },
    { ...ready, url: "http://127.0.0.1:3213/films/the-truman-show" },
    { ...ready, sectionIds: [] }, { ...ready, sectionIds: ["different"] },
    { ...ready, noneSelected: false }, { ...ready, lastSectionPresent: true },
    { ...ready, lastSectionPresent: undefined },
  ]) assert.equal(noneArticleProjectionReached(partial, options), false, JSON.stringify(partial));
});

test("reading layout wraps inset artwork and preserves accessible navigation", () => {
  const css = readStylesheet("src/styles/film-article.css");
  assert.match(css, /display:\s*flow-root/);
  assert.match(css, /float:\s*inline-end/);
  assert.doesNotMatch(css, /border-top:\s*1px solid var\(--stroke-warm\);\s*padding-top:\s*var\(--space-2\)/);
  const view = readFileSync("src/components/film-article/article-view.tsx", "utf8");
  assert.match(view, /<ReadingOutline sections=\{readingSections\}/);
  // The illustration must still tell a screen reader that it is a drawing, not a
  // frame. Since the evidence line (REGE) moved the wording into the block's own
  // alt, the guarantee is the mechanism plus the data, not one literal sentence.
  assert.match(view, /alt=\{accessibleImageAlt\(view\.alt\)\}/);
  assert.match(readFileSync("src/data/film-illustrations.ts", "utf8"), /не кадр из фильма/);
  assert.match(view, /<figcaption>Авторская иллюстрация · \{block.caption\}<\/figcaption>/);
  const outline = readFileSync("src/components/film-article/reading-outline.tsx", "utf8");
  assert.match(outline, /aria-label="Разделы статьи без JavaScript"/);
  assert.match(outline, /href=\{`#\$\{id\}`\}/);
  assert.match(outline, /aria-expanded=\{open\}/);
  assert.match(outline, /hidden=\{!open\}/);
  assert.match(outline, /observer\?\.disconnect\(\)/);
  assert.match(outline, /cancelAnimationFrame\(frame\)/);
  assert.match(outline, /removeEventListener\("scroll", schedule\)/);
  assert.match(outline, /removeEventListener\("resize", schedule\)/);
  assert.match(outline, /event.key === "Escape"/);
});

test("unavailable decision alternatives remain readable rather than opacity-disabled", () => {
  const css = postcss.parse(readStylesheet("src/styles/modules/analysis.css"));
  let found = false;
  css.walkRules(rule => {
    if (!rule.selector.includes('[data-available="false"]')) return;
    found = true;
    rule.walkDecls("opacity", decl => assert.equal(Number(decl.value), 1));
    assert.ok(rule.nodes.some(node => node.prop === "background"));
  });
  assert.ok(found, "unavailable state still has a visual distinction alongside its explicit label");
});


test("disclosure touch policy is scoped to controls, not article selection", () => {
  const css = postcss.parse(readStylesheet("src/styles/primitives.css"));
  let found = false;
  css.walkRules(rule => {
    if (rule.selector !== "button[aria-expanded]") return;
    found = true;
    assert.ok(rule.nodes.some(node => node.prop === "touch-action" && node.value === "manipulation"));
    assert.ok(rule.nodes.some(node => node.prop === "-webkit-user-select" && node.value === "none"));
  });
  assert.ok(found);
});

test("spoiler and scene links do not restrict native touch and zoom", () => {
  for (const [file, pattern] of [
    ["src/styles/spoilers.css", /\.spoilerOption/],
    ["src/styles/modules/surfaces.css", /\.filmSceneSupports/],
  ]) {
    const css = postcss.parse(readStylesheet(file));
    css.walkRules(rule => {
      if (!pattern.test(rule.selector)) return;
      rule.walkDecls(decl => assert.ok(!/^(touch-action|(?:-webkit-)?user-select|-webkit-touch-callout)$/.test(decl.prop),
        `${rule.selector} must leave native gestures, selection and callouts alone`));
    });
  }
});

test("counterevidence retains high-contrast secondary text", () => {
  const css = postcss.parse(readStylesheet("src/styles/modules/analysis.css"));
  const rule = css.nodes.find(node => node.type === "rule" && node.selector === ".filmCounterevidence");
  assert.ok(rule?.nodes.some(node => node.prop === "color" && node.value === "var(--ink-2)"));
});

test("native touch waits for a stable hit target without repeating the gesture", async () => {
  const { waitForStableNativeTarget } = await import('../scripts/lib/native-safari.mjs');
  let clock = 0, reads = 0;
  const states = [null, { ready: false }, { ready: true, point: { x: 4, y: 10 } }, { ready: true, point: { x: 4, y: 20 } }];
  const target = await waitForStableNativeTarget(async () => states[Math.min(reads++, states.length - 1)], {
    now: () => clock, pause: async () => { clock += 100; }, timeout: 1000,
  });
  assert.deepEqual(target, { ready: true, point: { x: 4, y: 20 } });
  assert.equal(reads, 6);
  await assert.rejects(waitForStableNativeTarget(async () => ({ ready: false }), {
    now: () => clock, pause: async () => { clock += 100; }, timeout: 300,
  }), /remained occluded/);
});

test("native readiness accommodates slow observation but preserves strict bounded failure evidence", async () => {
  const { waitForStableNativeTarget } = await import("../scripts/lib/native-safari.mjs");
  let clock = 0, reads = 0;
  const stable = { ready: true, conditions: { documentComplete: true, fontsLoaded: true,
    elementPresent: true, visibleRect: true, hitContained: true } };
  const observed = await waitForStableNativeTarget(async () => { reads++; clock += 6000; return stable; }, {
    now: () => clock, pause: async () => { clock += 100; },
  });
  assert.equal(reads, 3, "slow transport cannot replace the three real observations");
  assert.equal(clock, 18200);
  assert.deepEqual(observed, stable);

  clock = 0; reads = 0;
  await assert.rejects(waitForStableNativeTarget(async () => {
    reads++;
    return { ready: false, innerWidth: 402, innerHeight: 714, scrollY: 9391, scrollLeft: 0,
      rect: { x: 31, y: -500, width: 166, height: 44, top: -500, bottom: -456,
        left: NaN, right: Infinity, untrustedPageText: "must not enter diagnostic receipt" },
      wrap: { top: -700, bottom: 1200 }, menuRect: { top: "9.5", bottom: null },
      arbitraryContent: "must not enter diagnostic receipt",
      conditions: { documentComplete: true, fontsLoaded: false, hitContained: true,
        untrustedPageText: "must not enter diagnostic receipt" } };
  }, { now: () => clock, pause: async () => { clock += 100; }, timeout: 500 }), error => {
    assert.match(error.message, /did not settle or remained occluded/);
    assert.equal(error.nativeTargetDiagnostics.timeoutMs, 500);
    assert.equal(error.nativeTargetDiagnostics.elapsedMs, 500);
    assert.equal(error.nativeTargetDiagnostics.observations, 5);
    assert.equal(error.nativeTargetDiagnostics.recent.length, 3);
    assert.deepEqual(error.nativeTargetDiagnostics.recent[0].conditions,
      { documentComplete: true, fontsLoaded: false, hitContained: true });
    assert.ok(error.nativeTargetDiagnostics.recent.every(sample => !sample.ready && sample.stableMatches === 0));
    assert.deepEqual(error.nativeTargetDiagnostics.recent[0].geometry,
      { innerWidth: 402, innerHeight: 714, scrollLeft: 0, scrollY: 9391,
        rect: { x: 31, y: -500, top: -500, bottom: -456, width: 166, height: 44 },
        wrap: { top: -700, bottom: 1200 } });
    assert.ok(!JSON.stringify(error.nativeTargetDiagnostics).includes("untrustedPageText"));
    assert.ok(!JSON.stringify(error.nativeTargetDiagnostics).includes("arbitraryContent"));
    return true;
  });
  assert.equal(reads, 5);

  clock = 0;
  await assert.rejects(waitForStableNativeTarget(async () => ({ ready: "true" }), {
    now: () => clock, pause: async () => { clock += 100; }, timeout: 300,
  }), /remained occluded/, "a truthy non-boolean ready value cannot pass");
});

test("quaternary meta text clears AA on the lightest elevated surface", () => {
  const css = readStylesheet("src/styles/tokens.css");
  const token = name => css.match(new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  const luminance = hex => {
    const channels = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)
      .map(value => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const ratio = (a, b) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  };
  // #2c2b2a is the lightest composited surface measured by CI contrast scans.
  assert.ok(ratio(token("--ink-4") || "#000", "#2c2b2a") >= 4.5, `--ink-4 fails AA: ${token("--ink-4")}`);
  assert.ok(luminance(token("--ink-3")) > luminance(token("--ink-4")), "ink-3 stays above ink-4");
  assert.ok(luminance(token("--ink-2")) > luminance(token("--ink-3")), "ink-2 stays above ink-3");
});

test("sticky header is opaque so meta text never blends through it", () => {
  const base = postcss.parse(readStylesheet("src/styles/primitives.css"));
  const header = base.nodes.find(node => node.type === "rule" && node.selector === ".siteHeader");
  assert.ok(header?.nodes.some(node => node.prop === "background" && node.value === "var(--surface-canvas)"));
  assert.ok(!header.nodes.some(node => node.prop === "background" && /color-mix/.test(node.value)));
  assert.ok(!header.nodes.some(node => node.prop === "backdrop-filter"));
  assert.ok(!base.toString().includes("backdrop-filter: blur(18px)"), "no header blur remains");
  const scrolled = readStylesheet("src/styles/shell/header.css");
  const rule = scrolled.slice(scrolled.indexOf(".siteHeader[data-scrolled]"));
  assert.ok(!/backdrop-filter|color-mix/.test(rule.slice(0, rule.indexOf("}"))));
});

test("rendered contrast keeps the longest fully exposed band, not header paint", async () => {
  const { exposedRows } = await import("../scripts/lib/rendered-contrast.mjs");
  // A 17px line box whose top 2 rows sit under the sticky bar.
  assert.deepEqual(exposedRows(17, row => row < 2), [2, 17]);
  // No reader-visible row: the line is excluded rather than measured as bar paint.
  assert.equal(exposedRows(17, () => true), null);
  // A gap keeps the longer contiguous run; a sliver is not preferred to it.
  assert.deepEqual(exposedRows(20, row => row >= 3 && row < 12), [12, 20]);
  assert.equal(exposedRows(0, () => false), null);
});

test("contrast sampling snaps to whole exposed pixel rows", async () => {
  const { exposedRows } = await import("../scripts/lib/rendered-contrast.mjs");
  // Rect top 63.86 in a viewport whose 64th row belongs to the sticky bar.
  const rowOrigin = Math.floor(63.86), rowEnd = Math.ceil(63.86 + 14);
  const rows = Array.from({ length: rowEnd - rowOrigin }, (_, row) => rowOrigin + row + 0.5 < 64);
  const band = exposedRows(rows.length, row => rows[row]);
  assert.deepEqual([rowOrigin + band[0], rowOrigin + band[1]], [64, 78]);
});

test("renderer mask fallback never hides an owner's gradient, pseudo-element or descendants", async () => {
  const { hardMaskTextPaint } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  const calls = [];
  const owners = ["plain", "gradient", "pseudo", "child", "solid"].map(name => ({
    name, namespaceURI: "http://www.w3.org/1999/xhtml", children: name === "child" ? [{}] : [],
    style: { setProperty: (property, value) => calls.push([name, property, value]) },
  }));
  const state = { visibleIds: new Set([0, 1, 2, 3, 4]), records: owners.map((element, id) => ({ id, element })) };
  const getComputedStyle = (element, pseudo) => pseudo
    ? { content: element.name === "pseudo" && pseudo === "::before" ? '""' : "none", display: "block", visibility: "visible" }
    : { backgroundColor: element.name === "solid" ? "rgb(238, 238, 238)" : "rgba(0, 0, 0, 0)",
        backgroundImage: element.name === "gradient" ? "linear-gradient(rgb(238, 238, 238), rgb(238, 238, 238))" : "none" };
  runInNewContext(`(${hardMaskTextPaint.toString()})(state)`, { state, getComputedStyle });
  assert.deepEqual(calls, [["plain", "visibility", "hidden"]]);
  assert.deepEqual([...state.protectedMaskIds], [1, 2, 3, 4]);
  assert.equal(state.usedHardMask, true);
});

test("a text-coloured background is a contrast failure, not a lost mask", async () => {
  const { samePaintedColor } = await import("../scripts/lib/rendered-contrast.mjs");
  assert.equal(samePaintedColor([255, 255, 255, 1], [255, 255, 255, 1]), true);
  assert.equal(samePaintedColor([155, 151, 143, 1], [154, 151, 146, 1]), true);
  assert.equal(samePaintedColor([0, 0, 0, 1], [255, 255, 255, 1]), false);
  assert.equal(samePaintedColor([155, 151, 143, 0.5], [155, 151, 143, 1]), false);
});

test("page-serialised probes never reference module-scope helpers", async () => {
  const lib = await import("../scripts/lib/rendered-contrast.mjs");
  const source = readFileSync(new URL("../scripts/lib/rendered-contrast.mjs", import.meta.url), "utf8");
  // Derive both lists from the file instead of naming them: a hand-kept list
  // silently exempts every probe and helper added after it was written.
  const probes = [...new Set([...source.matchAll(/page\.(?:evaluate|evaluateHandle)\(\s*([A-Za-z_$][\w$]*)\s*[,)]/g)].map(match => match[1]))];
  const declared = [...source.matchAll(/^(?:export )?function ([A-Za-z_$][\w$]*)/gm)].map(match => match[1]);
  assert.ok(probes.includes("revealHorizontalScroll") && probes.includes("revealVerticalScroll"),
    "the scroll reveal probes are recognised as page-serialised");
  assert.ok(declared.includes("maskTextPaint") && probes.includes("maskTextPaint"), "both lists are non-empty");
  // Playwright ships fn.toString() into the browser, where module scope is gone.
  // Every module-scope function is out of reach there, including another probe.
  for (const name of probes) {
    assert.equal(typeof lib[name], "function", `${name} is exported so it can be checked`);
    const body = lib[name].toString();
    for (const helper of declared) {
      // Its own name is the declaration, and a named self-call survives serialisation.
      if (helper === name) continue;
      assert.ok(!new RegExp(`(?<![\\w$.])${helper}\\s*\\(`).test(body), `${name} must not call module-scope ${helper}`);
    }
  }
});

test("browser audit exempts only the console log correlated to the requested 404 document", () => {
  const path = "/films/not-a-film";
  const response = { status: 404, type: "Document", url: `https://example.test${path}`, requestId: "request-1" };
  const log = { type: "log", source: "network", url: response.url, requestId: "request-1" };
  assert.equal(expectedDocument404Log(log, [response], path), true);
  assert.equal(expectedDocument404Log({ ...log, requestId: "missing-asset" }, [response], path), false);
  assert.equal(expectedDocument404Log({ ...log, source: "javascript" }, [response], path), false);
  assert.equal(expectedDocument404Log({ ...log, url: "https://example.test/missing.js" }, [response], path), false);
  assert.equal(expectedDocument404Log(log, [{ ...response, type: "Script" }], path), false);
});

test("axe CI gate is independent of reader and native observer failures", () => {
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  const axeJob = workflow.match(/^  accessibility-axe:\n([\s\S]*?)(?=^  [\w-]+:|$(?![\s\S]))/m)?.[1];
  assert.ok(axeJob, "dedicated accessibility job must exist");
  assert.ok(workflow.includes("cancel-in-progress: ${{ github.ref != 'refs/heads/arena/b698036e-deepmoviereview' }}"),
    "new integration candidates must queue rather than cancel running native evidence");
  assert.doesNotMatch(axeJob, /^    needs:/m);
  assert.doesNotMatch(axeJob, /continue-on-error:|ios-observer-smoke|reader-regression/);
  assert.match(axeJob, /ref: \$\{\{ github.event.pull_request.head.sha \|\| github.sha \}\}/);
  assert.match(axeJob, /install --with-deps chromium firefox webkit/);
  assert.match(axeJob, /npm run test:a11y/);
  assert.match(axeJob, /publish-a11y-evidence.mjs a11y-report axe/);
  assert.match(axeJob, /if: always\(\)/);
  const appJob = workflow.split("  app-shell:\n")[1].split(/^  [\w-]+:/m)[0];
  assert.match(appJob, /ios-observer-smoke.mjs/);
  assert.match(appJob, /reader-regression.mjs/);
  assert.doesNotMatch(appJob, /npm run test:a11y/);
});

test("VoiceOver chooser query types once and captures only after the complete query", async () => {
  const { typeVoiceOverQuery } = await import("../scripts/lib/assistive-commands.mjs");
  const calls = [], options = { capture: "all", timeout: 20000, retries: 1 };
  const reader = {
    type: async (text, settings) => calls.push(["type", text, settings]),
    capture: async (run, settings) => { await run(); calls.push(["capture", settings]); },
  };
  await typeVoiceOverQuery(reader, "web content", options);
  assert.deepEqual(calls, [["type", "web content", { ...options, capture: false }], ["capture", options]]);
  assert.equal(options.capture, "all", "caller options must not be mutated");
  const scenario = readFileSync("scripts/assistive-audit.mjs", "utf8");
  assert.equal(scenario.match(/typeVoiceOverQuery\(reader, "web content", navigationOptions\), \/web content\/i, \{ observeDuring: true \}/g)?.length, 3,
    "all three chooser paths must retain concurrent speech observation and required phrase assertions");
  assert.doesNotMatch(scenario, /reader\.type\("web content"/);
  let captures = 0;
  await assert.rejects(typeVoiceOverQuery({
    type: async () => { throw new Error("native typing failed"); },
    capture: async () => captures++,
  }, "web content", options), /native typing failed/);
  assert.equal(captures, 0, "never capture or replay a failed query");
  await assert.rejects(typeVoiceOverQuery({
    type: async () => {}, capture: async () => { throw new Error("native capture failed"); },
  }, "web content", options), /native capture failed/);
});

test("reader comparison audit opens the native appendix by keyboard before visible assertions", async () => {
  const { openReaderAppendix } = await import("../scripts/lib/reader-disclosures.mjs");
  let opened = false; const calls = [];
  const summary = { focus: async () => calls.push("focus summary") };
  const appendix = { count: async () => 1, evaluate: async () => opened,
    locator: selector => { assert.equal(selector, ":scope > summary"); return summary; } };
  const page = { locator: selector => { assert.equal(selector, ".filmReadingAppendix"); return appendix; },
    keyboard: { press: async key => { calls.push(key); opened = true; } } };
  await openReaderAppendix(page);
  assert.deepEqual(calls, ["focus summary", "Enter"]);
  await openReaderAppendix(page);
  assert.equal(calls.length, 2, "an open appendix must not be toggled closed");
  opened = false; page.keyboard.press = async () => {};
  await assert.rejects(openReaderAppendix(page), /appendix must open by keyboard/);
  appendix.count = async () => 0;
  await assert.rejects(openReaderAppendix(page), /one native reader appendix/);
});

test("reader homepage journeys use journal admission rather than obsolete film-lens fixtures", () => {
  const reader = readFileSync("scripts/reader-regression.mjs", "utf8");
  assert.equal(reader.split("await verifyJournalSelection(page, base").length - 1, 3,
    "no-script, extra narrow journey and hydrated keyboard cases retain admission checks");
  for (const oldSelector of [".heroCopy .lede", ".homePathsGrid a", "#lens-radio-story"]) {
    assert.ok(!reader.includes(oldSelector), `obsolete homepage fixture: ${oldSelector}`);
  }
  assert.ok(reader.includes("Back restores actual journal cards"));
  assert.ok(reader.includes("no-js scene stills and provenance"));
  assert.ok(reader.includes("no-js journal admission and native scene readings"));
});

test("reader time gate rejects frozen duration, missing projections and dishonest scope labels", async () => {
  const { validateProjectedReadingTimes, readerConsentLevels } = await import("../scripts/lib/reader-reading-time.mjs");
  const samples = readerConsentLevels.map((level, index) => ({ level,
    byline: `Автор · ≈ ${[2, 5, 15, 32, 36][index]} мин ${level === "FULL" ? "чтения" : "открытого текста"}`,
    sections: index + 1, readingNote: level === "FULL" ? "Открыт весь текст, включая финал." : "Следующие главы открываются отдельно." }));
  assert.equal(validateProjectedReadingTimes(samples), samples);
  assert.doesNotThrow(() => validateProjectedReadingTimes(samples.map(sample => ({ ...sample, byline: sample.byline.toLocaleUpperCase("ru-RU") }))));
  const frozen = samples.map(sample => ({ ...sample, byline: sample.byline.replace(/≈ \d+/, "≈ 36") }));
  assert.throws(() => validateProjectedReadingTimes(frozen), /reading time must grow/);
  assert.throws(() => validateProjectedReadingTimes(samples.slice(1)), /all five consent projections/);
  const dishonest = structuredClone(samples); dishonest[0].byline = "Автор · ≈ 2 мин чтения";
  assert.throws(() => validateProjectedReadingTimes(dishonest), /partial projection/);
  const staticChapters = samples.map(sample => ({ ...sample, sections: 1 }));
  assert.throws(() => validateProjectedReadingTimes(staticChapters), /additional consent must admit more chapters/);
});


test("failed native scene-link context is bounded, read-only and survives serialization", async () => {
  const { sceneSupportSnapshot } = await import("../scripts/lib/scene-support-snapshot.mjs");
  const { safariProbe } = await import("../scripts/lib/safari-desktop.mjs");
  const { runInNewContext } = await import("node:vm");
  const rect = { x: 1, y: 2, width: 30, height: 10 };
  const link = {
    getAttribute: key => key === "href" ? "#evidence-test" : "День 10 909 — опора",
    getBoundingClientRect: () => rect, getClientRects: () => [rect],
  };
  const details = Object.freeze({ open: true, getBoundingClientRect: () => rect,
    querySelector: () => ({ textContent: "Опоры · 6" }), querySelectorAll: () => Array(15).fill(link) });
  const document = { querySelector: () => details };
  const actual = sceneSupportSnapshot(document);
  assert.equal(actual.open, true); assert.equal(actual.linkCount, 15);
  assert.equal(actual.links.length, 12); assert.equal(actual.links[0].clientRects, 1);
  assert.equal(actual.links[0].href, "#evidence-test");
  assert.equal(JSON.stringify(actual), runInNewContext(safariProbe("sceneSupportDiagnostics"), { document }));
  assert.deepEqual(sceneSupportSnapshot({ querySelector: () => null }), { present: false });
  assert.equal(sceneSupportSnapshot({ querySelector: () => ({ ...details, open: false }) }).open, false);
  const oversized = { ...link, getAttribute: () => "x".repeat(500), getClientRects: () => [] };
  const clipped = sceneSupportSnapshot({ querySelector: () => ({ ...details, querySelectorAll: () => [oversized] }) });
  assert.equal(clipped.links[0].href.length, 240); assert.equal(clipped.links[0].name.length, 240);
  assert.equal(clipped.links[0].clientRects, 0);
  const audit = readFileSync("scripts/assistive-audit.mjs", "utf8");
  assert.ok(audit.indexOf("report.failedSceneSupport = await") > audit.indexOf("report.failures.push(message)"));
  assert.ok(audit.includes('[/день\\s*10\\s*909/i, /link|ссылк/i]'), "native spoken-link assertion remains mandatory");
});

test("craft table reader gate opens by keyboard and rejects a non-opening disclosure", async () => {
  const { openReaderCraftWindows } = await import("../scripts/lib/reader-disclosures.mjs");
  let opened = false; const calls = [];
  const disclosure = { count: async () => 1, evaluate: async () => opened,
    locator: selector => { assert.equal(selector, ":scope > summary"); return { focus: async () => calls.push("focus") }; } };
  const page = { locator: selector => { assert.equal(selector, "#truman-article-craft-windows"); return disclosure; },
    keyboard: { press: async key => { assert.equal(key, "Enter"); calls.push(key); opened = true; } } };
  await openReaderCraftWindows(page); assert.deepEqual(calls, ["focus", "Enter"]);
  await openReaderCraftWindows(page); assert.equal(calls.length, 2);
  opened = false; page.keyboard.press = async () => {};
  await assert.rejects(openReaderCraftWindows(page), /craft disclosure must open by keyboard/);
  disclosure.count = async () => 0;
  await assert.rejects(openReaderCraftWindows(page), /one native craft disclosure/);
  const reader = readFileSync("scripts/reader-regression.mjs", "utf8");
  assert.ok(reader.includes("await openReaderCraftWindows(page)"));
  assert.ok(reader.includes('el.scrollLeft > before'), "table must still scroll after real ArrowRight");
  assert.ok(reader.includes('assert.ok(paint.varied'), "artwork must still paint non-placeholder pixels");
});

test("hidden-interactive diagnostic exempts only explicitly decorative non-control media", async () => {
  const { hiddenInteractiveNodes } = await import("../scripts/lib/hidden-interactive.mjs");
  const node = (tag, attrs = {}, hidden = true) => ({
    matches: selector => selector === 'video, audio' && ['video', 'audio'].includes(tag),
    closest: () => hidden ? {} : null,
    getAttribute: key => attrs[key] ?? null,
    hasAttribute: key => Object.hasOwn(attrs, key),
  });
  const decorative = node('video', { 'aria-hidden': 'true', tabindex: '-1' });
  const controls = node('video', { 'aria-hidden': 'true', tabindex: '-1', controls: '' });
  const tabbable = node('video', { 'aria-hidden': 'true', tabindex: '0' });
  const hiddenLink = node('a', { href: '#main', tabindex: '-1' });
  const hiddenSelfButton = node('button', { 'aria-hidden': 'true' });
  const hiddenDiv = node('div', { tabindex: '-1' });
  const visible = node('button', {}, false);
  assert.deepEqual(hiddenInteractiveNodes({ querySelectorAll: () => [decorative, controls, tabbable, hiddenLink, hiddenSelfButton, hiddenDiv, visible] }),
    [controls, tabbable, hiddenLink, hiddenSelfButton, hiddenDiv]);
});

test("cold-anchor diagnostic rejects late drift, missing samples and non-finite geometry", async () => {
  const { anchorSamplesWithinTolerance } = await import("../scripts/lib/reader-anchor-samples.mjs");
  const sample = { top: 194.03, expected: 194, fonts: "loaded" };
  assert.equal(anchorSamplesWithinTolerance([sample, sample, sample]), true);
  assert.equal(anchorSamplesWithinTolerance([sample, { ...sample, top: 205.03 }]), false,
    "an initially correct landing must not hide late drift");
  for (const samples of [[], [null], [{ ...sample, top: NaN }], [{ ...sample, expected: Infinity }], [{ ...sample, fonts: "loading" }]]) {
    assert.equal(anchorSamplesWithinTolerance(samples), false);
  }
  assert.equal(anchorSamplesWithinTolerance([sample], -1), false);
  assert.equal(anchorSamplesWithinTolerance([sample], Infinity), false);
});

test("anchor geometry and font diagnostics stay independent without weakening strict acceptance", async () => {
  const { assessAnchorSamples, anchorSamplesWithinTolerance } = await import("../scripts/lib/reader-anchor-samples.mjs");
  const good = { top: 194, expected: 194, fonts: "loaded" };
  assert.deepEqual(assessAnchorSamples([good]), { geometryPass: true, fontsLoaded: true, pass: true });
  assert.deepEqual(assessAnchorSamples([good, { ...good, fonts: "loading" }]),
    { geometryPass: true, fontsLoaded: false, pass: false });
  assert.deepEqual(assessAnchorSamples([good, { ...good, top: 205 }]),
    { geometryPass: false, fontsLoaded: true, pass: false });
  assert.deepEqual(assessAnchorSamples([{ ...good, top: 205, fonts: "loading" }]),
    { geometryPass: false, fontsLoaded: false, pass: false });
  const series = [undefined, null, {}, [], [null], [good], [good, { ...good, top: 197 }],
    [good, { ...good, top: 197.01 }], [good, { ...good, fonts: "loading" }],
    [{ ...good, top: NaN }], [{ ...good, expected: Infinity }], [{ ...good, fonts: undefined }]];
  for (const samples of series) for (const tolerance of [undefined, 0, 3, -1, NaN, Infinity]) {
    const limit = tolerance === undefined ? 3 : tolerance;
    // Preserve the previous strict predicate independently, not as a call to the new helper.
    const previous = Number.isFinite(limit) && limit >= 0 && Array.isArray(samples) && samples.length > 0 &&
      samples.every(sample => Number.isFinite(sample?.top) && Number.isFinite(sample?.expected) &&
        sample.fonts === "loaded" && Math.abs(sample.top - sample.expected) <= limit);
    assert.equal(assessAnchorSamples(samples, tolerance).pass, previous);
    assert.equal(anchorSamplesWithinTolerance(samples, tolerance), previous);
  }
});

test("audit DevTools discovery accepts only an owned loopback browser identity", async () => {
  const { parseDevToolsActivePort, assertOwnedDevToolsVersion } = await import("../scripts/lib/audit-devtools.mjs");
  const endpoint = parseDevToolsActivePort("39123\r\n/devtools/browser/abc-123\r\n");
  assert.equal(endpoint.base, "http://127.0.0.1:39123");
  assert.doesNotThrow(() => assertOwnedDevToolsVersion({ webSocketDebuggerUrl: "ws://127.0.0.1:39123/devtools/browser/abc-123" }, endpoint));
  for (const text of ["0\n/devtools/browser/a", "65536\n/devtools/browser/a", "9222\nhttps://example.test/", "9222\n/devtools/page/a", "9222\n/devtools/browser/a\nextra", "9222"]) {
    assert.throws(() => parseDevToolsActivePort(text));
  }
  for (const url of ["ws://127.0.0.1:9222/devtools/browser/abc-123", "ws://127.0.0.1:39123/devtools/browser/other", "wss://127.0.0.1:39123/devtools/browser/abc-123"]) {
    assert.throws(() => assertOwnedDevToolsVersion({ webSocketDebuggerUrl: url }, endpoint));
  }
});

test("cold-anchor stress configuration is explicit, bounded and does not relax geometry", async () => {
  const { anchorComparisonSettings, anchorSamplesWithinTolerance } = await import("../scripts/lib/reader-anchor-samples.mjs");
  assert.deepEqual(anchorComparisonSettings({}), { rounds: 3, fontDelayMs: 700, cpuRate: 1, widths: [320,390,430,768,1280,1440,1920] });
  assert.deepEqual(anchorComparisonSettings({ ANCHOR_FONT_DELAY_MS: "300", ANCHOR_CPU_RATE: "4", ANCHOR_WIDTHS: "768,1440", ANCHOR_ROUNDS: "2" }),
    { rounds: 2, fontDelayMs: 300, cpuRate: 4, widths: [768,1440] });
  for (const env of [{ ANCHOR_CPU_RATE: "NaN" }, { ANCHOR_CPU_RATE: "0" }, { ANCHOR_CPU_RATE: "9" },
    { ANCHOR_FONT_DELAY_MS: "-1" }, { ANCHOR_FONT_DELAY_MS: "3001" }, { ANCHOR_WIDTHS: "" },
    { ANCHOR_WIDTHS: "768,768" }, { ANCHOR_WIDTHS: "100" }, { ANCHOR_ROUNDS: "0" }]) {
    assert.throws(() => anchorComparisonSettings(env), /Invalid cold-anchor/);
  }
  assert.equal(anchorSamplesWithinTolerance([{ top: 204, expected: 194, fonts: "loaded" }]), false);
});

// A mandatory snap point silently undoes the measurer's partial scroll, so a
// reachable line was reported as "missing owner". The fix must suspend snapping
// only for the measurement and hand the reader's own CSS back afterwards.
function snapViewport({ axis, snap, extent, viewport, position = 0, reachable = true }) {
  const scroll = axis === "x" ? "scrollLeft" : "scrollTop";
  const style = { scrollSnapType: "" };
  const element = {
    tagName: "DIV", className: "coverReelTrack", parentElement: null, isConnected: true, style,
    clientLeft: 0, clientTop: 0,
    [axis === "x" ? "scrollWidth" : "scrollHeight"]: extent,
    [axis === "x" ? "clientWidth" : "clientHeight"]: viewport,
    [scroll]: position,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: viewport, bottom: viewport }),
    // Model the engine: an instant partial scroll is pulled back to the nearest
    // snap point unless snapping is suspended. This is the defect, not a waiver.
    scrollTo(options) {
      const asked = axis === "x" ? options.left : options.top;
      const clamped = Math.max(0, Math.min(extent - viewport, asked));
      const snapping = (style.scrollSnapType || snap) !== "none";
      this[scroll] = !reachable ? position : snapping ? Math.round(clamped / viewport) * viewport : clamped;
    },
  };
  return element;
}

test("a partial scroll into a mandatory snap track survives the measurement and keeps the reader's CSS", async () => {
  const { revealHorizontalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  const track = snapViewport({ axis: "x", snap: "x mandatory", extent: 648, viewport: 346 });
  // The fixture must really snap back, otherwise a pass here would prove nothing.
  track.scrollTo({ left: 155, behavior: "instant" });
  assert.equal(track.scrollLeft, 0, "fixture reproduces the mandatory snap-back");

  const line = { left: 400, right: 500, top: 100, bottom: 120, width: 100, height: 20 };
  const state = { records: [{ element: track, range: { getClientRects: () => [line] } }],
    horizontalScroll: new Map(), verticalScroll: new Map(), snapSuspended: new Map() };
  const moves = runInNewContext(`(${revealHorizontalScroll.toString()})({ s: state, id: 0, line: 0 })`,
    { state, innerHeight: 844, innerWidth: 390, document: { scrollingElement: null, elementFromPoint: () => null },
      getComputedStyle: element => ({ overflowX: "auto", overflowY: "visible", position: "static",
        scrollSnapType: element.style?.scrollSnapType || "x mandatory" }) });

  assert.equal(moves.length, 1, "the upcoming card is reached");
  assert.equal(moves[0].after, 155);
  assert.equal(track.scrollLeft, 155);
  assert.equal(state.snapSuspended.get(track), "", "the reader's inline value is remembered for the restore");
  assert.equal(state.horizontalScroll.get(track), 0, "the reader's original position is remembered");
});

test("a snap track that cannot move hands snapping back at once instead of leaving it disabled", async () => {
  const { revealHorizontalScroll, revealVerticalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  for (const [probe, axis, line] of [
    [revealHorizontalScroll, "x", { left: 400, right: 500, top: 100, bottom: 120, width: 100, height: 20 }],
    [revealVerticalScroll, "y", { left: 10, right: 300, top: 500, bottom: 520, width: 290, height: 20 }],
  ]) {
    const track = snapViewport({ axis, snap: `${axis} mandatory`, extent: 900, viewport: 300, reachable: false });
    const state = { records: [{ element: track, range: { getClientRects: () => [line] } }],
      horizontalScroll: new Map(), verticalScroll: new Map(), snapSuspended: new Map() };
    const moves = runInNewContext(`(${probe.toString()})({ s: state, id: 0, line: 0 })`,
      { state, innerHeight: 844, innerWidth: 390, document: { scrollingElement: null, elementFromPoint: () => null },
        getComputedStyle: element => ({ overflowX: "auto", overflowY: "auto", position: "static",
          scrollSnapType: element.style?.scrollSnapType || `${axis} mandatory` }) });
    // The array comes from the vm realm, so compare contents, not prototypes.
    assert.equal(moves.length, 0, `${axis}: an unreachable line stays missing, never waived`);
    assert.equal(track.style.scrollSnapType, "", `${axis}: snapping is not left disabled`);
    assert.equal(state.snapSuspended.size, 0, `${axis}: nothing is queued for a restore that already happened`);
  }
});

test("a vertical snap region is measured too, and a plain region is never restyled", async () => {
  const { revealVerticalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  const line = { left: 10, right: 300, top: 500, bottom: 520, width: 290, height: 20 };
  const run = snap => {
    const track = snapViewport({ axis: "y", snap, extent: 900, viewport: 300 });
    const state = { records: [{ element: track, range: { getClientRects: () => [line] } }],
      horizontalScroll: new Map(), verticalScroll: new Map(), snapSuspended: new Map() };
    const moves = runInNewContext(`(${revealVerticalScroll.toString()})({ s: state, id: 0, line: 0 })`,
      { state, innerHeight: 844, innerWidth: 390, document: { scrollingElement: null, elementFromPoint: () => null },
        getComputedStyle: element => ({ overflowY: "auto", position: "static",
          scrollSnapType: element.style?.scrollSnapType || snap }) });
    return { track, state, moves };
  };
  const snapped = run("y proximity");
  assert.equal(snapped.moves.length, 1);
  assert.equal(snapped.state.snapSuspended.get(snapped.track), "");
  const plain = run("none");
  assert.equal(plain.moves.length, 1);
  assert.equal(plain.state.snapSuspended.size, 0, "a region without snapping is left exactly as it was");
  assert.equal(plain.track.style.scrollSnapType, "");
});

test("the contents list leaves the flow before paint, and only for a scripting reader", () => {
  // Screen only, exact accessible name, and the marker attribute — never a shared
  // class: /making has its own "Разделы материала" list that must stay visible.
  const css = postcss.parse(readStylesheet("src/styles/article/outline.css"));
  const handover = [];
  const hiding = [];
  css.walkRules((rule) => {
    const hidesList = rule.nodes.some((node) => node.type === "decl" && node.prop === "display" && node.value === "none")
      && /без JavaScript|articleOutline/.test(rule.selector);
    if (!hidesList) return;
    const ancestors = [];
    for (let node = rule.parent; node; node = node.parent) ancestors.push(node);
    const screen = ancestors.some((node) => node.type === "atrule" && node.name === "media" && /^screen\b/.test(node.params.trim()));
    hiding.push(rule.selector);
    if (rule.selector.includes('[data-scripting-reader="1"]')) handover.push({ selector: rule.selector, screen });
  });
  assert.equal(handover.length, 1, `one pre-paint handover rule, found ${hiding.join(" | ")}`);
  assert.equal(handover[0].selector, 'html[data-scripting-reader="1"] nav[aria-label="Разделы статьи без JavaScript"]');
  assert.ok(handover[0].screen, "paper keeps the list: the rule lives inside @media screen");
  assert.equal(hiding.length, 1, "nothing else hides the plain list");

  // The marker means *executed*, so it is set while parsing, before any timer,
  // and withdrawn both when a script element fails and when the control never
  // arrives. A bundle that loaded and threw fires nothing on its element.
  const lib = readFileSync("src/lib/reading-outline-handover.ts", "utf8");
  const body = /String\.raw`([\s\S]*)`;/.exec(lib)?.[1];
  assert.ok(body, "the bootstrap is a static template");
  assert.ok(!body.includes("${"), "no value is interpolated into the bootstrap");
  const set = body.indexOf("setAttribute(marker, '1')");
  assert.ok(set > 0 && set < body.indexOf("setTimeout"), "the marker is set before the first timer");
  assert.match(body, /addEventListener\('error', event => \{\s*if \(event\.target instanceof HTMLScriptElement\) withdraw\(\);\s*\}, true\)/);
  assert.match(body, /getElementById\(slotId\)/);
  assert.match(body, /slot\.querySelector\('\.readingOutlineTrigger'\)/, "the backstop asks for the replacement, not for a timer of hope");
  assert.match(body, /const onLoad = \(\) => setTimeout\(verify, 5000\)/);
  // Two timers at most: the load handler's 5 s, and one last resort counted from
  // parsing that must stay late. At 15 s it fired while scripts were still in
  // flight and produced a measured double shift (0.49875 twice at 390); at 30 s
  // the 17 s delayed-script run has no late shift, and a `load` that never
  // arrives still returns the list.
  assert.equal((body.match(/setTimeout\(/g) ?? []).length, 2);
  assert.match(body, /setTimeout\(verify, 30000\)/);

  // The bootstrap must be emitted before the subtree that renders the list.
  const reading = readFileSync("src/components/film-article/film-article-reading.tsx", "utf8");
  assert.match(reading, /import \{ readingOutlineHandoverScript \} from "@\/lib\/reading-outline-handover"/);
  assert.ok(reading.indexOf("readingOutlineHandoverScript }}") > 0);
  assert.ok(reading.indexOf("readingOutlineHandoverScript }}") < reading.indexOf("<ArticleView"));
});

test("a delivered static asset is excused, a missing response is not", async () => {
  const { isDeliveredStatic } = await import("../scripts/lib/settled-requests.mjs");
  const request = (type, url) => ({ resourceType: () => type, url: () => url });
  const chunk = "/_next/static/chunks/148e-abc.js";
  // 02ae285: the chunk had arrived, Playwright only lost its requestfinished.
  assert.equal(isDeliveredStatic(request("script", chunk), new Set([chunk])), true);
  assert.equal(isDeliveredStatic(request("stylesheet", "/_next/static/css/a.css"),
    new Set(["/_next/static/css/a.css"])), true);
  // The same chunk WITHOUT a response is a request still in flight.
  assert.equal(isDeliveredStatic(request("script", chunk), new Set()), false);
  // Only scripts and stylesheets are excused; a stuck fetch still fails.
  assert.equal(isDeliveredStatic(request("fetch", "/api/article"), new Set(["/api/article"])), false);
  assert.equal(isDeliveredStatic(request("document", "/films"), new Set(["/films"])), false);
  assert.equal(isDeliveredStatic(request("image", "/cover.png"), new Set(["/cover.png"])), false);
  // A response for a DIFFERENT url excuses nothing.
  assert.equal(isDeliveredStatic(request("script", chunk), new Set(["/_next/static/chunks/other.js"])), false);
});

test("scene evidence links are read from the product, and the retry needs them", async () => {
  const { safariProbe } = await import("../scripts/lib/safari-desktop.mjs");
  const { runInNewContext } = await import("node:vm");
  // d5726fa4: VoiceOver answered "Link not found" while the disclosure held the
  // links. The product check must be able to prove that, read-only.
  const anchors = [{ getAttribute: () => "#evidence-a" }, { getAttribute: () => "#evidence-b" }];
  const document = { querySelectorAll: selector => {
    assert.equal(selector, '#scene-truman-sc-day-10909 .filmSceneSupports a[href^="#evidence-"]');
    return anchors;
  } };
  assert.deepEqual(JSON.parse(runInNewContext(safariProbe("sceneEvidenceLinks"), { document })), ["#evidence-a", "#evidence-b"]);
  const audit = readFileSync("scripts/assistive-audit.mjs", "utf8");
  assert.ok(audit.includes("The scene disclosure must expose real evidence links"),
    "a disclosure without links must fail as a product finding");
  assert.ok(audit.includes("[/день\\s*10\\s*909/i, /link|ссылк/i]"),
    "native spoken-link assertion remains as strict as before");
  assert.ok(audit.includes('"mobile evidence link in scene (repeat)"'),
    "the repeat is recorded as its own action, not silently merged");
});
test("W39: one non-opaque pixel no longer destroys the measurement, and the gate still fails", async () => {
  const { rectangleContrast, assertOpaqueBackground } = await import("../scripts/lib/contrast-pixels.mjs");
  const W = 200, H = 50;
  const frame = badIndexes => {
    const data = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i += 1) { data[i * 4] = 20; data[i * 4 + 1] = 20; data[i * 4 + 2] = 20; data[i * 4 + 3] = 255; }
    for (const i of badIndexes) data[i * 4 + 3] = 254;
    return { width: W, height: H, data };
  };
  const rect = { x: 0, y: 0, width: W, height: H };
  const fg = [255, 255, 255, 1];

  // Замерено до правки: 1000 попыток, 1000 брошено — 0,01 % площади давали
  // 100 % потери замера, а сообщение не называло ни координат, ни количества.
  const one = rectangleContrast(frame([9999]), rect, fg);
  assert.equal(one.pixels, 9999, "the other 9999 pixels are still measured");
  assert.equal(one.sampled, 10000);
  assert.ok(one.minimum > 18, "the contrast bound survives");
  assert.deepEqual(one.alphaDefects.values, [254]);
  assert.equal(one.alphaDefects.pixels, 1);
  assert.equal(one.alphaDefects.share, 0.0001);
  assert.deepEqual(one.alphaDefects.first, { x: 199, y: 49, alpha: 254 });

  // Гейт НЕ ослаблен: любой непрозрачный дефект остаётся провалом.
  assert.throws(() => assertOpaqueBackground(one, "tile-3 box-7"), error => {
    assert.match(error.message, /Background PNG must be opaque \[tile-3 box-7\]/);
    assert.match(error.message, /1 of 10000 sampled pixel\(s\)/);
    assert.match(error.message, /0\.0100%/);
    assert.match(error.message, /alpha values 254/);
    assert.match(error.message, /first at x=199, y=49, alpha=254/);
    return true;
  });

  // Чистый кадр: гейт молчит, наблюдения нет.
  const clean = rectangleContrast(frame([]), rect, fg);
  assert.equal(clean.alphaDefects, null);
  assert.equal(clean.pixels, 10000);
  assert.doesNotThrow(() => assertOpaqueBackground(clean, "clean"));
  assert.doesNotThrow(() => assertOpaqueBackground(undefined), "no measurement is not a defect claim");

  // Много дефектов: количество и разброс значений видны, а не один символ.
  const many = rectangleContrast(frame([0, 1, 2, 5000]), rect, fg);
  assert.equal(many.alphaDefects.pixels, 4);
  assert.deepEqual(many.alphaDefects.first, { x: 0, y: 0, alpha: 254 });
  assert.throws(() => assertOpaqueBackground(many), /4 of 10000/);

  // Полностью прозрачный кадр: контраст НЕ выдумывается.
  const allBad = { width: 2, height: 1, data: Buffer.from([0, 0, 0, 0, 0, 0, 0, 254]) };
  const none = rectangleContrast(allBad, { x: 0, y: 0, width: 2, height: 1 }, fg);
  assert.equal(none.minimum, null, "no opaque pixel means no contrast bound");
  assert.equal(none.pixels, 0);
  assert.equal(none.alphaDefects.pixels, 2);
  assert.deepEqual(none.alphaDefects.values, [0, 254]);
  assert.throws(() => assertOpaqueBackground(none), /2 of 2/);

  // Предикат больше не бросает: лестница восстановления достижима.
  const boxes = [{ id: "a", sample: rect, foreground: fg }, { id: "b", sample: rect, foreground: fg }];
  // Поставляемый предикат, а не его копия: копия позволила мутации выжить.
  const { textPaintLeaked } = await import("../scripts/lib/contrast-pixels.mjs");
  const alphaDefective = new Set();
  const leaked = (image, list) => textPaintLeaked(image, list, alphaDefective);
  assert.doesNotThrow(() => leaked(frame([9999]), boxes), "the predicate must not throw");
  assert.deepEqual(alphaDefective, new Set(["a", "b"]), "the defect is recorded, not silently cleared");
  // Полностью прозрачный кадр отсекается по дефекту альфы, а не по минимуму.
  assert.deepEqual(leaked(allBad, [{ id: "c", sample: { x: 0, y: 0, width: 2, height: 1 }, foreground: fg }]), []);
  // Пустая выборка: минимум null, дефектов альфы НЕТ. Без явной проверки
  // null < 1.05 приводится к true и пустой прямоугольник объявляется утечкой.
  const empty = rectangleContrast(frame([]), { x: 0, y: 0, width: 0, height: 0 }, fg);
  assert.equal(empty.minimum, null);
  assert.equal(empty.sampled, 0);
  assert.equal(empty.alphaDefects, null);
  assert.deepEqual(textPaintLeaked(frame([]), [{ id: "d", sample: { x: 0, y: 0, width: 0, height: 0 }, foreground: fg }]), [],
    "an unsampled rectangle is not evidence of surviving text paint");
});

// W39 follow-up (SEXTANT screen #165/7491488537): the three capture paths the
// recovery ladder can meet, named and pinned. Policy they encode: a leak
// triggers the ladder; an alpha defect is recorded and judged on the FINAL
// frame; intermediate captures may be superseded, the final frame is strictly
// alpha=255. This is deliberately NOT "identical per-capture strictness" and
// NOT "alpha>=254 tolerance on the final frame".
test("W39 paths: alpha-only defect, opaque-only leak, mixed boxes", async () => {
  const { rectangleContrast, assertOpaqueBackground, textPaintLeaked } = await import("../scripts/lib/contrast-pixels.mjs");
  const W = 40, H = 20;
  const frame = ({ alpha254 = false, leakBand = false } = {}) => {
    const data = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) { data[i * 4] = 20; data[i * 4 + 1] = 20; data[i * 4 + 2] = 20; data[i * 4 + 3] = 255; }
    if (leakBand) for (let x = 0; x < W; x++) { const i = (5 * W + x) * 4; data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = 255; }
    if (alpha254) data[(15 * W + 10) * 4 + 3] = 254;
    return { width: W, height: H, data };
  };
  const fg = [255, 255, 255, 1];
  // "a" samples the leak band row; "b" samples the row holding the 254 pixel.
  const boxA = { id: "a", sample: { x: 0, y: 4, width: W, height: 3 }, foreground: fg };
  const boxB = { id: "b", sample: { x: 0, y: 14, width: W, height: 3 }, foreground: fg };

  // alpha-only: a defective pixel, no paint leak. The defect is recorded, the
  // leak verdict is withheld (a non-opaque sample cannot prove paint), so the
  // ladder is NOT triggered by this box alone - and the judge still fails.
  {
    const alphaDefective = new Set();
    const leaked = textPaintLeaked(frame({ alpha254: true }), [boxA, boxB], alphaDefective);
    assert.deepEqual(leaked, [], "a defective box never votes 'leak' either way");
    assert.deepEqual(alphaDefective, new Set(["b"]));
    const measured = rectangleContrast(frame({ alpha254: true }), boxB.sample, fg);
    assert.throws(() => assertOpaqueBackground(measured, "alpha-only b"), /alpha values 254/);
  }

  // opaque-only: the paint leaked, the frame is fully opaque. Opacity is not
  // the leak's business: the judge passes and the ladder is what reacts.
  {
    const alphaDefective = new Set();
    const leaked = textPaintLeaked(frame({ leakBand: true }), [boxA, boxB], alphaDefective);
    assert.deepEqual(leaked, ["a"], "the clean-but-leaking box names itself");
    assert.deepEqual(alphaDefective, new Set());
    const measured = rectangleContrast(frame({ leakBand: true }), boxA.sample, fg);
    assert.doesNotThrow(() => assertOpaqueBackground(measured, "opaque-only a"), "a leak is repaired by the ladder, not by the opacity gate");
  }

  // mixed: box a leaks cleanly, box b carries the 254 pixel. Only "a" can
  // trigger the ladder; "b" rides along as recorded evidence and is judged on
  // whatever frame survives. Superseding the anomalous capture is allowed;
  // the final frame must then be strictly opaque.
  {
    const alphaDefective = new Set();
    const anomalous = frame({ alpha254: true, leakBand: true });
    const leaked = textPaintLeaked(anomalous, [boxA, boxB], alphaDefective);
    assert.deepEqual(leaked, ["a"], "one clean leak is enough to reach the ladder");
    assert.deepEqual(alphaDefective, new Set(["b"]), "the defective box is retained as evidence");
    const measured = rectangleContrast(anomalous, boxB.sample, fg);
    assert.throws(() => assertOpaqueBackground(measured, "mixed b before repair"), /alpha values 254/);
    const repaired = frame({});
    assert.deepEqual(textPaintLeaked(repaired, [boxA, boxB], alphaDefective), [], "the repaired final capture shows no paint");
    assert.doesNotThrow(() => assertOpaqueBackground(rectangleContrast(repaired, boxB.sample, fg), "mixed b after repair"),
      "the final frame of a repaired ladder is judged strictly opaque and passes");
  }
});
