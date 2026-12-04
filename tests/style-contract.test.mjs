import { expectedDocument404Log } from "../scripts/lib/browser-audit-exceptions.mjs";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { hasUnprefixedDeclaration } from "../scripts/lib/style-compat.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { readStylesheet } from "../scripts/lib/style-sources.mjs";
import { measureHtmlSize } from "../scripts/lib/html-size.mjs";
import { checkPageCanonical, checkPageIndexability } from "../scripts/lib/page-indexability.mjs";
import { gzipSync } from "node:zlib";

const script = resolve("scripts/style-contract.mjs");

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
  const expected = ["body", "tables", "entry", "production", "reading", "duel", "outline"]
    .map((name) => readFileSync(join(root, `src/styles/article/${name}.css`), "utf8")).join("");
  const rules = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s/g, "");
  assert.equal(rules(surface), rules(expected));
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

// D51: build a native Safari fake whose readiness probe returns a fixed state, so
// the timeout path can be exercised in milliseconds without a real 90 s wait.
async function fakeSafari(state, overrides = {}, extraGlobals = {}) {
  const { safariDesktop } = await import("../scripts/lib/safari-desktop.mjs");
  const { runInNewContext } = await import("node:vm");
  let url = "about:blank";
  const browser = await safariDesktop({
    ci: false, readinessTimeoutMs: 60, readinessPollMs: 5, ...overrides,
    run: async (file, args) => {
      if (file === "defaults") return "1";
      const script = args[1];
      if (script.includes("make new document")) return "321";
      if (script.includes("get version")) return "26.6.1";
      if (script.includes("set URL")) { url = args.at(-1); return ""; }
      if (script.includes("do JavaScript")) {
        return runInNewContext(args[3], {
          location: { href: url }, innerWidth: 320, outerWidth: 960, devicePixelRatio: 3, ...extraGlobals,
          document: { readyState: "complete", fonts: { status: "loaded" }, documentElement: { scrollWidth: 320 }, querySelectorAll: () => [], ...state },
        });
      }
      return "";
    },
  });
  return browser;
}

test("native Safari readiness timeout names the stuck leg instead of only the URL (D51)", async () => {
  const target = "http://127.0.0.1:3213/films/the-truman-show/making";
  // Both stuck legs must be named. The readyState:interactive case is the exact
  // failure the hosted macos-15 runner produced on 65e2871 (run 46809196226):
  // href matched and fonts were loaded, but the load event never fired. The
  // fonts:loading case guards the other leg. Whichever leg sticks, the timeout
  // must carry the whole last-observed probe so the failure is attributable.
  const cases = [
    { state: { fonts: { status: "loading" } }, stuck: /"fonts":"loading"/, settled: /"readyState":"complete"/ },
    { state: { readyState: "interactive" }, stuck: /"readyState":"interactive"/, settled: /"fonts":"loaded"/ },
  ];
  for (const { state, stuck, settled } of cases) {
    const browser = await fakeSafari(state);
    await assert.rejects(browser.goto(target), error => {
      assert.match(error.message, /readiness timed out/);
      assert.ok(error.message.includes(target), "Timeout must still name the URL");
      assert.match(error.message, /last observed/);
      assert.match(error.message, stuck, "Timeout must name the stuck leg");
      assert.match(error.message, settled, "Timeout must also show the legs that did settle");
      return true;
    });
    await browser.close();
  }
});

test("native Safari readiness still requires href AND readyState AND fonts (D51 conjunction not weakened)", async () => {
  const target = "http://127.0.0.1:3213/films";
  // Each single stuck leg must still time out — the conjunction was not relaxed.
  for (const state of [
    { readyState: "interactive" },
    { fonts: { status: "loading" } },
  ]) {
    const browser = await fakeSafari(state);
    await assert.rejects(browser.goto(target), /readiness timed out/);
    await browser.close();
  }
  // href mismatch: the probe reports a different location than the requested URL.
  const { safariDesktop } = await import("../scripts/lib/safari-desktop.mjs");
  const mismatched = await safariDesktop({
    ci: false, readinessTimeoutMs: 60, readinessPollMs: 5,
    run: async (file, args) => {
      if (file === "defaults") return "1";
      const script = args[1];
      if (script.includes("make new document")) return "321";
      if (script.includes("get version")) return "26.6.1";
      if (script.includes("set URL")) return "";
      if (script.includes("do JavaScript")) return JSON.stringify({ href: "http://127.0.0.1:3213/other", readyState: "complete", fonts: "loaded" });
      return "";
    },
  });
  await assert.rejects(mismatched.goto(target), /readiness timed out/);
  await mismatched.close();
  // All three legs agree → resolves without throwing.
  const ok = await fakeSafari({});
  await ok.goto(target);
  await ok.close();
});

test("native Safari readiness deadline stays pinned at 90s and is not overridden in production (D51)", async () => {
  const { SAFARI_READINESS_TIMEOUT_MS, SAFARI_READINESS_POLL_MS } = await import("../scripts/lib/safari-desktop.mjs");
  assert.equal(SAFARI_READINESS_TIMEOUT_MS, 90000, "The 90 s readiness deadline must never be lowered to pass a slow runner");
  assert.equal(SAFARI_READINESS_POLL_MS, 100);
  // The production audit must call safariDesktop() with no deadline override, so
  // the millisecond test seam can never leak into the hosted run.
  const source = readFileSync(resolve("scripts/assistive-audit.mjs"), "utf8");
  assert.match(source, /safariDesktop\(\)/, "Production must use the pinned default deadline");
  assert.ok(!/safariDesktop\(\{[^}]*readiness/.test(source), "Production must not override the readiness deadline");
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
  // Recognising the setup phrase does not replace actual link speech/focus.
  assert.throws(() => validateVoiceOverSkipLink(["web content"], ["generic help"],
    { tag: "A", href: "#main", text: "Перейти к содержимому" }), /must speak the link name/);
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
  let starts = 0, clock = 0; const phrases = ["", "Real desktop speech"];
  const start = async () => { starts++; };
  await assert.rejects(warmVoiceOver({ start }), /CI-only/); assert.equal(starts, 0);
  const receipt = await warmVoiceOver({ ci: true, start, now: () => clock++, pause: async () => {}, read: async () => phrases.shift(), timeout: 10 });
  assert.equal(starts, 1); assert.equal(receipt.lastPhrase, "Real desktop speech");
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
  assert.match(view, /Авторская иллюстрация, не кадр из фильма/);
  assert.doesNotMatch(view, /<figcaption>\{block.caption\}/);
  const outline = readFileSync("src/components/film-article/reading-outline.tsx", "utf8");
  assert.match(outline, /aria-label="Разделы статьи без JavaScript"/);
  assert.match(outline, /href=\{`#\$\{id\}`\}/);
  assert.match(outline, /aria-expanded=\{open\}/);
  assert.match(outline, /hidden=\{!open\}/);
  assert.match(outline, /observer.disconnect/);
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
    return { ready: false, conditions: { documentComplete: true, fontsLoaded: false, hitContained: true,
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
    assert.ok(!JSON.stringify(error.nativeTargetDiagnostics).includes("untrustedPageText"));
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
      // R55 / D69: a composed probe may BIND a helper inside its own body; that
      // binding travels with fn.toString(), so the helper is in reach. Only a
      // reference without a local binding is out of reach in the page.
      if (new RegExp(`(?:const|let|var|function)\\s+${helper}\\b`).test(body)) continue;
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

// A mandatory snap point silently undoes the measurer's partial scroll, so a
// reachable line was reported as "missing owner". The remedy lands on the snap
// position of the aligned child that owns the text — where a reader's own swipe
// settles — instead of disabling snapping. The reader's CSS is never touched.
function snapViewport({ axis, snap, extent, viewport, position = 0, aligned = true, snapPoints = null }) {
  const scroll = axis === "x" ? "scrollLeft" : "scrollTop";
  const style = {};
  const points = snapPoints ?? [0, viewport];
  const child = { parentElement: null, isConnected: true, style: {}, scrollWidth: 0, clientWidth: 0, scrollHeight: 0, clientHeight: 0,
    getBoundingClientRect() {
      const offset = viewport - element[scroll];
      return { left: axis === "x" ? offset : 0, top: axis === "y" ? offset : 0, width: viewport, height: viewport };
    } };
  const element = {
    tagName: "DIV", className: "coverReelTrack", parentElement: null, isConnected: true, style,
    clientLeft: 0, clientTop: 0,
    [axis === "x" ? "scrollWidth" : "scrollHeight"]: extent,
    [axis === "x" ? "clientWidth" : "clientHeight"]: viewport,
    [scroll]: position,
    snapChild: child, snapAligned: aligned,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: viewport, bottom: viewport }),
    // Model the engine: an instant scroll is pulled to the nearest snap point.
    // This is the defect being measured, not a waiver of it.
    scrollTo(options) {
      const asked = axis === "x" ? options.left : options.top;
      const clamped = Math.max(0, Math.min(extent - viewport, asked));
      if ((style.scrollSnapType || snap) === "none") { this[scroll] = clamped; return; }
      this[scroll] = points.reduce((best, point) =>
        Math.abs(point - clamped) < Math.abs(best - clamped) ? point : best, points[0]);
    },
  };
  child.parentElement = element;
  return element;
}

function runReveal(probe, axis, track, line, runInNewContext) {
  const state = { records: [{ element: track.snapChild, range: { getClientRects: () => [line] } }],
    horizontalScroll: new Map(), verticalScroll: new Map() };
  const moves = runInNewContext(`(${probe.toString()})({ s: state, id: 0, line: 0 })`,
    { state, innerHeight: 844, innerWidth: 390, document: { scrollingElement: null, elementFromPoint: () => null },
      getComputedStyle: element => ({
        overflowX: element === track ? "auto" : "visible",
        overflowY: element === track ? "auto" : "visible",
        position: "static",
        scrollSnapType: element === track ? (element.style.scrollSnapType || track.snapType) : "none",
        scrollSnapAlign: element === track.snapChild && track.snapAligned ? "start" : "none" }) });
  return { moves, state };
}

test("a line inside a mandatory snap track is reached at the position a reader would land on", async () => {
  const { revealHorizontalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const track = snapViewport({ axis: "x", snap: "x mandatory", extent: 648, viewport: 346 });
  track.snapType = "x mandatory";
  // The fixture must really snap back, otherwise a pass here proves nothing.
  track.scrollTo({ left: 155, behavior: "instant" });
  assert.equal(track.scrollLeft, 0, "fixture reproduces the mandatory snap-back");

  const line = { left: 400, right: 500, top: 100, bottom: 120, width: 100, height: 20 };
  const { runInNewContext } = await import("node:vm");
  const { moves, state } = runReveal(revealHorizontalScroll, "x", track, line, runInNewContext);
  assert.equal(moves.length, 1, "the upcoming card is reached");
  assert.equal(track.scrollLeft, 346, "it lands on the snap point, not on an offset a reader cannot hold");
  assert.equal(state.horizontalScroll.get(track), 0, "the reader's original position is remembered");
  assert.deepEqual(Object.keys(track.style), [], "the reader's CSS is never modified");
});

test("the vertical axis gets the same remedy, and an unaligned owner stays missing", async () => {
  const { revealVerticalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  // Just past the fold, so the centering scroll is small enough for the nearest
  // snap point to be the origin — that is the spring-back being tested.
  const line = { left: 10, right: 300, top: 285, bottom: 305, width: 290, height: 20 };
  for (const aligned of [true, false]) {
    const track = snapViewport({ axis: "y", snap: "y mandatory", extent: 900, viewport: 300, aligned });
    track.snapType = "y mandatory";
    const { moves } = runReveal(revealVerticalScroll, "y", track, line, runInNewContext);
    if (aligned) {
      assert.equal(moves.length, 1, "an aligned row is reached");
      assert.equal(track.scrollTop, 300);
    } else {
      // No snap-aligned owner: the text stays missing rather than being waived.
      assert.equal(moves.length, 0, "an unaligned owner is not forced into view");
      assert.equal(track.scrollTop, 0);
    }
    assert.deepEqual(Object.keys(track.style), [], "the reader's CSS is never modified");
  }
});

test("a region without snapping is scrolled directly and never restyled", async () => {
  const { revealHorizontalScroll, revealVerticalScroll } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  for (const [probe, axis, line] of [
    [revealHorizontalScroll, "x", { left: 400, right: 500, top: 100, bottom: 120, width: 100, height: 20 }],
    [revealVerticalScroll, "y", { left: 10, right: 300, top: 500, bottom: 520, width: 290, height: 20 }],
  ]) {
    const track = snapViewport({ axis, snap: "none", extent: 900, viewport: 300 });
    track.snapType = "none";
    const { moves } = runReveal(probe, axis, track, line, runInNewContext);
    assert.equal(moves.length, 1, `${axis}: a plain scroller moves to the exact offset`);
    assert.deepEqual(Object.keys(track.style), [], `${axis}: no style is written`);
  }
});


test("the AT scenario deadline names what consumed it, and the wall is never raised (D55)", async () => {
  // R47 / D55. Run 46886256559 (37e3de5) failed with "eight-minute scenario
  // deadline at mobile scene supports row" — the third different phase in three
  // rounds (warm-up R42, /making readiness R44). The scenario's own speech
  // ceilings can exceed the wall by themselves: advanceUntil moves up to 24
  // items at a 20 s speech timeout (480 s) and the rotor walk presses up to 30
  // times (600 s). The phase where the wall lands is therefore not evidence of
  // the consumer. The digest must name the consumer; the wall must stay 480 s.
  const { deadlineDigest, recordPhase } = await import("../scripts/lib/scenario-budget.mjs");
  const phases = [];
  recordPhase(phases, "mobile scene table name: locate named table in VoiceOver rotor", 312004);
  recordPhase(phases, "mobile first scene row", 21000);
  recordPhase(phases, "mobile scene supports row", 147006);
  const digest = deadlineDigest({ deadlineMs: 480000, elapsedMs: 480012, phases });
  assert.match(digest, /480012ms of 480000ms \(100%\)/);
  assert.match(digest, /3 phase\(s\) recorded/);
  // The biggest consumer must be named first, with its share of the wall.
  assert.match(digest, /slowest phases: mobile scene table name: locate named table in VoiceOver rotor 312004ms \(65%\)/);
  assert.ok(digest.indexOf("312004ms") < digest.indexOf("147006ms"), "slowest first");
  assert.ok(digest.length <= 1200, `digest must fit one annotation: ${digest.length}`);
  // Controls: no phases, and invalid entries must not invent a consumer.
  assert.match(deadlineDigest({ deadlineMs: 480000, elapsedMs: 480000, phases: [] }), /none recorded before the deadline/);
  const junk = [];
  recordPhase(junk, "", 10); recordPhase(junk, "x", -5); recordPhase(junk, "y", Number.NaN);
  assert.equal(junk.length, 0, "invalid timings must not be recorded");
  const bounded = deadlineDigest({ deadlineMs: 480000, elapsedMs: 480000,
    phases: Array.from({ length: 40 }, (_, i) => ({ label: `phase-${i}-${"z".repeat(80)}`, ms: 1000 + i })) });
  assert.ok(bounded.length <= 1200, `long phase labels must stay bounded: ${bounded.length}`);

  // Structural: one constant for the timer, the digest and the report; the
  // deadline message carries the digest; the wall is still exactly eight minutes.
  const source = readFileSync("scripts/assistive-audit.mjs", "utf8");
  assert.match(source, /const SCENARIO_DEADLINE_MS = 480000;/, "the eight-minute wall must not be raised");
  assert.equal(/480000/.test(source.replace("const SCENARIO_DEADLINE_MS = 480000;", "")), false,
    "the timer, digest and report must share the one constant");
  assert.match(source, /\}, SCENARIO_DEADLINE_MS\);/);
  assert.match(source, /deadlineDigest\(\{ deadlineMs: SCENARIO_DEADLINE_MS, elapsedMs, phases: phaseTimings \}\)/);
  assert.match(source, /eight-minute scenario deadline at \$\{phase\}\\n\$\{budget\}/);
  assert.match(source, /recordPhase\(phaseTimings, phase, now - phaseStarted\)/);
});

test("native Safari readiness timeout names the holder, not only the stuck leg (D57)", async () => {
  // R48 / D57. Two hosted failures shared one signature — readyState:interactive
  // with fonts loaded — on two different routes: /making (65e2871, run
  // 46809196226) and /films (4c41bcd, run 46893260531). Chromium loaded both in
  // 226-312 ms with zero pending requests, so the product was exonerated twice,
  // but the timeout still could not say WHAT Safari was waiting for. The
  // unfinished-resource payload must name the holder without touching the wall.
  const url = "http://127.0.0.1:3213/films";
  const inFlight = [
    { name: "http://127.0.0.1:3213/_next/static/media/charter-cyrillic.woff2", responseEnd: 0, initiatorType: "css" },
    { name: "http://127.0.0.1:3213/stills/truman-making-wide.avif", responseEnd: 0, initiatorType: "img" },
    { name: "http://127.0.0.1:3213/_next/static/chunks/main.js", responseEnd: 12, initiatorType: "script" },
  ];
  const globalsFor = (entries, images) => ({
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : []) },
    documentImages: images,
  });
  const stuck = {
    readyState: "interactive",
    images: [
      { complete: false, currentSrc: "http://127.0.0.1:3213/stills/truman-making-wide.avif", loading: "eager" },
      { complete: true, currentSrc: "http://127.0.0.1:3213/stills/other.avif", loading: "lazy" },
    ],
  };
  const g = globalsFor(inFlight, stuck.images);
  const browser = await fakeSafari(stuck, {}, { performance: g.performance });
  await assert.rejects(browser.goto(url), error => {
    assert.match(error.message, /readiness timed out/);
    assert.match(error.message, /"readyState":"interactive"/, "the stuck leg must still be named");
    assert.match(error.message, /unfinished \{/, "the holder payload must be present");
    assert.match(error.message, /charter-cyrillic\.woff2/, "the in-flight font must be named");
    assert.match(error.message, /truman-making-wide\.avif/, "the in-flight image must be named");
    assert.match(error.message, /"resourceCount":3/, "finished resources are counted, not listed");
    assert.equal(/main\.js/.test(error.message), false, "a finished resource must not be reported as a holder");
    assert.ok(error.message.length < 1200, `payload must fit one annotation: ${error.message.length}`);
    return true;
  });
  await browser.close();

  // Control: nothing unfinished => the payload must invent no holder.
  const settled = { readyState: "interactive", images: [{ complete: true, currentSrc: "http://x/a.avif", loading: "lazy" }] };
  const clean = await fakeSafari(settled, {}, { performance: { getEntriesByType: () => [{ name: "http://x/a.js", responseEnd: 5, initiatorType: "script" }] } });
  await assert.rejects(clean.goto(url), error => {
    assert.match(error.message, /"resources":\[\]/);
    assert.match(error.message, /"images":\[\]/);
    assert.match(error.message, /"resourceCount":1/);
    return true;
  });
  await clean.close();

  // The wall and the poll interval are a fixed contract and must not move.
  const { SAFARI_READINESS_TIMEOUT_MS, SAFARI_READINESS_POLL_MS } = await import("../scripts/lib/safari-desktop.mjs");
  assert.equal(SAFARI_READINESS_TIMEOUT_MS, 90000);
  assert.equal(SAFARI_READINESS_POLL_MS, 100);
  // The holder probe is read on the failure path only, never inside the poll.
  const source = readFileSync("scripts/lib/safari-desktop.mjs", "utf8");
  const loop = source.slice(source.indexOf("while (Date.now() < deadline)"), source.indexOf("let unfinished;"));
  assert.equal(/read\("pending"\)/.test(loop), false, "the holder probe must not run per poll");
});

test("an audit round is published as one commit while CI cancels in-progress runs (D56)", () => {
  // R48 / D56. Measured on the branch's own runs: the round commit's run was
  // cancelled 27-36 s later by the follow-up delivery-table commit, every round
  // (460d0bc -> fe6e90d 36 s, 3478e4f -> 37e3de5 27 s, 474861f -> 4c41bcd 31 s),
  // while app-shell alone is allowed 40 minutes. The only run that ever completed
  // (c4a3ccc) did so because the next push came hours later. That is why the
  // browser audit, axe and the four reader gates stayed UNKNOWN for seven rounds.
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  const cancels = /cancel-in-progress:\s*true/.test(workflow);
  const agents = readFileSync("AGENTS.md", "utf8");
  if (cancels) {
    assert.match(agents, /Publish an audit round as \*\*one commit, not two\*\*/,
      "while CI cancels in-progress runs, the single-commit publication rule must exist");
    assert.match(agents, /comment edits do not trigger CI/i);
  }
  // Forward-looking: from R48 on, a round report must name exactly one round
  // commit. Two SHAs in that row mean the run was cancelled by a second push.
  const reports = readdirSync("docs/supermax/AUDITS")
    .filter(name => /^OCTANT-ROUND-\d+\.md$/.test(name))
    .filter(name => Number(name.match(/\d+/)[0]) >= 48);
  assert.ok(reports.length > 0, "expected at least the current round report");
  for (const name of reports) {
    const report = readFileSync(`docs/supermax/AUDITS/${name}`, "utf8");
    const row = report.split("\n").find(line => line.startsWith("| Коммит раунда |"));
    assert.ok(row, `${name}: the delivery table must name the round commit`);
    const shas = [...new Set(row.match(/\b[0-9a-f]{7,40}\b/g) ?? [])];
    assert.ok(shas.length <= 1, `${name}: a round must be one commit, found ${shas.join(", ")}`);
  }
});

test("reduced motion is judged by perceptible change, not by animation count (D58)", async () => {
  // R49 / D58. The product honours reduced motion through a selector allowlist,
  // so a new animated element can escape it — but a gate that counts running
  // animations would be wrong in the other direction. Measured on
  // /films/the-truman-show/article?spoilers=full under reduce: two 12 s WAAPI
  // animations on the verdict-core optics, keyframes opacity 0.680034 -> 0.68 and
  // rotate 0.000387deg -> 0deg. Nothing moves. The detector must call that
  // stillness and still catch real motion.
  const { perceptibleMotion, MOTION_THRESHOLDS } = await import("../scripts/lib/motion-contract.mjs");
  const kf = (...frames) => ({ keyframes: frames, iterations: 1, duration: 12000 });

  // The measured settles are stillness.
  assert.equal(perceptibleMotion(kf({ opacity: "0.680034" }, { opacity: "0.68" })).perceptible, false);
  assert.equal(perceptibleMotion(kf({ transform: "rotate(0.000387deg)" }, { transform: "rotate(0deg)" })).perceptible, false);
  // This exact string is the false positive my own first parser produced: it
  // stripped the function name and read the leftover "deg" as unknown syntax.
  const regression = perceptibleMotion(kf({ transform: "rotate(0.0005333deg)" }, { transform: "rotate(0deg)" }));
  assert.equal(regression.perceptible, false, `unit suffix must not read as unknown syntax: ${regression.reasons}`);

  // Real motion must be caught.
  assert.equal(perceptibleMotion(kf({ transform: "translateY(34px)" }, { transform: "translateY(0px)" })).perceptible, true);
  assert.equal(perceptibleMotion(kf({ transform: "rotate(0deg)" }, { transform: "rotate(2.5deg)" })).perceptible, true);
  assert.equal(perceptibleMotion(kf({ opacity: "0.68" }, { opacity: "0.9" })).perceptible, true);
  assert.equal(perceptibleMotion(kf({ transform: "scale(1)" }, { transform: "scale(1.08)" })).perceptible, true);
  assert.equal(perceptibleMotion({ keyframes: [{ opacity: "1" }], iterations: Infinity, duration: 900 }).perceptible, true,
    "an infinite loop violates reduced motion even without a measurable delta");
  // matrix(a b c d e f): translation lives in e/f, rotation/scale in a..d.
  assert.equal(perceptibleMotion(kf({ transform: "matrix(1, 0, 0, 1, 0, 40)" }, { transform: "matrix(1, 0, 0, 1, 0, 0)" })).perceptible, true);
  assert.equal(perceptibleMotion(kf({ transform: "matrix(1, 0.0001, 0, 1, 0, 0)" }, { transform: "matrix(1, 0, 0, 1, 0, 0)" })).perceptible, false);
  // Unknown syntax fails closed instead of being read as stillness.
  assert.equal(perceptibleMotion(kf({ transform: "skewX(12deg)" }, { transform: "skewX(0deg)" })).perceptible, true);
  // Thresholds are strict bounds, not suggestions.
  assert.equal(perceptibleMotion(kf({ transform: `translateY(${MOTION_THRESHOLDS.translatePx}px)` }, { transform: "translateY(0px)" })).perceptible, false);
  assert.equal(perceptibleMotion(kf({ opacity: String(0.68 + MOTION_THRESHOLDS.opacity) }, { opacity: "0.68" })).perceptible, false);

  // The browser audit must keep its positive control: an audit that cannot find
  // planted motion is not evidence of stillness.
  const { verifyMotionControl } = await import("../scripts/lib/motion-contract.mjs");
  // The control logic itself is gated: a source-string check was defeated by
  // `if (false) assert.ok(...)`, which kept the message and dropped the check.
  assert.throws(() => verifyMotionControl([], []), /planted no control animation/);
  assert.throws(() => verifyMotionControl([{}], [{ perceptible: false }]), /failed to detect planted motion/);
  assert.throws(() => verifyMotionControl([{}, {}], [{ perceptible: true }]), /failed to detect planted motion/);
  assert.equal(verifyMotionControl([{}], [{ perceptible: true }]), true);
  const audit = readFileSync("scripts/reduced-motion-audit.mjs", "utf8");
  assert.match(audit, /reducedMotion: "reduce"/);
  assert.match(audit, /data-motion-control/);
  assert.match(audit, /iterations: Infinity/);
  assert.match(audit, /^\s*verifyMotionControl\(control, detected\);$/m,
    "the control must be called unconditionally, not behind a guard");
  assert.match(audit, /process\.exit\(1\)/);
  assert.equal(JSON.parse(readFileSync("package.json", "utf8")).scripts["audit:motion"], "node scripts/reduced-motion-audit.mjs");
});

test("CI can be dispatched without a push, and no job or coverage was traded for it (D59)", () => {
  // R50 / D59. D56 removed the intra-round cancellation, but the cadence between
  // rounds (12-39 min measured on this branch) is still shorter than the longest
  // job: macos-15 AT took 46.5 min in run 46816040951, app-shell 9.7 min before it
  // died at step 17, iOS 21.5 min. So each round's push still cancels the previous
  // run. A dispatch run lands in the ref-based concurrency group rather than the
  // PR group, so it survives later pushes — but GitHub only accepts a dispatch
  // when the trigger exists on the default branch (measured: HTTP 422 for CI,
  // while secret-scan.yml, which has it on main, dispatched successfully).
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  assert.match(workflow, /^  workflow_dispatch:$/m, "CI must be dispatchable without a push");
  assert.match(workflow, /^  pull_request:$/m);
  assert.match(workflow, /^  push:$/m);
  // The group must keep the ref fallback: that is what separates a dispatch run
  // from the PR group and lets it outlive subsequent pushes.
  assert.match(workflow, /group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}/);
  assert.match(workflow, /cancel-in-progress: true/, "the owner's cancellation policy is not changed here");
  // Every job survives the trigger addition — coverage is never traded for access.
  for (const job of ["app-shell", "assistive-desktop", "swift-codeql", "full-codeql", "native-ios", "rendered-contrast"]) {
    assert.match(workflow, new RegExp(`^  ${job}:$`, "m"), `${job} must still exist`);
  }
  // The reader gates and the browser audit stay in the app-shell chain.
  // The chain invokes the scripts directly, not the npm aliases.
  for (const step of ["scripts/deep-link-landing-audit.mjs", "scripts/route-stability-audit.mjs",
    "scripts/reader-handover-audit.mjs", "scripts/spoiler-byte-contract-audit.mjs",
    "npm run test:a11y", "scripts/browser-audit.mjs"]) {
    assert.ok(workflow.includes(step), `${step} must still be wired`);
  }
});

test("the readiness payload says whether load fired at all, not only what is pending (D60)", async () => {
  // R51 / D60. The first live holder payload (dispatch run 46905120054, job
  // 143545104637, /making) came back with resources:[] and images:[] and
  // resourceCount 28 — no unfinished entry was listed, yet readyState stayed
  // interactive. R53 / D65 corrected the reading of that payload: Resource Timing
  // does not enumerate in-flight requests, so an empty list never proved "nothing
  // is pending" — a stalled script or stylesheet looks exactly like this. The
  // `declared`/`recorded`/`suspected` counters below cover that blind spot.
  // The next discriminator is whether
  // the load event fired: navigation.loadEventStart > 0 means it fired and the
  // probe's readyState is stale; 0 means it never fired. navigation.type also
  // exposes a back_forward (bfcache) restore, which does not re-fire load.
  const url = "http://127.0.0.1:3213/films/the-truman-show/making";
  const navEntry = over => ({
    type: "navigate", responseEnd: 120.4, domContentLoadedEventEnd: 340.6,
    loadEventStart: 0, loadEventEnd: 0, ...over,
  });
  const perfWith = nav => ({
    getEntriesByType: kind => (kind === "navigation" ? [nav] : kind === "resource"
      ? [{ name: "http://x/a.js", responseEnd: 9, initiatorType: "script" }] : []),
  });
  const state = { readyState: "interactive", images: [{ complete: true, currentSrc: "http://x/a.avif", loading: "eager" }] };

  // load fired, but the probe still reads interactive.
  const fired = await fakeSafari(state, {}, { performance: perfWith(navEntry({ loadEventStart: 512.7, loadEventEnd: 515.2 })) });
  await assert.rejects(fired.goto(url), error => {
    assert.match(error.message, /"loadFired":true/);
    assert.match(error.message, /"loadEventStart":513/);
    assert.match(error.message, /"loadEventEnd":515/);
    assert.match(error.message, /"type":"navigate"/);
    assert.match(error.message, /"resources":\[\]/, "nothing pending must still be reported as such");
    assert.ok(error.message.length < 1200, `payload must fit one annotation: ${error.message.length}`);
    return true;
  });
  await fired.close();

  // load never fired, and the navigation was a bfcache restore.
  const never = await fakeSafari(state, {}, { performance: perfWith(navEntry({ type: "back_forward" })) });
  await assert.rejects(never.goto(url), error => {
    assert.match(error.message, /"loadFired":false/);
    assert.match(error.message, /"type":"back_forward"/);
    assert.match(error.message, /"loadEventStart":0/);
    return true;
  });
  await never.close();

  // No navigation entry at all must be reported as unknown, never as false.
  const noNav = await fakeSafari(state, {}, { performance: { getEntriesByType: () => [] } });
  await assert.rejects(noNav.goto(url), error => {
    assert.match(error.message, /"loadFired":null/);
    assert.match(error.message, /"navigation":null/);
    return true;
  });
  await noNav.close();

  // The wall, the poll and the failure-path-only rule are unchanged.
  const source = readFileSync("scripts/lib/safari-desktop.mjs", "utf8");
  const loop = source.slice(source.indexOf("while (Date.now() < deadline)"), source.indexOf("let unfinished;"));
  assert.equal(/read\("pending"\)/.test(loop), false);
  const { SAFARI_READINESS_TIMEOUT_MS, SAFARI_READINESS_POLL_MS } = await import("../scripts/lib/safari-desktop.mjs");
  assert.equal(SAFARI_READINESS_TIMEOUT_MS, 90000);
  assert.equal(SAFARI_READINESS_POLL_MS, 100);
});

/* ── R52 / D61–D62: a budget must cover the family, and a gate must be run ── */

test("D62: the long-read budget is the declared one and every page family is classified", async () => {
  const { LONG_READ_BUDGET, ROUTE_CLASSES, classifyRoute } = await import("../scripts/lib/payload-budget.mjs");
  // The three numbers premium-audit.mjs declares, by value. An auditor does not
  // raise a budget to make an overrun disappear.
  assert.deepEqual({ ...LONG_READ_BUDGET }, { utf16CodeUnits: 307200, utf8Bytes: 460800, gzipBytes: 102400 });
  const premium = readFileSync("scripts/premium-audit.mjs", "utf8");
  assert.match(premium, /PE01[\s\S]{0,220}300 \* 1024/);
  assert.match(premium, /PE06[\s\S]{0,220}450 \* 1024/);
  assert.match(premium, /PE07[\s\S]{0,220}100 \* 1024/);

  // Both long-reads carry the budget, not just the article.
  for (const pattern of ["/films/[slug]/article", "/films/[slug]/making"]) {
    assert.equal(classifyRoute(pattern).kind, "long-read");
    assert.deepEqual(classifyRoute(pattern).budget, LONG_READ_BUDGET);
  }
  // A page without a declared limit is measured, and says so.
  assert.equal(classifyRoute("/films").kind, "page");
  assert.equal(classifyRoute("/films").budget, null);

  // Coverage is checked against the source tree, so it holds before a build.
  const families = [];
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        if (entry.name === "page.tsx") families.push(prefix === "" ? "/" : prefix);
        continue;
      }
      walk(join(dir, entry.name), `${prefix}/${entry.name}`);
    }
  };
  walk("src/app", "");
  assert.ok(families.length >= 12, `page families found: ${families.length}`);
  for (const family of families) {
    assert.ok(ROUTE_CLASSES[family], `page family "${family}" has no payload class`);
  }
  // An unknown family is an error, never a silent skip.
  assert.throws(() => classifyRoute("/labs/brand-new-thing"), /Unclassified route family/);
  assert.throws(() => classifyRoute(""), TypeError);
  assert.throws(() => classifyRoute(null), TypeError);
});

test("D62: a payload verdict fails closed — equality passes, one unit over fails, unmeasured never passes", async () => {
  const { evaluatePayload, LONG_READ_BUDGET, PAYLOAD_METRICS } = await import("../scripts/lib/payload-budget.mjs");
  const atLimit = { ...LONG_READ_BUDGET };
  assert.equal(evaluatePayload(atLimit, LONG_READ_BUDGET).verdict, "pass");
  for (const metric of PAYLOAD_METRICS) {
    const over = { ...atLimit, [metric]: atLimit[metric] + 1 };
    const verdict = evaluatePayload(over, LONG_READ_BUDGET);
    assert.equal(verdict.verdict, "fail", `${metric} +1 must fail`);
    assert.deepEqual(verdict.overruns.map((o) => o.metric), [metric]);
    assert.equal(verdict.overruns[0].excess, 1);
  }
  // No declared budget is reported as measured, never as a pass.
  assert.equal(evaluatePayload(atLimit, null).verdict, "measured");
  assert.deepEqual(evaluatePayload(atLimit, null).overruns, []);
  // An unmeasured or partial measurement cannot be judged at all.
  assert.throws(() => evaluatePayload({ utf8Bytes: 1, gzipBytes: 1 }, LONG_READ_BUDGET), /utf16CodeUnits/);
  assert.throws(() => evaluatePayload({ ...atLimit, gzipBytes: Number.NaN }, LONG_READ_BUDGET), /gzipBytes/);
  assert.throws(() => evaluatePayload(null, LONG_READ_BUDGET), TypeError);
  assert.throws(() => evaluatePayload(atLimit, { utf16CodeUnits: 1, utf8Bytes: 1 }), /gzipBytes/);
});

test("D62: route discovery comes from the build and refuses to skip an unknown family", async () => {
  const { discoverRoutes } = await import("../scripts/lib/payload-budget.mjs");
  const appPathRoutes = {
    "/page": "/",
    "/films/[slug]/page": "/films/[slug]",
    "/films/[slug]/article/page": "/films/[slug]/article",
    "/films/[slug]/making/page": "/films/[slug]/making",
    "/_not-found/page": "/_not-found",
    "/robots.txt/route": "/robots.txt",
  };
  const prerenderRoutes = ["/", "/films/published-film/making", "/robots.txt"];
  const plan = discoverRoutes({ appPathRoutes, prerenderRoutes });
  const routes = plan.map((entry) => entry.route);
  // Every published long-read is planned, and the gated tier carries the budget.
  assert.ok(routes.includes("/films/published-film/making"));
  assert.ok(routes.includes("/films/published-film/article?spoilers=full"));
  assert.ok(routes.includes("/films/published-film/article"));
  const gated = plan.find((entry) => entry.route.endsWith("/article?spoilers=full"));
  const ungated = plan.find((entry) => entry.route.endsWith("/article"));
  assert.ok(gated.budget, "the declared tier must carry the budget");
  assert.equal(ungated.budget, null, "an undeclared tier is measured only");
  assert.ok(plan.find((entry) => entry.route === "/films/published-film/making").budget);
  // Internals and non-HTML routes are not documents.
  assert.equal(routes.some((route) => route.startsWith("/_")), false);
  assert.equal(routes.includes("/robots.txt"), false);
  // A draft package has no prerendered making-of page and is excluded by policy.
  assert.equal(routes.some((route) => route.includes("draft")), false);
  // Fail closed: no published slug, missing manifests, or a new page family.
  assert.throws(() => discoverRoutes({ appPathRoutes, prerenderRoutes: ["/"] }), /No published film slug/);
  assert.throws(() => discoverRoutes({ appPathRoutes: null, prerenderRoutes }), TypeError);
  assert.throws(() => discoverRoutes({ appPathRoutes, prerenderRoutes: null }), TypeError);
  assert.throws(() => discoverRoutes({
    appPathRoutes: { ...appPathRoutes, "/labs/new/page": "/labs/new" },
    prerenderRoutes,
  }), /Unclassified route family/);
});

test("D62: document decomposition separates visible markup from the RSC flight payload", async () => {
  const { splitDocument } = await import("../scripts/lib/payload-budget.mjs");
  const markup = "<main><p>видимый текст</p></main>";
  const flight = '<script>self.__next_f.push([1,"тот же текст"])</script>';
  const other = '<script src="/_next/static/chunks/app.js"></script>';
  const split = splitDocument(markup + flight + other);
  assert.equal(split.markupUtf16, markup.length);
  assert.equal(split.flightUtf16, flight.length);
  assert.equal(split.flightShare, Number((flight.length / (markup + flight + other).length).toFixed(4)));
  assert.ok(split.flightShare > 0 && split.flightShare < 1);
  assert.deepEqual(splitDocument(""), { markupUtf16: 0, flightUtf16: 0, flightShare: 0 });
  assert.equal(splitDocument(markup).flightUtf16, 0);
  assert.throws(() => splitDocument(null), TypeError);
});

test("D61: the wiring inventory recognises every declared invocation form", async () => {
  const { wiringInventory, resolveEntrypoints, nodeEntrypoints } = await import("../scripts/lib/audit-wiring.mjs");
  const scripts = {
    test: "node scripts/first.mjs && npm run inner",
    inner: "node scripts/second.mjs",
    "audit:path-form": "node scripts/third.mjs",
    "audit:alias-form": "node scripts/fourth.mjs",
    "audit:via-test": "node scripts/first.mjs",
    "audit:nothing": "echo no entrypoint",
    "audit:cycle": "npm run audit:cycle",
  };
  const workflows = [
    { name: "path.yml", text: "run: node scripts/third.mjs\n" },
    { name: "alias.yml", text: "run: npm run audit:alias-form\n" },
  ];
  const inventory = wiringInventory({ scripts, workflows });
  const by = Object.fromEntries(inventory.map((item) => [item.alias, item]));
  assert.deepEqual(by["audit:path-form"].via, ["path.yml"]);
  assert.deepEqual(by["audit:alias-form"].via, ["alias.yml"]);
  assert.deepEqual(by["audit:via-test"].via, ["npm test"]);
  assert.equal(by["audit:nothing"].wired, false, "an alias with no entrypoint is never wired");
  assert.equal(by["audit:cycle"].wired, false);
  // An alias that only looks referenced is not wired: substring must not match.
  const strict = wiringInventory({ scripts, workflows: [{ name: "w.yml", text: "npm run audit:alias-form-extra\n" }] });
  assert.equal(strict.find((item) => item.alias === "audit:alias-form").wired, false);
  assert.deepEqual(resolveEntrypoints(scripts, "test"), ["scripts/first.mjs", "scripts/second.mjs"]);
  assert.deepEqual(nodeEntrypoints("node scripts/a.mjs && node scripts/a.mjs"), ["scripts/a.mjs"]);
  assert.deepEqual(nodeEntrypoints(null), []);
  assert.throws(() => wiringInventory({ scripts: null, workflows }), TypeError);
  assert.throws(() => wiringInventory({ scripts, workflows: null }), TypeError);

  // The real inventory must describe the real repository, including the audit
  // whose red verdict nothing consumes. The wiring state itself is evidence, not
  // a frozen assertion: the owner may wire it tomorrow.
  const real = wiringInventory({
    scripts: JSON.parse(readFileSync("package.json", "utf8")).scripts,
    workflows: readdirSync(".github/workflows").filter((name) => name.endsWith(".yml"))
      .map((name) => ({ name, text: readFileSync(join(".github/workflows", name), "utf8") })),
  });
  const premium = real.find((item) => item.alias === "audit:premium");
  assert.deepEqual(premium.entrypoints, ["scripts/premium-audit.mjs"]);
  assert.equal(real.find((item) => item.alias === "test:a11y").wired, true);
  assert.equal(real.find((item) => item.alias === "audit:styles").wired, true);
  assert.equal(real.find((item) => item.alias === "audit:payload").wired, false);
});

test("D62: the payload audit exits non-zero on an overrun and never invents a budget", async () => {
  const { createServer } = await import("node:http");
  const { spawn } = await import("node:child_process");
  const source = readFileSync("scripts/payload-budget-audit.mjs", "utf8");
  // Thresholds live in the library; the runner may not restate or relax them.
  assert.equal(/\d+\s*\*\s*1024/.test(source), false, "the audit must not define its own thresholds");
  assert.match(source, /process\.exit\(failures\.length === 0 \? 0 : 1\)/);

  const dir = mkdtempSync(join(tmpdir(), "payload-budget-"));
  const appManifest = join(dir, "app.json");
  const prerenderManifest = join(dir, "prerender.json");
  writeFileSync(appManifest, JSON.stringify({
    "/page": "/",
    "/films/[slug]/article/page": "/films/[slug]/article",
    "/films/[slug]/making/page": "/films/[slug]/making",
  }));
  writeFileSync(prerenderManifest, JSON.stringify({ routes: { "/": {}, "/films/fixture-film/making": {} } }));
  const small = "<main><p>короткий документ</p></main>";
  let making = small;
  const server = createServer((request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(request.url.startsWith("/films/fixture-film/making") ? making : small);
  });
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const base = `http://127.0.0.1:${server.address().port}`;
  const run = (out) => new Promise((resolveRun) => {
    const child = spawn(process.execPath, ["scripts/payload-budget-audit.mjs"], {
      env: { ...process.env, BASE_URL: base, PAYLOAD_APP_MANIFEST: appManifest, PAYLOAD_PRERENDER_MANIFEST: prerenderManifest, PAYLOAD_AUDIT_DIR: out },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let log = "";
    child.stdout.on("data", (chunk) => { log += chunk; });
    child.stderr.on("data", (chunk) => { log += chunk; });
    child.on("close", (code) => resolveRun({ code, log }));
  });

  // A failed assertion must not leave a listening server behind: the runner
  // would never exit. Cleanup is unconditional.
  try {
    // Over the declared budget: the audit must fail and name every metric over.
    // Cyrillic prose crosses the UTF-16 and UTF-8 limits together; gzip stays
    // under because repetition compresses. The expectation is the measurement.
    making = `<main><p>${"длинный текст ".repeat(26000)}</p></main>`;
    const over = await run(join(dir, "over"));
    assert.equal(over.code, 1, over.log);
    const overReport = JSON.parse(readFileSync(join(dir, "over", "results.json"), "utf8"));
    assert.equal(overReport.totals.failures, 1);
    const failed = overReport.routes.find((row) => row.verdict === "fail");
    assert.ok(failed.route.endsWith("/making"));
    assert.deepEqual(failed.overruns.map((o) => o.metric), ["utf16CodeUnits", "utf8Bytes"]);
    for (const overrun of failed.overruns) assert.equal(overrun.excess, overrun.actual - overrun.limit);
    assert.equal(overReport.routes.find((row) => row.route === "/").verdict, "measured");

    // Within budget: green, and an ungated page is still only measured.
    making = small;
    const under = await run(join(dir, "under"));
    assert.equal(under.code, 0, under.log);
    const underReport = JSON.parse(readFileSync(join(dir, "under", "results.json"), "utf8"));
    assert.equal(underReport.totals.failures, 0);
    assert.equal(underReport.routes.find((row) => row.route.endsWith("/making")).verdict, "pass");
    assert.equal(underReport.routes.find((row) => row.route === "/").verdict, "measured");
    assert.ok(underReport.totals.measuredOnly >= 2);
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
    rmSync(dir, { recursive: true, force: true });
  }
});

test("D63: a queued job has no run duration — the API's started_at placeholder is not a pickup", async () => {
  const { jobTiming } = await import("../scripts/lib/scenario-budget.mjs");
  // Verbatim shape from dispatch run 46905120054: app-shell waited 48.8 minutes
  // with zero steps, and the API still filled started_at with created_at.
  const queued = { name: "app-shell", status: "queued", conclusion: null,
    created_at: "2026-12-02T14:39:25Z", started_at: "2026-12-02T14:39:25Z", completed_at: null, steps: [] };
  const now = Date.parse("2026-12-02T15:28:15Z");
  const waited = jobTiming(queued, now);
  assert.equal(waited.pickedUp, false);
  assert.equal(waited.runMs, null, "a job that never ran must not report a run duration");
  assert.equal(waited.steps, 0);
  assert.equal(Math.round(waited.waitMs / 1000), 48 * 60 + 50);
  // The wait keeps growing while the job is still queued.
  assert.ok(jobTiming(queued, now + 60000).waitMs > waited.waitMs);

  const finished = { name: "Full CodeQL (javascript)", status: "completed", conclusion: "success",
    created_at: "2026-12-02T14:39:25Z", started_at: "2026-12-02T15:14:31Z", completed_at: "2026-12-02T15:16:37Z",
    steps: new Array(15).fill({}) };
  const ran = jobTiming(finished, now);
  assert.equal(ran.pickedUp, true);
  assert.equal(ran.waitMs, 35 * 60000 + 6000);
  assert.equal(ran.runMs, 2 * 60000 + 6000);
  assert.equal(ran.conclusion, "success");

  const running = jobTiming({ ...finished, status: "in_progress", conclusion: null, completed_at: null }, now);
  assert.equal(running.pickedUp, true);
  assert.equal(running.runMs, now - Date.parse(finished.started_at));

  assert.throws(() => jobTiming(null), TypeError);
  assert.throws(() => jobTiming({ name: "x" }), /created_at/);
  assert.throws(() => jobTiming({ ...queued, created_at: "not a date" }), /Unparseable/);
});

/* ── R53 / D64–D65: one load diagnostic for both transports, and its blind spot ── */

test("D64: both transports read the same probe and the goto wrapper keeps the original failure", async () => {
  const { LOAD_PROBE_EXPRESSION, LOAD_PROBE_JSON, LOAD_DIAGNOSTIC_LIMIT, formatLoadDiagnostics, gotoWithLoadDiagnostics } =
    await import("../scripts/lib/load-diagnostics.mjs");
  const { safariProbe } = await import("../scripts/lib/safari-desktop.mjs");
  // One source of truth: the Apple Events payload is the same expression.
  assert.equal(safariProbe("pending"), LOAD_PROBE_JSON);
  assert.equal(LOAD_PROBE_JSON, `JSON.stringify(${LOAD_PROBE_EXPRESSION})`);
  assert.equal(LOAD_DIAGNOSTIC_LIMIT, 1200);
  assert.equal(formatLoadDiagnostics(null), "null");
  const long = formatLoadDiagnostics({ blob: "x".repeat(5000) });
  assert.ok(long.length <= LOAD_DIAGNOSTIC_LIMIT, `bounded payload: ${long.length}`);

  // Success path: options pass through untouched, no probe is read, response returned.
  const calls = [];
  const response = { status: () => 200 };
  const healthy = {
    goto: async (url, options) => { calls.push(["goto", url, options]); return response; },
    evaluate: async () => { calls.push(["evaluate"]); return {}; },
  };
  const options = { waitUntil: "load", timeout: 30000 };
  assert.equal(await gotoWithLoadDiagnostics(healthy, "http://x/a", options), response);
  assert.deepEqual(calls, [["goto", "http://x/a", options]]);
  assert.deepEqual(options, { waitUntil: "load", timeout: 30000 }, "the caller's options must not be mutated");

  // Failure path: the original error object, message and frames survive.
  const original = new Error("page.goto: Timeout 30000ms exceeded.");
  const originalFrames = original.stack.split("\n").slice(1).join("\n");
  let thrown;
  const failing = {
    goto: async () => { throw original; },
    evaluate: async (expression) => {
      assert.equal(expression, LOAD_PROBE_EXPRESSION, "the wrapper must read the shared probe");
      return { loadFired: false, suspected: ["scripts"] };
    },
  };
  try { await gotoWithLoadDiagnostics(failing, "http://x/a", { waitUntil: "load" }); }
  catch (error) { thrown = error; }
  assert.equal(thrown, original, "the original error must be rethrown, not replaced");
  assert.match(thrown.message, /Timeout 30000ms exceeded/);
  assert.match(thrown.message, /Navigation diagnostics \(awaited load\)/);
  assert.match(thrown.message, /"loadFired":false/);
  assert.match(thrown.message, /"suspected":\["scripts"\]/);
  assert.ok(thrown.stack.endsWith(originalFrames), "the original frames must survive");

  // A page that cannot be probed reports probeError, never a healthy payload.
  const dead = { goto: async () => { throw new Error("Target closed"); }, evaluate: async () => { throw new Error("Target closed"); } };
  await assert.rejects(gotoWithLoadDiagnostics(dead, "http://x/a", {}), error => {
    assert.match(error.message, /"probeError":"Target closed"/);
    assert.match(error.message, /awaited load/);
    return true;
  });

  // Every navigation in the mobile audit goes through the wrapper.
  const mobile = readFileSync("scripts/mobile-path-audit.mjs", "utf8");
  assert.equal(/\bpage\.goto\(/.test(mobile), false, "a bare page.goto would lose the diagnostic");
  assert.equal(/\bcraftPage\.goto\(/.test(mobile), false);
  assert.equal((mobile.match(/gotoWithLoadDiagnostics\(/g) ?? []).length, 7);
  assert.match(mobile, /import \{ gotoWithLoadDiagnostics, loadBaselineSnapshot \} from "\.\/lib\/load-diagnostics\.mjs"/);
});

test("D65: an empty resource list is not proof — the probe names the suspected holder kind", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  // Modelled on the four planted Chromium 153 controls (R53): a stalled script
  // and a stalled stylesheet both yield resources:[] and images:[], which is the
  // exact shape of the live macOS Safari payload. Resource Timing does not
  // enumerate in-flight requests, so declared-vs-recorded is the discriminator.
  // Both transports serialise the result (Apple Events returns JSON, Playwright
  // structured-clones it), so the fixture round-trips it the same way.
  const probe = ({ entries = [], images = [], scripts = 0, styles = 0, nav = null, supportsModules = true }) => {
    const scriptNodes = Array.isArray(scripts) ? scripts : Array.from({ length: scripts }, (_, index) => ({
      src: `http://x/script-${index}.js`, type: "classic", async: false, defer: false, noModule: false,
    }));
    // R63: the probe now counts recorded stylesheets by URL, so the fixture must
    // give real link nodes with href instead of a bare length.
    const styleNodes = Array.isArray(styles) ? styles : Array.from({ length: styles }, (_, index) => ({
      href: `http://x/style-${index}.css`,
    }));
    return JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
      performance: { getEntriesByType: kind => (kind === "resource" ? entries : kind === "navigation" && nav ? [nav] : []) },
      HTMLScriptElement: { prototype: supportsModules ? { noModule: false } : {} },
      document: {
        images,
        querySelectorAll: selector => selector === "script[src]" ? scriptNodes
          : selector.includes("stylesheet") ? styleNodes
            : new Array(0),
      },
    })));
  };
  const navNever = { type: "navigate", responseEnd: 7, domContentLoadedEventEnd: 0, loadEventStart: 0, loadEventEnd: 0 };

  const stalledScript = probe({ scripts: 1, nav: navNever });
  assert.deepEqual(stalledScript.resources, [], "Resource Timing shows nothing for an in-flight script");
  assert.deepEqual(stalledScript.images, []);
  assert.deepEqual(stalledScript.suspected, ["scripts"], "the holder kind must still be named");
  assert.equal(stalledScript.loadFired, false);
  assert.deepEqual(stalledScript.declared, { scripts: 1, styles: 0, images: 0 });
  assert.deepEqual(stalledScript.recorded, { scripts: 0, styles: 0, images: 0 });
  assert.deepEqual(stalledScript.missingScripts, ["script-0.js"]);

  const stalledStyle = probe({ styles: 1, nav: navNever });
  assert.deepEqual(stalledStyle.suspected, ["styles"]);
  assert.deepEqual(stalledStyle.resources, []);

  const stalledImage = probe({ images: [{ complete: false, currentSrc: "http://x/stall.avif", loading: "auto" }], nav: navNever });
  assert.deepEqual(stalledImage.suspected, ["images"]);
  assert.deepEqual(stalledImage.images, [{ src: "stall.avif", loading: "auto" }]);
  assert.equal(stalledImage.lazyIncomplete, 0);

  // A lazy image does not block load: it must not be blamed for the timeout.
  const lazy = probe({
    images: [{ complete: false, currentSrc: "http://x/lazy.avif", loading: "lazy" }],
    nav: { ...navNever, loadEventStart: 18, loadEventEnd: 18 },
  });
  assert.deepEqual(lazy.images, []);
  assert.equal(lazy.lazyIncomplete, 1);
  assert.deepEqual(lazy.suspected, []);
  assert.equal(lazy.loadFired, true);

  // Balanced: every declared subresource is recorded, so nothing is suspected.
  const healthy = probe({
    scripts: [{ src: "http://x/a.js", type: "classic", async: false, defer: false, noModule: false }],
    styles: [{ href: "http://x/a.css" }],
    images: [{ complete: true, currentSrc: "http://x/a.avif", loading: "eager" }],
    entries: [
      { name: "http://x/a.js", responseEnd: 5, initiatorType: "script" },
      { name: "http://x/a.css", responseEnd: 6, initiatorType: "link" },
      { name: "http://x/a.avif", responseEnd: 7, initiatorType: "img" },
    ],
    nav: { ...navNever, loadEventStart: 20, loadEventEnd: 21 },
  });
  assert.deepEqual(healthy.suspected, []);
  assert.deepEqual(healthy.recorded, { scripts: 1, styles: 1, images: 1 });
  assert.deepEqual(healthy.missingScripts, []);
  assert.equal(healthy.loadFired, true);

  // A stylesheet imported from CSS is recorded as "css". R63: the declared link
  // must also be recorded — the imported file is not a declared <link>, so it
  // cannot stand in for it. The fixture now states both, as a real page does.
  const imported = probe({
    styles: [{ href: "http://x/a.css" }],
    entries: [
      { name: "http://x/a.css", responseEnd: 3, initiatorType: "link" },
      { name: "http://x/b.css", responseEnd: 4, initiatorType: "css" },
    ],
  });
  assert.deepEqual(imported.suspected, []);
  assert.equal(imported.initiatorCounts.css, 1, "the imported sheet is still visible in the breakdown");

  // Unknown stays unknown, and the payload still fits one annotation.
  const noNav = probe({ scripts: 1 });
  assert.equal(noNav.loadFired, null);
  assert.equal(noNav.navigation, null);
  assert.ok(JSON.stringify(stalledScript).length < 1000, `payload must stay bounded: ${JSON.stringify(stalledScript).length}`);
});

test("D66: a load timeout reports exact outstanding and failed blocking requests", async () => {
  const { gotoWithLoadDiagnostics } = await import("../scripts/lib/load-diagnostics.mjs");
  const handlers = new Map();
  const request = (type, url, failure = null) => ({ resourceType: () => type, url: () => url, failure: () => failure });
  const pendingScript = request("script", "http://x/stalled-chunk.js");
  const failedStyle = request("stylesheet", "http://x/failed-theme.css", { errorText: "net::ERR_ABORTED" });
  const missingScript = request("script", "http://x/not-found.js");
  const page = {
    on: (name, callback) => handlers.set(name, callback),
    off: (name, callback) => { if (handlers.get(name) === callback) handlers.delete(name); },
    goto: async () => {
      handlers.get("request")(pendingScript);
      handlers.get("request")(failedStyle);
      handlers.get("requestfailed")(failedStyle);
      handlers.get("request")(missingScript);
      handlers.get("response")({ status: () => 404, request: () => missingScript });
      handlers.get("requestfinished")(missingScript);
      handlers.get("request")(request("fetch", "http://x/non-blocking.json"));
      throw new Error("page.goto: Timeout 30000ms exceeded.");
    },
    evaluate: async () => ({ loadFired: false, missingScripts: ["stalled-chunk.js", "not-found.js"] }),
  };
  let thrown;
  try { await gotoWithLoadDiagnostics(page, "http://x/a", { waitUntil: "load" }); } catch (error) { thrown = error; }
  assert.match(thrown.message, /"pending":\[\{"type":"script","url":"stalled-chunk.js"\}\]/);
  assert.match(thrown.message, /"failed":\[\{"type":"stylesheet","url":"failed-theme.css","error":"net::ERR_ABORTED"\}\]/);
  assert.match(thrown.message, /"nonOk":\[\{"type":"script","url":"not-found.js","status":404\}\]/);
  assert.equal(handlers.size, 0, "all Playwright listeners are removed after the failure");
});

test("D70: script extraction follows HTML raw-text end-tag boundaries", async () => {
  const { extractScripts, stripScripts } = await import("../scripts/lib/html-scan.mjs");
  const { splitDocument } = await import("../scripts/lib/payload-budget.mjs");
  const html = [
    "<main>visible</main>",
    '<SCRIPT type="text/javascript">self.__next_f.push("flight")</SCRIPT\t\n data-probe="1">',
    "<scripture>not a script</scripture>",
    '<script src="app.js" data-note="greater > sign">console.log("ok")</script>',
  ].join("");
  const scripts = extractScripts(html);
  assert.equal(scripts.length, 2);
  assert.match(scripts[0], /^<SCRIPT/);
  assert.match(scripts[0], /<\/SCRIPT\t\n data-probe="1">$/);
  assert.match(scripts[1], /app\.js/);
  assert.equal(stripScripts(html), "<main>visible</main><scripture>not a script</scripture>");
  const split = splitDocument(html);
  assert.equal(split.flightUtf16, scripts[0].length);
  assert.equal(split.markupUtf16, stripScripts(html).length);
});

/* ── R54 / D66–D67: the labs were scanned by nothing, and one row failed AA ── */

test("D66: every lab is discovered and both accessibility scans share one axe contract", async () => {
  const { discoverLabs } = await import("../scripts/lib/lab-routes.mjs");
  const { AXE_TAGS, AXE_RULES, axeScanOptions, CONTRAST_RULE } = await import("../scripts/lib/axe-contract.mjs");
  const routes = discoverLabs();
  // Discovery is from the source tree, so a new lab cannot be silently unscanned.
  const onDisk = readdirSync("src/app/labs", { withFileTypes: true }).filter((entry) => entry.isDirectory())
    .filter((entry) => readdirSync(join("src/app/labs", entry.name)).includes("page.tsx"))
    .map((entry) => `/labs/${entry.name}`).sort();
  assert.deepEqual(routes, onDisk);
  assert.ok(routes.length >= 6, `labs discovered: ${routes.length}`);
  assert.ok(routes.includes("/labs/scene-autopsy"));
  // An empty family is an error, never an empty pass.
  const empty = mkdtempSync(join(tmpdir(), "labs-empty-"));
  try { assert.throws(() => discoverLabs(empty), /refuses to report an empty pass/); }
  finally { rmSync(empty, { recursive: true, force: true }); }
  assert.throws(() => discoverLabs(join(empty, "absent")), /ENODIR|ENOENT/);

  // One contract, read by both audits; the experimental WCAG 2.5.3 rule stays on.
  assert.deepEqual([...AXE_TAGS], ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
  assert.equal(AXE_RULES["label-content-name-mismatch"].enabled, true);
  assert.equal(CONTRAST_RULE, "color-contrast");
  const options = axeScanOptions();
  assert.deepEqual(options.runOnly, { type: "tag", values: [...AXE_TAGS] });
  assert.deepEqual(options.rules, { "label-content-name-mismatch": { enabled: true } });
  options.runOnly.values.push("mutated");
  assert.equal(axeScanOptions().runOnly.values.includes("mutated"), false, "the contract must not be mutable through a returned copy");

  const main = readFileSync("scripts/accessibility-audit.mjs", "utf8");
  const labs = readFileSync("scripts/labs-accessibility-audit.mjs", "utf8");
  for (const source of [main, labs]) {
    assert.match(source, /import \{ axeScanOptions/);
    assert.match(source, /axeScanOptions\(\)/);
    assert.equal(/runOnly: \{ type: "tag", values: \["wcag2a"/.test(source), false, "a scan must not restate the rule selection");
  }
  assert.match(labs, /discoverLabs\(\)/);
  assert.match(labs, /renderedContrast\(page, nodes/);
  assert.match(labs, /process\.exit\(report\.failures\.length === 0 \? 0 : 1\)/);
  // The main audit still scans its own five routes; the labs audit adds coverage
  // rather than replacing it.
  assert.match(main, /const routes = \["\/", "\/films"/);
});

test("D67: the scene-autopsy frame metadata clears AA on the measured media background", async () => {
  const { contrast } = await import("../scripts/lib/contrast-pixels.mjs");
  const css = readFileSync("src/components/labs/scene-autopsy-lab.module.css", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const tokenValue = (name) => {
    const match = new RegExp(`^\\s*--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`, "m").exec(tokens);
    assert.ok(match, `token --${name} must be a literal hex colour`);
    return [1, 3, 5].map((index) => Number.parseInt(match[1].slice(index, index + 2), 16));
  };
  // The worst background pixel measured under this row by the product's own
  // rendered pixel assessment, production build, 1440px (R54, before the fix).
  const measuredBackground = [73, 71, 69];
  const block = /\.frameMeta \{([\s\S]*?)\n\}/.exec(css);
  assert.ok(block, "the .frameMeta rule must exist");
  const declared = /color:\s*var\(--([a-z0-9-]+)\)/.exec(block[1]);
  assert.ok(declared, "the row must declare its own colour: it sits over media, not over the canvas");
  const ratio = contrast(tokenValue(declared[1]), measuredBackground);
  assert.ok(ratio >= 4.5, `--${declared[1]} on the measured media pixel is ${ratio.toFixed(3)}:1, below 4.5:1`);
  // The regression itself: the muted ink the row used to inherit is 4.049:1.
  assert.ok(contrast(tokenValue("ink-3"), measuredBackground) < 4.5);
  assert.equal(Number(contrast(tokenValue("ink-3"), measuredBackground).toFixed(3)), 4.049);
  // The fix stays inside the product's ink scale and below the primary ink.
  assert.ok(["ink-1", "ink-2"].includes(declared[1]), `unexpected token --${declared[1]}`);
  const primary = contrast(tokenValue("ink-1"), measuredBackground);
  assert.ok(ratio <= primary, "metadata must not outrank the primary ink");
});

/* ── R55 / D69: a border in the glyph colour is background paint, not a lost mask ── */

test("D69: background paint explains a text-coloured band, and the rule lives on the Node side", async () => {
  const { foregroundPaintExplained, collectPaintFacts, PAINT_ANCESTOR_LIMIT, samePaintedColor } = await import("../scripts/lib/rendered-contrast.mjs");
  const { runInNewContext } = await import("node:vm");
  const ink = [242, 238, 230, 1];
  const rgba = (value) => { const parts = String(value).match(/[\d.]+/g).map(Number); return [parts[0], parts[1], parts[2], parts[3] ?? 1]; };
  const styleOf = (over = {}) => ({
    backgroundColor: "rgb(3, 3, 3)",
    borderTopColor: "rgb(242, 238, 230)", borderTopWidth: "1px", borderTopStyle: "solid",
    borderRightColor: "rgb(242, 238, 230)", borderRightWidth: "1px", borderRightStyle: "solid",
    borderBottomColor: "rgb(242, 238, 230)", borderBottomWidth: "1px", borderBottomStyle: "solid",
    borderLeftColor: "rgb(242, 238, 230)", borderLeftWidth: "1px", borderLeftStyle: "solid",
    ...over,
  });
  // The collector runs in a page-like context: it must report the border paint,
  // not merely mention it. A source-string assertion would survive `if (false)`.
  // Evaluate the collector's own source in a page-like context: passing the
  // function object would keep its module closure and prove nothing.
  const collect = (chain) => runInNewContext(`(${collectPaintFacts.toString()})(element, rgba, limit)`, {
    rgba, limit: PAINT_ANCESTOR_LIMIT, element: chain[0],
    getComputedStyle: (node) => node.style,
  });
  const link = (styles) => styles.map((style) => ({ style, parentElement: null }))
    .map((node, index, all) => { node.parentElement = all[index + 1] ?? null; return node; });

  const markerChain = link([styleOf(), styleOf({ backgroundColor: "rgba(127, 23, 29, 0.72)" })]);
  const facts = JSON.parse(JSON.stringify(collect(markerChain)));
  assert.equal(facts.length, 2, "every ancestor up to the limit is reported");
  assert.deepEqual(facts[0].background, [3, 3, 3, 1]);
  assert.equal(facts[0].borders.length, 4);
  assert.deepEqual(facts[0].borders[0], { color: ink, width: 1, style: "solid" });
  // The measured case: the marker's own border explains the text-coloured band.
  assert.equal(foregroundPaintExplained(facts, ink), true);

  // A border that is not drawn explains nothing, however equal its colour.
  for (const over of [{ borderTopWidth: "0px" }, { borderTopStyle: "none" }, { borderTopStyle: "hidden" }]) {
    const undrawn = JSON.parse(JSON.stringify(collect(link([styleOf({
      ...over, borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px",
    })]))));
    assert.equal(foregroundPaintExplained(undrawn, ink), false, JSON.stringify(over));
  }
  // Semi-transparent paint composites with what is behind it: not an explanation.
  const translucent = JSON.parse(JSON.stringify(collect(link([styleOf({
    borderTopColor: "rgba(242, 238, 230, 0.5)", borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px",
  })]))));
  assert.equal(foregroundPaintExplained(translucent, ink), false);
  // An opaque background equal to the glyphs still explains the band.
  const sameBackground = JSON.parse(JSON.stringify(collect(link([styleOf({
    backgroundColor: "rgb(242, 238, 230)", borderTopWidth: "0px", borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px",
  })]))));
  assert.equal(foregroundPaintExplained(sameBackground, ink), true);
  // Unrelated paint explains nothing, and an empty fact list is not an explanation.
  const unrelated = JSON.parse(JSON.stringify(collect(link([styleOf({
    borderTopColor: "rgb(99, 23, 27)", borderRightColor: "rgb(99, 23, 27)", borderBottomColor: "rgb(99, 23, 27)", borderLeftColor: "rgb(99, 23, 27)",
  })]))));
  assert.equal(foregroundPaintExplained(unrelated, ink), false);
  assert.equal(foregroundPaintExplained([], ink), false);
  // The ancestor walk is bounded by the exported constant, not by a loose literal.
  assert.equal(PAINT_ANCESTOR_LIMIT, 8);
  assert.equal(collect(link(new Array(20).fill(styleOf()))).length, PAINT_ANCESTOR_LIMIT);
  // The colour tolerance is the existing one and it is a boundary.
  assert.equal(foregroundPaintExplained([{ background: [230, 226, 218, 1], borders: [] }], ink), true);
  assert.equal(foregroundPaintExplained([{ background: [229, 226, 218, 1], borders: [] }], ink), false);
  assert.equal(foregroundPaintExplained([{ background: [230, 226, 218, 1], borders: [] }], ink, 0), false);
  assert.equal(samePaintedColor(ink, ink), true);
  assert.throws(() => foregroundPaintExplained(null, ink), TypeError);
  assert.throws(() => foregroundPaintExplained([], null), TypeError);

  const source = readFileSync("scripts/lib/rendered-contrast.mjs", "utf8");
  const snapshot = source.slice(source.indexOf("export function snapshotTextPaint"), source.indexOf("export function changedTextGeometry"));
  // The page collects facts through the named collector; it decides nothing.
  assert.match(snapshot, /collectPaintFacts\(record\.element, rgba, PAINT_ANCESTOR_LIMIT\)/);
  assert.equal(/backgroundExplainable\s*=/.test(snapshot), false, "the page reports facts; Node decides");
  assert.equal(/samePainted\(/.test(snapshot), false, "the inline colour comparison must not come back");
  // The composed page function must actually bind the collector it calls.
  assert.match(source, /export const pageSnapshot = new Function\("s",/);
  const composed = (await import("../scripts/lib/rendered-contrast.mjs")).pageSnapshot.toString();
  assert.ok(composed.includes(collectPaintFacts.toString()), "the composed probe must bind the real collector, not a stub");
  assert.match(source, /collectPaintFacts = \$\{collectPaintFacts\.toString\(\)\}/);
  assert.match(source, /page\.evaluate\(pageSnapshot, state\)/);
  // Explainability only suppresses the mask-failure flag; it never grants a pass.
  assert.match(source, /box\.backgroundExplainable = foregroundPaintExplained\(box\.paintFacts, box\.foreground\)/);
  // R73 / W39: предикат переехал в contrast-pixels, поэтому счёт ведётся по
  // обоим файлам — назначение и единственное чтение, итого ровно два.
  const pxForCount = readFileSync(new URL("../scripts/lib/contrast-pixels.mjs", import.meta.url), "utf8");
  assert.equal([...source.matchAll(/backgroundExplainable/g)].length
    + [...pxForCount.matchAll(/backgroundExplainable/g)].length, 2);
  // R73 / W39: форма предиката изменена — гейт прозрачности вынесен из него.
  // Намерение контракта сохранено и УСИЛЕНО: explainability по-прежнему гасит
  // только флаг маски, но теперь ещё и проверяется, что он НЕ гасит гейт
  // непрозрачности.
  assert.match(source, /const leaked = \(image, boxes\) => textPaintLeaked\(image, boxes, alphaDefective\);/);
  const pxSource = readFileSync(new URL("../scripts/lib/contrast-pixels.mjs", import.meta.url), "utf8");
  assert.match(pxSource, /if \(box\.issue \|\| box\.backgroundExplainable\) return false;/);
  assert.match(pxSource, /const measured = rectangleContrast\(image, box\.sample, box\.foreground\);/);
  const gate = source.slice(source.indexOf("for (const box of snapshot.boxes) {\n          if (box.issue) continue;\n          assertOpaqueBackground"));
  assert.ok(gate.startsWith("for (const box of snapshot.boxes)"), "the opacity gate is a separate pass");
  assert.ok(!gate.slice(0, 400).includes("backgroundExplainable"),
    "explainability must never suppress the opacity gate");
  assert.match(source, /alphaDefectiveBoxes: \[\.\.\.alphaDefective\]/);
});

// R55 / D70 — the scene-autopsy markers print an index label inside a 1px circle.
// Without centring, the label renders in the top-left corner of the content box
// and the ring crosses the glyphs: measured glyph pixels at 1.101:1 and 1.296:1
// against the required 4.5:1 on the production build at 1440px. The gate is
// class-level (every text-bearing circular marker in every lab module), parsed
// with postcss so a commented-out declaration cannot satisfy it.
test("D70: a labs marker that prints a label inside a bordered circle centres that label", () => {
  const directory = "src/components/labs";
  const declaration = (rule, name) => {
    const node = rule.nodes.find((child) => child.type === "decl" && child.prop === name);
    return node ? node.value.trim() : null;
  };
  const centred = (rule) => {
    const display = declaration(rule, "display");
    if (display === "grid" || display === "inline-grid") return declaration(rule, "place-items") === "center";
    if (display === "flex" || display === "inline-flex") {
      return declaration(rule, "align-items") === "center" && declaration(rule, "justify-content") === "center";
    }
    return false;
  };
  const markers = [];
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".module.css"))) {
    const rules = [];
    postcss.parse(readFileSync(join(directory, file), "utf8")).walkRules((rule) => rules.push(rule));
    const labelled = new Set();
    for (const rule of rules) {
      if (!declaration(rule, "font-size")) continue;
      for (const selector of rule.selectors) {
        const match = selector.match(/^\.([\w-]+)\s+(?:>\s*)?span$/);
        if (match) labelled.add(match[1]);
      }
    }
    for (const rule of rules) {
      if (declaration(rule, "border-radius") !== "50%") continue;
      for (const selector of rule.selectors) {
        const match = selector.match(/^\.([\w-]+)$/);
        if (match && labelled.has(match[1])) markers.push({ file, selector, rule });
      }
    }
  }
  // A scan that finds nothing would pass vacuously; name the measured marker.
  assert.ok(markers.some((marker) => marker.file === "scene-autopsy-lab.module.css" && marker.selector === ".anchor"),
    `the scan must find the measured scene-autopsy marker; found ${JSON.stringify(markers.map((m) => `${m.file}:${m.selector}`))}`);
  for (const marker of markers) {
    assert.ok(centred(marker.rule), `${marker.file} ${marker.selector} must centre its text label on both axes`);
  }
  // The remedy is placement, not a weaker ring: the active marker keeps the
  // measured --ink-1 border and its own fill. Nobody may "fix" D70 by erasing paint.
  const autopsy = [];
  postcss.parse(readFileSync(join(directory, "scene-autopsy-lab.module.css"), "utf8")).walkRules((rule) => autopsy.push(rule));
  const active = autopsy.find((rule) => rule.selectors.includes('.anchor[data-active="true"]'));
  assert.ok(active, "the active marker state is still declared");
  assert.equal(declaration(active, "border-color"), "var(--ink-1)");
  assert.equal(declaration(active, "background"), "rgba(127, 23, 29, 0.72)");
  const base = autopsy.find((rule) => rule.selectors.includes(".anchor"));
  assert.equal(declaration(base, "border"), "1px solid rgba(242, 238, 230, 0.48)");
  assert.equal(declaration(base, "width"), "38px");
  assert.equal(declaration(active, "width"), "48px");
});

// R56 / D71 — the reduced-motion audit measured five routes, only ambient motion,
// and one animation at a time. Three planted controls proved the gaps: an idle
// transition is invisible to ambient sampling; a slow rAF loop travelled 40px
// under `reduce` while 42 registry entries produced ZERO perceptible verdicts.
test("D71: reduced motion is measured across the labs, during interactions, and by cumulative geometry", async () => {
  const { geometryMotion, GEOMETRY_MOTION, verifyGeometryControls, interactionsFor, LAB_INTERACTIONS,
    recordMotionGeometry, plantMotionControls, removeMotionControls } = await import("../scripts/lib/motion-interactions.mjs");
  const { perceptibleMotion } = await import("../scripts/lib/motion-contract.mjs");
  const { discoverLabs } = await import("../scripts/lib/lab-routes.mjs");

  // The measured blind spot, stated deterministically: 20px/s at 60fps is a
  // 0.33px step. Every per-animation verdict says stillness...
  const step = 40 / 120;
  for (let i = 1; i < 120; i++) {
    assert.equal(perceptibleMotion({ keyframes: [{ transform: `translateX(${(i - 1) * step}px)` }, { transform: `translateX(${i * step}px)` }],
      iterations: 1, duration: 0.01 }).perceptible, false, `frame ${i} is below the per-animation threshold`);
  }
  // ...while the same movement, measured as a path, is 40px of travel.
  const path = Array.from({ length: 121 }, (_, i) => [i * step, 0]);
  const slow = geometryMotion(path);
  assert.equal(slow.moves, true);
  assert.ok(Math.abs(slow.travel - 40) < 1e-9, `cumulative travel must be 40px, measured ${slow.travel}`);
  // Positions are quantised to half a pixel, so a 0.33px step does not always
  // produce a new bucket; the path is still far above the three-position floor.
  assert.ok(slow.distinct >= 60, `a 40px path must be a path, measured ${slow.distinct} distinct positions`);
  assert.equal(geometryMotion(Array.from({ length: 41 }, (_, i) => [i, 0])).distinct, 41);

  // An instant reflow is not motion: two positions, no path. This is what a
  // 0.01ms transition looks like under the product's blanket reduce rule.
  assert.equal(geometryMotion([[0, 0], [40, 0]]).moves, false);
  assert.equal(geometryMotion([[0, 0], [40, 0], [40, 0], [40, 0]]).moves, false, "repeated samples of one jump are still one jump");
  assert.equal(geometryMotion([[0, 0], [20, 0], [40, 0]]).moves, true);
  // Bounds are exact, not approximate.
  assert.equal(geometryMotion([[0, 0], [GEOMETRY_MOTION.travelPx / 2, 0], [GEOMETRY_MOTION.travelPx, 0]]).moves, false);
  assert.equal(geometryMotion([[0, 0], [GEOMETRY_MOTION.travelPx / 2, 0], [GEOMETRY_MOTION.travelPx + 0.001, 0]]).moves, true);
  assert.equal(GEOMETRY_MOTION.minDistinctPositions, 3);
  // Diagonal travel is Euclidean, not per-axis.
  assert.equal(geometryMotion([[0, 0], [0.6, 0.6], [0.8, 0.8]]).moves, true);
  // Degenerate input never invents motion, and a wrong type is an error.
  assert.equal(geometryMotion([]).moves, false);
  assert.equal(geometryMotion([[0, 0]]).moves, false);
  assert.equal(geometryMotion([[0, 0], [Number.NaN, 0], [40, 0]]).moves, false);
  assert.throws(() => geometryMotion(null), TypeError);

  // A run whose planted motion went unseen is not evidence of stillness.
  assert.throws(() => verifyGeometryControls([], []), /planted no geometry control/);
  assert.throws(() => verifyGeometryControls(["trigger", "slow"], [{ moves: true }]), /failed to detect planted motion/);
  assert.throws(() => verifyGeometryControls(["trigger", "slow"], [{ moves: true }, { moves: false }]), /failed to detect planted motion/);
  assert.throws(() => verifyGeometryControls(["trigger", "slow"], [undefined, { moves: true }]), /failed to detect planted motion/);
  assert.equal(verifyGeometryControls(["trigger", "slow"], [{ moves: true }, { moves: true }]), true);

  // Coverage: every discovered lab has an interaction plan, and an unknown lab
  // is an error rather than an unmeasured pass.
  const labs = discoverLabs();
  assert.ok(labs.length >= 6, `the lab family is discovered, found ${labs.length}`);
  for (const route of labs) {
    const plan = interactionsFor(route);
    assert.ok(plan.length >= 1, `${route} needs at least one driven control`);
    for (const step of plan) {
      assert.ok(["click", "hover"].includes(step.kind), `${route}: unknown interaction kind ${step.kind}`);
      assert.ok(typeof step.selector === "string" && step.selector.length > 0);
      assert.ok(typeof step.label === "string" && step.label.length > 0);
    }
  }
  assert.throws(() => interactionsFor("/labs/not-a-lab"), /No reduced-motion interaction plan/);
  assert.equal(Object.isFrozen(LAB_INTERACTIONS), true);

  const audit = readFileSync("scripts/reduced-motion-audit.mjs", "utf8");
  // The route family is discovered, not remembered.
  assert.match(audit, /import \{ discoverLabs \} from "\.\/lib\/lab-routes\.mjs";/);
  assert.match(audit, /process\.env\.MOTION_ROUTES \?\? \[MAIN_ROUTES, discoverLabs\(\)\.join\(","\)\]\.join\(","\)/);
  // The interaction phase drives the plan and judges geometry unconditionally.
  assert.match(audit, /route\.startsWith\("\/labs\/"\) \? interactionsFor\(route\)/);
  assert.match(audit, /^\s*verifyGeometryControls\(\["trigger", "slow"\], \[c1\.find\(m => m\.controlKind === "trigger"\), c2\.find\(m => m\.controlKind === "slow"\)\]\);$/m,
    "the geometry control must be verified unconditionally, not behind a guard");
  assert.match(audit, /page\.evaluate\(recordMotionGeometry,/);
  assert.match(audit, /page\.evaluate\(plantMotionControls, \{ travelPx: 40, slowDurationMs: 2000 \}\)/);
  assert.match(audit, /page\.evaluate\(removeMotionControls\)/);
  // Every element the audit plants is excluded from product movers — including
  // the registry control, whose infinite loop otherwise reads as a violation.
  for (const selector of ["[data-motion-control]", "[data-motion-trigger-control]", "[data-motion-slow-control]"]) {
    assert.ok(audit.includes(`"${selector}"`), `${selector} must be recognised as a planted control`);
  }
  // A scroll during the window is re-measured and then fails; it is never
  // compensated, because no single compensation is right for fixed and in-flow boxes.
  const recorder = recordMotionGeometry.toString();
  assert.match(recorder, /tracks\[i\]\.push\(\[box\.left, box\.top\]\)/);
  assert.equal(/scroll0\.x|scrollX - scroll0/.test(recorder.replace(/resolve\(\{ samples: taken, scrolled: \[scrollX - scroll0\.x, scrollY - scroll0\.y\], tracks: out \}\);/, "")), false,
    "positions must not be shifted by the page scroll delta");
  assert.match(audit, /report\.unstable\.push\(\{ route, step: step\.label, scrolled: observed\.scrolled \}\)/);
  assert.match(audit, /report\.violations\.length > 0 \|\| report\.geometryViolations\.length > 0 \|\| report\.unstable\.length > 0/);
  // Execute the recorder in a page-like context. A source regex cannot see a
  // track that lost its control kind: that mutation survived the first version
  // of this gate, and it would break control identification at runtime.
  const { runInNewContext } = await import("node:vm");
  const runRecorder = async (controlSelectors) => {
    // The shim advances the clock when a frame is requested, so the first
    // observed sample must be index 0, not index 1.
    let tick = -1;
    const element = (tag, attrs, path, className = "") => ({
      tagName: tag.toUpperCase(), id: "", className, isConnected: true, parentElement: null,
      getBoundingClientRect: () => {
        const at = path[Math.max(0, Math.min(tick, path.length - 1))];
        return { left: at[0], top: at[1], width: 9, height: 9 };
      },
      matches: (selector) => Object.keys(attrs).some(name => selector === `[${name}]`),
      closest: () => null,
    });
    const elements = [
      element("div", {}, [[0, 0], [20, 0], [40, 0]], "product"),
      element("div", { "data-motion-trigger-control": "true" }, [[0, 200], [20, 200], [40, 200]]),
      element("div", { "data-motion-slow-control": "true" }, [[0, 220], [0.33, 220], [0.66, 220]]),
      element("div", { "data-motion-control": "true" }, [[0, 0], [0, 22], [0, 40]]),
    ];
    const sandbox = {
      document: { querySelectorAll: () => elements },
      getComputedStyle: () => ({ position: "static", display: "block", overflowX: "visible", overflowY: "visible" }),
      scrollX: 0, scrollY: 0, performance: { now: () => tick * 70 },
      requestAnimationFrame: (callback) => { tick += 1; callback(tick * 70); return tick; },
      setTimeout: (callback) => { callback(); return tick; },
    };
    // Cross-realm values are JSON round-tripped: deepEqual on another realm's
    // arrays fails on reference identity, not on structure (the R53 lesson).
    const observation = await runInNewContext(`(${recordMotionGeometry.toString()})(s)`,
      { ...sandbox, s: { samples: 3, intervalMs: 70, controlSelectors } });
    return JSON.parse(JSON.stringify(observation));
  };
  const recorded = await runRecorder(["[data-motion-control]", "[data-motion-trigger-control]", "[data-motion-slow-control]"]);
  assert.equal(recorded.tracks.length, 4);
  const byClass = recorded.tracks.find(track => track.target.endsWith(".product"));
  assert.equal(byClass.control, false);
  assert.equal(byClass.controlKind, null);
  assert.equal(geometryMotion(byClass.positions).moves, true, "a 40px path in three samples is motion");
  assert.deepEqual(recorded.tracks.map(track => track.controlKind), [null, "trigger", "slow", null]);
  assert.deepEqual(recorded.tracks.map(track => track.control), [false, true, true, true]);
  assert.deepEqual(recorded.scrolled, [0, 0]);
  // The registry control loops forever by design; without its selector it reads
  // as a product mover, which is exactly the phantom violation measured in R56.
  const withoutRegistry = await runRecorder(["[data-motion-trigger-control]", "[data-motion-slow-control]"]);
  assert.equal(withoutRegistry.tracks[3].control, false);
  assert.equal(geometryMotion(withoutRegistry.tracks[3].positions).moves, true);

  // The controls themselves must be able to move under the blanket reduce rule.
  const planter = plantMotionControls.toString();
  assert.match(planter, /trigger\.animate\(/, "the trigger control uses WAAPI so CSS !important cannot flatten it");
  assert.match(planter, /requestAnimationFrame\(step\)/, "the slow control is rAF-driven");
  assert.match(removeMotionControls.toString(), /data-motion-trigger-control\],\[data-motion-slow-control\]/);
});

// R56 / D72 — the motion contract claimed the product had no blanket reduce kill.
// Measured on a real control under reduce: transition-duration 1e-05s,
// animation-duration 1e-05s, animation-iteration-count 1, html[data-reduced-motion=true].
test("D72: the product's blanket reduce floor is a measured fact, and the contract states it", () => {
  const css = readFileSync("src/styles/experience.css", "utf8");
  const rules = [];
  postcss.parse(css).walkRules((rule) => rules.push(rule));
  const blanket = rules.filter((rule) => {
    let media = null;
    for (let parent = rule.parent; parent; parent = parent.parent) if (parent.type === "atrule" && /prefers-reduced-motion: reduce/.test(parent.params)) media = parent;
    return media && rule.selectors.includes("*");
  });
  assert.equal(blanket.length, 1, "the blanket reduce rule is declared once");
  const declaration = (name) => blanket[0].nodes.find((node) => node.type === "decl" && node.prop === name);
  assert.equal(declaration("transition-duration").value, "0.01ms");
  assert.equal(declaration("transition-duration").important, true);
  assert.equal(declaration("animation-duration").value, "0.01ms");
  assert.equal(declaration("animation-iteration-count").value, "1");
  // The same floor is applied for the provider's explicit attribute.
  const attributeBlanket = rules.find((rule) => rule.selectors.includes('html[data-reduced-motion="true"] *'));
  assert.ok(attributeBlanket, "the explicit reduced-motion attribute carries the same floor");
  assert.equal(attributeBlanket.nodes.find((node) => node.prop === "transition-duration").value, "0.01ms");
  // The contract must not keep asserting the opposite of what the CSS does.
  const contract = readFileSync("scripts/lib/motion-contract.mjs", "utf8");
  assert.equal(/not a blanket kill/.test(contract), false, "the measured blanket rule contradicts that claim");
  assert.match(contract, /blanket/i);
  assert.match(contract, /0\.01ms/);
});

// R57 / D73 — both reflow gates asked the document whether it scrolls sideways.
// `.appShell` has `overflow: clip`, so the answer was "no" on all 33 measured
// route x width combinations while the WCAG 1.4.12 override was cutting glyphs
// off the screen. The unit of measurement is a text run and every ancestor that
// clips it — not the document, and not only the innermost clipper.
test("D73: text spacing is judged at every clipping ancestor, and the instrument proves it can see", async () => {
  const { TEXT_SPACING, textSpacingOverride, collectSpacingClips, spacingViolations, verifySpacingControls,
    plantSpacingControls, removeSpacingControls, stylesheetIntegrity } = await import("../scripts/lib/text-spacing.mjs");
  const { runInNewContext } = await import("node:vm");

  // The override is the SC 1.4.12 technique, and it must outrank the product's
  // own type scale: a reader's stylesheet wins with !important or not at all.
  assert.deepEqual([...TEXT_SPACING.widths], [1440, 390, 320]);
  assert.equal(TEXT_SPACING.lineHeight, 1.5);
  assert.equal(TEXT_SPACING.letterSpacingEm, 0.12);
  assert.equal(TEXT_SPACING.wordSpacingEm, 0.16);
  assert.equal(TEXT_SPACING.paragraphSpacingEm, 2);
  assert.equal(TEXT_SPACING.tolerancePx, 1);
  assert.equal(Object.isFrozen(TEXT_SPACING), true);
  const override = textSpacingOverride();
  for (const declaration of ["line-height: 1.5 !important", "letter-spacing: 0.12em !important", "word-spacing: 0.16em !important"]) {
    assert.ok(override.includes(declaration), `the override must declare ${declaration}`);
  }
  assert.match(override, /p \{ margin-bottom: 2em !important; \}/);

  // Only unreachable text is a defect, and the tolerance is exact.
  const census = (rows, measured = 10) => ({ measured, rows, documentOverflow: 0, innerWidth: 390 });
  const row = (kind, dx, dy = 0) => ({ kind, dx, dy, target: "p", clipper: "div.appShell", text: "x" });
  assert.equal(spacingViolations(census([row("content", 1)])).length, 0);
  assert.equal(spacingViolations(census([row("content", 1.01)])).length, 1);
  assert.equal(spacingViolations(census([row("content", 0, 1.01)])).length, 1);
  // The 1px screen-reader technique and aria-hidden decoration overflow by
  // design; both were measured on every page before any override was applied.
  assert.equal(spacingViolations(census([row("screenReaderOnly", 649, 23), row("decoration", 48)])).length, 0);
  assert.throws(() => spacingViolations(census([], 0)), /unmeasured page is not a pass/);
  assert.throws(() => spacingViolations(null), TypeError);
  assert.throws(() => spacingViolations({ measured: 3, rows: null }), TypeError);

  // A run that cannot see its own positive control is not evidence of a pass.
  const controls = [
    { control: "clipped", kind: "content", clipperControl: true },
    { control: "sr", kind: "screenReaderOnly" },
    { control: "decoration", kind: "decoration" },
  ];
  assert.equal(verifySpacingControls(controls), true);
  assert.throws(() => verifySpacingControls(controls.slice(1)), /instrument is blind/);
  assert.throws(() => verifySpacingControls([{ ...controls[0], clipperControl: false }, ...controls.slice(1)]), /instrument is blind/);
  assert.throws(() => verifySpacingControls([{ ...controls[0], kind: "decoration" }, ...controls.slice(1)]), /instrument is blind/);
  assert.throws(() => verifySpacingControls(controls.slice(0, 2)), /never measured the planted decoration control/);
  assert.throws(() => verifySpacingControls([controls[0], { control: "sr", kind: "content" }, controls[2]]), /must be classified screenReaderOnly/);
  assert.throws(() => verifySpacingControls([controls[0], controls[1], { control: "decoration", kind: "content" }]), /must be classified decoration/);
  assert.throws(() => verifySpacingControls(null), TypeError);

  // Execute the census against the measured geometry. A source regex cannot see
  // any of the three blind spots this instrument had to close.
  const runCensus = (fixture, viewport = 390) => {
    const style = (over) => ({
      overflowX: "visible", overflowY: "visible", position: "static", display: "block", visibility: "visible",
      clipPath: "none", clip: "auto", transform: "none", filter: "none", perspective: "none",
      backdropFilter: "none", contain: "none", willChange: "auto", ...over,
    });
    const build = (spec, parent, out) => {
      const box = spec.box ?? [0, 0, 0, 0];
      const client = spec.client ?? [0, 0, box[2] - box[0], box[3] - box[1]];
      const attrs = spec.attrs ?? {};
      const node = {
        nodeType: 1, tagName: (spec.tag ?? "div").toUpperCase(), id: spec.id ?? "", className: spec.cls ?? "",
        parentElement: parent, childNodes: [], style: style(spec.style ?? {}),
        getAttribute: (name) => (name in attrs ? attrs[name] : null),
        hasAttribute: (name) => name in attrs,
        getBoundingClientRect: () => ({ left: box[0], top: box[1], right: box[2], bottom: box[3], width: box[2] - box[0], height: box[3] - box[1] }),
        clientLeft: client[0], clientTop: client[1], clientWidth: client[2], clientHeight: client[3],
        scrollWidth: spec.scrollWidth ?? client[2],
        get textContent() { return this.childNodes.map((child) => child.textContent).join(""); },
      };
      if (spec.text) {
        node.childNodes.push({
          nodeType: 3, textContent: spec.text,
          rects: (spec.runs ?? [box]).map((r) => ({ left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] })),
        });
      }
      out.push(node);
      for (const child of spec.children ?? []) node.childNodes.push(build(child, node, out));
      return node;
    };
    const elements = [];
    const root = build(fixture, null, elements);
    const sandbox = {
      innerWidth: viewport,
      getComputedStyle: (node) => node.style,
      document: {
        documentElement: root,
        querySelectorAll: () => elements.filter((node) => node !== root && node.tagName !== "BODY"),
        createRange: () => ({
          node: null,
          selectNodeContents(node) { this.node = node; },
          getClientRects() { return this.node.rects; },
          detach() { this.node = null; },
        }),
      },
    };
    return JSON.parse(JSON.stringify(runInNewContext(`(${collectSpacingClips.toString()})(options)`,
      { ...sandbox, options: { tolerancePx: TEXT_SPACING.tolerancePx } })));
  };

  const shell = (children) => ({
    tag: "html", box: [0, 0, 390, 844], client: [0, 0, 390, 844], scrollWidth: 390,
    children: [{ tag: "body", box: [0, 0, 390, 3000], client: [0, 0, 390, 3000], children: [{
      tag: "div", cls: "appShell", box: [0, 0, 390, 3000], client: [0, 0, 390, 3000],
      style: { overflowX: "clip", overflowY: "clip" }, children,
    }] }],
  });
  // The measured living-frame geometry: a 520px frame inside a 390px viewport.
  const wideFrame = {
    tag: "figure", cls: "frame", box: [19.5, 100, 539.5, 490], client: [0, 0, 520, 390],
    style: { overflowX: "hidden", overflowY: "hidden" },
    children: [{ tag: "span", cls: "frameNote", box: [33, 455, 372, 478], text: "Fixture statement", runs: [[33, 455, 438.92, 478]] }],
  };
  const srOnly = { tag: "span", cls: "visuallyHidden", box: [0, 500, 1, 501], client: [0, 0, 1, 1],
    style: { position: "absolute", overflowX: "clip", overflowY: "clip", clipPath: "inset(50%)" },
    text: "Скрытая подсказка", runs: [[0, 500, 300, 518]] };
  const grain = { tag: "span", cls: "lfGrain", attrs: { "aria-hidden": "true" }, box: [370, 600, 600, 618], text: "grain", runs: [[370, 600, 600, 618]] };
  // The article's table viewport and the six-lenses snap rail scroll: their
  // content is reachable, and reporting it as lost would be a false defect.
  const rail = { tag: "div", cls: "articleTableViewport", box: [16, 700, 374, 780], client: [0, 0, 358, 80],
    style: { overflowX: "auto" }, children: [{ tag: "td", box: [600, 720, 700, 740], text: "59 записей", runs: [[600, 720, 700, 740]] }] };
  const toast = { tag: "div", cls: "toast", box: [300, 800, 500, 830], style: { position: "fixed" }, text: "Toast", runs: [[310, 805, 490, 825]] };
  // Both techniques are usually declared on a WRAPPER, not on the text owner:
  // the product hides a legend inside a fieldset and the lens ring inside an
  // aria-hidden cursor. Checking only the element itself would miss both.
  const srWrapper = { tag: "span", cls: "visuallyHidden", box: [0, 520, 1, 521], client: [0, 0, 1, 1],
    style: { position: "absolute", overflowX: "clip", overflowY: "clip", clipPath: "inset(50%)" },
    children: [{ tag: "span", cls: "srText", box: [0, 520, 420, 538], text: "Линза", runs: [[0, 520, 420, 538]] }] };
  const hiddenCursor = { tag: "div", cls: "lensCursor", attrs: { "aria-hidden": "true" }, box: [300, 540, 700, 560],
    children: [{ tag: "span", cls: "lensLabel", box: [300, 540, 700, 560], text: "MORAL", runs: [[300, 540, 700, 560]] }] };
  const planted = { tag: "div", attrs: { "data-spacing-controls": "true" }, box: [0, 2000, 390, 2000], client: [0, 0, 390, 0],
    style: { position: "relative" }, children: [
      { tag: "div", attrs: { "data-spacing-clip-control": "true" }, box: [350, 1960, 390, 2000], client: [0, 0, 40, 40],
        style: { position: "absolute", overflowX: "hidden", overflowY: "hidden" },
        children: [{ tag: "span", attrs: { "data-spacing-control": "clipped" }, box: [350, 1960, 664, 1980], text: "Planted clipped text", runs: [[350, 1960, 664, 1980]] }] },
      { tag: "span", attrs: { "data-spacing-control": "sr" }, box: [0, 1999, 1, 2000], client: [0, 0, 1, 1],
        style: { position: "absolute", overflowX: "clip", overflowY: "clip", clipPath: "inset(50%)" }, text: "Planted sr", runs: [[0, 1999, 240, 2017]] },
      { tag: "span", attrs: { "data-spacing-control": "decoration", "aria-hidden": "true" }, box: [380, 1980, 600, 2000],
        style: { position: "absolute" }, text: "Planted decoration", runs: [[380, 1980, 600, 2000]] },
    ] };

  const measured = runCensus(shell([wideFrame, srOnly, grain, rail, toast, srWrapper, hiddenCursor, planted]));
  // The document-level number the old gate trusted stays green throughout.
  assert.equal(measured.documentOverflow, 0);
  assert.ok(measured.measured >= 8, `the census must measure the fixture's text owners, measured ${measured.measured}`);
  const note = measured.rows.find((entry) => entry.target === "span.frameNote");
  assert.ok(note, "the caption inside the over-wide frame must be reported");
  assert.equal(note.kind, "content");
  assert.equal(note.clipper, "div.appShell", "the OUTER clip is what cuts it, not the frame's own overflow");
  assert.equal(note.dx, 48.92);
  assert.equal(measured.rows.find((entry) => entry.target === "span.visuallyHidden").kind, "screenReaderOnly");
  assert.equal(measured.rows.find((entry) => entry.target === "span.lfGrain").kind, "decoration");
  assert.equal(measured.rows.find((entry) => entry.target === "span.srText").kind, "screenReaderOnly", "the technique is declared on the wrapper");
  assert.equal(measured.rows.find((entry) => entry.target === "span.lensLabel").kind, "decoration", "aria-hidden is inherited from the cursor");
  assert.equal(measured.rows.some((entry) => entry.target === "td"), false, "a scrollable viewport is reachable, not lost");
  assert.equal(measured.rows.some((entry) => entry.target === "div.toast"), false, "a fixed box escapes an ancestor clip");
  assert.equal(verifySpacingControls(measured.rows), true);
  assert.equal(spacingViolations(measured).length, 2, "the caption and the planted control, nothing else");

  // The same page with the frame pinned to its track: no product violation.
  const pinned = runCensus(shell([{ ...wideFrame, box: [16, 100, 374, 490], client: [0, 0, 358, 390],
    children: [{ tag: "span", cls: "frameNote", box: [33, 455, 300, 478], text: "Fixture statement", runs: [[33, 455, 300, 478]] }] },
  srOnly, grain, rail, toast, srWrapper, hiddenCursor]));
  assert.equal(spacingViolations(pinned).length, 0);

  // A refused stylesheet is a missing layout. Measured: a stale production
  // manifest served a CSS chunk as HTTP 500 text/plain and the lab's layout
  // simply was not there, which read as "no defect".
  const sheet = (href, rules) => ({ href, get cssRules() { if (rules === null) throw new Error("SecurityError"); return { length: rules }; } });
  const integrity = runInNewContext(`(${stylesheetIntegrity.toString()})()`, {
    document: {
      querySelectorAll: () => [{ href: "a.css" }, { href: "b.css" }, { href: "c.css" }, { href: "d.css" }],
      styleSheets: [sheet("a.css", 12), sheet("b.css", 0), sheet("c.css", null)],
    },
  });
  assert.equal(integrity.links, 4);
  assert.equal(integrity.rules, 12);
  assert.deepEqual(JSON.parse(JSON.stringify(integrity.broken)).map((entry) => entry.href), ["b.css", "c.css", "d.css"]);

  // Serialisation: the probes travel to the page as fn.toString(), where module
  // scope does not exist. Both lists are derived from the file, never hand-kept.
  const source = readFileSync("scripts/lib/text-spacing.mjs", "utf8");
  const declared = [...source.matchAll(/^(?:export )?function ([A-Za-z_$][\w$]*)/gm)].map((match) => match[1]);
  const probes = [collectSpacingClips, plantSpacingControls, removeSpacingControls, stylesheetIntegrity];
  for (const probe of probes) {
    const body = probe.toString();
    for (const helper of declared) {
      if (helper === probe.name) continue;
      if (new RegExp(`(?:const|let|var|function)\\s+${helper}\\b`).test(body)) continue;
      assert.ok(!new RegExp(`(?<![\\w$.])${helper}\\s*\\(`).test(body), `${probe.name} must not call module-scope ${helper}`);
    }
  }
  assert.match(removeSpacingControls.toString(), /\[data-spacing-controls\]/);
  assert.match(plantSpacingControls.toString(), /querySelector\("\.appShell"\)/, "the controls must live inside the product's own clip wrapper");

  // The audit drives the whole contract, and an incomplete run is a failure.
  const audit = readFileSync("scripts/text-spacing-audit.mjs", "utf8");
  assert.match(audit, /import \{ discoverRoutes \} from "\.\/lib\/payload-budget\.mjs";/);
  assert.match(audit, /process\.env\.SPACING_WIDTHS \?\? TEXT_SPACING\.widths\.join\(","\)/);
  assert.match(audit, /page\.evaluate\(collectSpacingClips, \{ tolerancePx: TEXT_SPACING\.tolerancePx \}\)/);
  assert.match(audit, /page\.evaluate\(stylesheetIntegrity\)/);
  assert.match(audit, /assert\.equal\(styles\.broken\.length, 0/);
  assert.match(audit, /page\.evaluate\(plantSpacingControls\)/);
  assert.match(audit, /verifySpacingControls\(controlCensus\.rows\)/);
  assert.match(audit, /page\.evaluate\(removeSpacingControls\)/);
  assert.match(audit, /await measure\("baseline"\)/);
  assert.match(audit, /await measure\("textSpacing"\)/);
  assert.match(audit, /styleTag\.evaluate\(\(node\) => node\.remove\(\)\)/, "the override is a measurement, never a shipped style");
  assert.match(audit, /process\.exit\(report\.completed && report\.failures\.length === 0 \? 0 : 1\)/);
  // The product's own reflow assertions are document-level; this audit is the
  // one that names the clipper, and the contract must say so.
  const lib = readFileSync("scripts/lib/text-spacing.mjs", "utf8");
  assert.match(lib, /overflow: clip/);
  assert.match(lib, /documentElement\.scrollWidth <= innerWidth \+ 1/);
});

// R57 / D74 — `aspect-ratio` with a definite `min-height` transfers into the used
// WIDTH. Measured on the production build: the living-frame lab's frame was
// 520px wide at a 390px viewport and at 320px, so `.appShell`'s `overflow: clip`
// cut 149.5px and 216px off its right edge, taking 48.92px of the fixture
// statement's glyphs with it at 320px. styles/home/hero.css already documents
// this trap and its remedy; the gate is class-level over the lab family, parsed
// with postcss and merged per selector so a media-query override is judged with
// the base rule it inherits from.
// R59 / D82 — the owner's W13 direction: tests guard functionality, accessibility,
// security, evidence truth, performance and approved decisions; they are not a
// permanent freeze of typography, spacing or composition. D74 used to demand the
// literal spellings `width: 100%` and `min-width: 0`, which locked the remedy rather
// than the property. The property is: the used inline size is pinned to the track
// and no automatic minimum re-introduces a min-content floor. Any spelling that
// achieves it is accepted; the runtime proof stays `audit:text-spacing`.
const TRACK_FILLING = new Set(["100%", "stretch", "-webkit-fill-available", "-moz-available"]);
const ZERO_LENGTHS = new Set(["0", "0px", "0rem", "0em", "0%", "0ch", "0vw"]);

/** The legibility invariant, shared by the gate and its negative control (D82). */
function assertClearsAA(colorDeclaration, tokenValue, contrast, background, where) {
  const declared = /^var\(--([a-z0-9-]+)\)$/.exec(colorDeclaration ?? "");
  assert.ok(declared, `${where} and must own a literal token colour (got ${colorDeclaration})`);
  const ratio = contrast(tokenValue(declared[1]), background);
  assert.ok(ratio >= 4.5, `${where}: --${declared[1]} is ${ratio.toFixed(3)}:1, below AA`);
  return { token: declared[1], ratio };
}

function assertTrackPinned(declarations, where) {
  const inline = declarations["inline-size"] ?? declarations.width;
  assert.ok(TRACK_FILLING.has(inline), `${where}: aspect-ratio + min-height transfers into the used width; pin the inline size to the track (got ${inline})`);
  const minimum = declarations["min-inline-size"] ?? declarations["min-width"];
  assert.ok(ZERO_LENGTHS.has(minimum), `${where}: an automatic minimum re-introduces the min-content floor (got ${minimum})`);
}

test("D74: a lab frame with an aspect ratio and a minimum height pins its width to the track", () => {
  const labs = readdirSync("src/components/labs").filter((name) => name.endsWith(".module.css"));
  assert.ok(labs.length >= 6, `the lab family is discovered, found ${labs.length}`);
  let pinned = 0;
  for (const name of labs) {
    const path = `src/components/labs/${name}`;
    const merged = new Map();
    postcss.parse(readFileSync(path, "utf8")).walkRules((rule) => {
      for (const selector of rule.selectors) {
        const declarations = merged.get(selector) ?? {};
        for (const node of rule.nodes) if (node.type === "decl") declarations[node.prop] = node.value;
        merged.set(selector, declarations);
      }
    });
    for (const [selector, declarations] of merged) {
      if (!declarations["aspect-ratio"] || !declarations["min-height"] || declarations["min-height"] === "0") continue;
      pinned += 1;
      assertTrackPinned(declarations, `${path} ${selector}`);
    }
  }
  assert.ok(pinned >= 1, "the measured frame must still be governed by this rule");
  // The precedent the remedy came from must keep it too.
  const hero = postcss.parse(readFileSync("src/styles/home/hero.css", "utf8"));
  let precedent = 0;
  hero.walkRules((rule) => {
    const declarations = Object.fromEntries(rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]));
    if (!declarations["aspect-ratio"] || !declarations["min-height"]) return;
    precedent += 1;
    assertTrackPinned(declarations, `hero.css ${rule.selectors.join(", ")}`);
  });
  assert.ok(precedent >= 1, "the hero frame is the documented precedent");
});

// R57 / D75 — a reader's WCAG 1.4.12 spacing raises the min-content width of a
// narrow track. Measured on the production build under the override: the
// methodology heading lost 45.13px at 390px and 37.52px at 320px, the moral-lens
// h1 lost 7.38px at 320px, and the film card's edition line lost 48px at 1440px —
// all cut by `.appShell`. The remedy is a shrinkable track plus breakable words,
// and it is not a narrow-breakpoint concern: the 1440px failure is the proof.
test("D75: every lab intro and the two measured text owners stay breakable under a reader's spacing", async () => {
  const breakable = ["break-word", "anywhere"];
  // The family is the discovered lab routes, not every module in the folder:
  // a sub-component has no intro, and a new lab must be governed the day it lands.
  const { discoverLabs } = await import("../scripts/lib/lab-routes.mjs");
  const labs = discoverLabs().map((route) => `${route.split("/").pop()}-lab.module.css`);
  let intros = 0;
  for (const name of labs) {
    const path = `src/components/labs/${name}`;
    const rules = [];
    postcss.parse(readFileSync(path, "utf8")).walkRules((rule) => rules.push(rule));
    const declarationsOf = (selector) => Object.fromEntries(rules.filter((rule) => rule.selectors.includes(selector))
      .flatMap((rule) => rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value])));
    const intro = declarationsOf(".intro");
    if (intro.display !== "grid") continue;
    intros += 1;
    assert.match(intro["grid-template-columns"] ?? "", /minmax\(\s*0/, `${path}: an auto track is sized to min-content, which the override grows`);
    assert.ok(breakable.includes(intro["overflow-wrap"]), `${path}: a shrinkable track still needs breakable words`);
    assert.equal(declarationsOf(".intro > *")["min-width"], "0", `${path}: grid items must be allowed to shrink`);
  }
  assert.equal(intros, labs.length, "every lab intro is governed, not a remembered subset");

  const methodology = postcss.parse(readFileSync("src/styles/methodology.css", "utf8"));
  let heading = 0;
  methodology.walkRules((rule) => {
    if (!rule.selectors.includes(".methodologyHero h1")) return;
    heading += 1;
    const declarations = Object.fromEntries(rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]));
    assert.ok(breakable.includes(declarations["overflow-wrap"]), "the 12ch measure is the design; a long word must break inside it");
    assert.equal(declarations["max-width"], "12ch", "the measure itself is not the defect and must not be widened");
  });
  assert.equal(heading, 1);

  const analysis = postcss.parse(readFileSync("src/styles/modules/analysis.css", "utf8"));
  let edition = 0;
  analysis.walkRules((rule) => {
    if (!rule.selectors.includes(".filmMethodMeta strong")) return;
    edition += 1;
    // The measured failure was at 1440px: a rule inside a narrow media query
    // cannot govern it, which is exactly how this defect survived.
    for (let parent = rule.parent; parent; parent = parent.parent) {
      assert.notEqual(parent.type, "atrule", "the edition line must break at every width, not only below a breakpoint");
    }
    const declarations = Object.fromEntries(rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]));
    assert.equal(declarations["overflow-wrap"], "anywhere");
  });
  assert.equal(edition, 1);
});

// R57 / D76 — pinning the living-frame width (D74) rescaled the composition under
// the two overlays that print on it. Measured by the product's own rendered pixel
// assessment on the production build at 390px: the caption's worst background
// became rgb(100, 101, 99) and --ink-3 printed at 2.565:1 against the required
// 4.5:1. --ink-2 reaches only 3.414:1 on that pixel, so the remedy is --ink-1.
test("D76: the living-frame overlays clear AA on the media pixel the width fix exposed", async () => {
  const { contrast } = await import("../scripts/lib/contrast-pixels.mjs");
  const css = readFileSync("src/components/labs/living-frame-lab.module.css", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const tokenValue = (name) => {
    const match = new RegExp(`^\\s*--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`, "m").exec(tokens);
    assert.ok(match, `token --${name} must be a literal hex colour`);
    return [1, 3, 5].map((index) => Number.parseInt(match[1].slice(index, index + 2), 16));
  };
  // Cascade-merged per selector: the overlays are declared twice, and the last
  // declaration is the one that paints.
  const effective = new Map();
  postcss.parse(css).walkRules((rule) => {
    for (const selector of rule.selectors) {
      const declarations = effective.get(selector) ?? {};
      for (const node of rule.nodes) if (node.type === "decl") declarations[node.prop] = node.value;
      effective.set(selector, declarations);
    }
  });
  const measuredBackground = [100, 101, 99];
  for (const selector of [".frameMeta", ".frameCaption span"]) {
    // R59 / D82: the token name was a design lock, not the invariant. Any colour
    // that clears AA on the measured pixel is accepted; the measurements below are
    // what make the requirement non-trivial.
    assertClearsAA(effective.get(selector)?.color, tokenValue, contrast, measuredBackground, `${selector} prints over media`);
  }
  // The two measured facts that make the choice necessary rather than cosmetic.
  assert.equal(Number(contrast(tokenValue("ink-3"), measuredBackground).toFixed(3)), 2.565);
  assert.equal(Number(contrast(tokenValue("ink-2"), measuredBackground).toFixed(3)), 3.414);
  assert.ok(contrast(tokenValue("ink-2"), measuredBackground) < 4.5, "the D67 remedy is not enough on this pixel");
  // R59 / D82: the canvas text used to be pinned to `var(--ink-3)` — a design lock.
  // The invariant is that it clears AA on the canvas it actually prints on, so a
  // deliberate recolouring is allowed as long as it stays legible.
  assertClearsAA(effective.get(".ruleGrid article > span")?.color, tokenValue, contrast, tokenValue("surface-canvas"), ".ruleGrid article > span prints on the canvas");
});

// ── D77 (R58): visual acceptance criteria for the two OPEN owner defects ──────────
// The candidate's 58 screenshot sites carry no criterion for either defect, and its
// only CoverReel assertion (study-evidence РЕД.56) checks text, not place or pixels.
// These tests plant both defects and the legitimate look-alikes into synthetic
// crops, so the criterion is proven to separate them before it judges a real head.

const visualLib = resolve("scripts/lib/visual-acceptance.mjs");

/** A near-black crop with a one-device-pixel bottom contour drawn by `paint`. */
function contourImage(width, paint, height = 14) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = 5; data[i * 4 + 1] = 5; data[i * 4 + 2] = 5; data[i * 4 + 3] = 255;
  }
  const y = height - 3;
  for (let x = 0; x < width; x += 1) {
    const colour = paint(x, width);
    if (!colour) continue;
    const index = (width * y + x) * 4;
    data[index] = colour[0]; data[index + 1] = colour[1]; data[index + 2] = colour[2];
  }
  return { width, height, data };
}

const GOLD_BRIGHT = [232, 203, 161];
const GOLD_DIM = [55, 48, 38];

test("D77: a continuous light-gold bottom ring is the affordance, not a defect", async () => {
  const { edgeVerdict } = await import(visualLib);
  const verdict = edgeVerdict(contourImage(860, () => GOLD_BRIGHT));
  assert.equal(verdict.pass, true, verdict.reasons.join("; "));
  assert.equal(verdict.row.bright.runs, 1);
  assert.equal(verdict.row.bright.maxGap, 0);
  assert.equal(verdict.measured, true);
});

test("D77: the owner's broken light-gold bottom stripe is caught at every DPR width", async () => {
  const { edgeVerdict } = await import(visualLib);
  // 60px of gold, 18px hole — the pattern measured on the candidate's hover frame.
  for (const width of [488, 860, 1032, 1720]) {
    const verdict = edgeVerdict(contourImage(width, (x) => (x % 78 < 60 ? GOLD_BRIGHT : null)));
    assert.equal(verdict.pass, false, `width ${width} was not caught`);
    assert.ok(verdict.row.bright.maxGap >= 8);
    assert.ok(verdict.row.bright.runs >= 2);
    assert.equal(verdict.reasons.length, 3, "all three conditions must be reported, not one");
  }
});

test("D77: a dim dithered ring and corner-only ink are not the owner's stripe", async () => {
  const { edgeVerdict } = await import(visualLib);
  const dim = edgeVerdict(contourImage(860, (x) => (x % 3 === 0 ? GOLD_DIM : null)));
  assert.equal(dim.pass, true, "the resting dithered ring must not be reported as a defect");
  assert.equal(dim.row.bright.ink, 0);
  const corners = edgeVerdict(contourImage(860, (x) => (x < 3 || x > 856 ? GOLD_BRIGHT : null)));
  assert.equal(corners.pass, true, "the rounded-corner arcs are intentional");
  assert.ok(corners.row.bright.coverage < 0.05);
});

test("D77: a crop without a contour is unmeasured, never a pass", async () => {
  const { edgeVerdict, cellVerdict } = await import(visualLib);
  const blank = edgeVerdict(contourImage(860, () => null));
  assert.equal(blank.measured, false);
  assert.equal(blank.pass, false, "an empty crop must not be accepted");
  const cell = cellVerdict([{ at: 0, file: "blank.png", image: contourImage(860, () => null) }]);
  assert.equal(cell.verdict, "NOT REVIEWED");
});

test("D77: one bad frame inside a transition fails the whole cell", async () => {
  const { cellVerdict, FRAME_PLAN } = await import(visualLib);
  const clean = contourImage(860, () => GOLD_BRIGHT);
  const broken = contourImage(860, (x) => (x % 78 < 60 ? GOLD_BRIGHT : null));
  const frames = FRAME_PLAN.hover.map((at) => ({ at, file: `f${at}.png`, image: at === 450 ? broken : clean }));
  const cell = cellVerdict(frames);
  assert.equal(cell.verdict, "FAIL");
  assert.equal(cell.failedFrames, 1);
  assert.equal(cell.worst.at, 450);
  assert.equal(cell.persistent, false, "a mid-transition flicker is not a settled defect");
  const settled = cellVerdict(FRAME_PLAN.hover.map((at) => ({ at, file: `f${at}.png`, image: broken })));
  assert.equal(settled.persistent, true);
  assert.equal(settled.failedFrames, FRAME_PLAN.hover.length);
  assert.equal(cellVerdict([]).verdict, "NOT REVIEWED");
});

test("D77: the frame plan samples the crossfade, not one settled frame", async () => {
  const { FRAME_PLAN } = await import(visualLib);
  assert.deepEqual([...FRAME_PLAN.hover], [0, 200, 450, 700, 1000, 1500]);
  assert.ok(FRAME_PLAN.hover.length >= 4, "a single settled frame lets the artifact escape by luck");
  assert.ok(Math.max(...FRAME_PLAN.hover) >= 1000, "the 0.8s video crossfade must be covered");
  assert.ok(FRAME_PLAN.leave.length >= 3 && FRAME_PLAN.normal.length >= 2);
  assert.ok(FRAME_PLAN.crossfade.length >= 4, "the poster-to-loop crossfade is a required cell, not a bonus");
});

test("D77: the ink calibration is the measured one and may not be relaxed", async () => {
  const { EDGE_INK, REQUIRED_CELLS } = await import(visualLib);
  assert.equal(EDGE_INK.brightRed, 90);
  assert.equal(EDGE_INK.brightCoverage, 0.05);
  assert.equal(EDGE_INK.gapPx, 8);
  assert.equal(EDGE_INK.minRuns, 2);
  assert.deepEqual([...REQUIRED_CELLS.deviceScaleFactors], [1, 1.25, 2], "fractional DPR is where the owner's stripe lives");
  assert.deepEqual([...REQUIRED_CELLS.states], ["crossfade", "normal", "hover", "leave"]);
  assert.deepEqual([...REQUIRED_CELLS.widths], [390, 820, 1440]);
});

test("D77: the draft status must sit bottom-right on the published CTA axis", async () => {
  const { captionVerdict } = await import(visualLib);
  const card = { cardLeft: 776.64, cardRight: 1456.64, cardTop: 1024.81, cardBottom: 1309.33 };
  const published = { state: "published", href: "/films/the-truman-show", cardLeft: 80.64, cardRight: 760.64, cardTop: 1024.81, cardBottom: 1309.33, cta: { left: 620, right: 740.64, top: 1278.73, bottom: 1291.73 }, status: { left: 142.19, right: 241.85, top: 1278.73, bottom: 1291.73, parent: "coverReelMeta", text: "Разбор доступен" } };
  const placed = { ...card, state: "draft", href: null, cta: null, status: { left: 1330, right: 1436.64, top: 1278.73, bottom: 1291.73, parent: "coverReelCaption", text: "В разработке" } };
  assert.equal(captionVerdict({ cards: [published, placed] }).pass, true);
  // The measured candidate: same text, same data-state, wrong place.
  const mislaid = { ...placed, status: { left: 838.19, right: 937.84, top: 1278.73, bottom: 1291.73, parent: "coverReelMeta", text: "В разработке" } };
  const verdict = captionVerdict({ cards: [published, mislaid] });
  assert.equal(verdict.pass, false);
  assert.ok(verdict.failures.some((line) => /left meta row/.test(line)));
  assert.ok(verdict.failures.some((line) => /off by 498\.80px/.test(line)));
});

test("D77: a draft card may not gain a link, a CTA or a missing status", async () => {
  const { captionVerdict } = await import(visualLib);
  const published = { state: "published", href: "/films/x", cardLeft: 0, cardRight: 680, cardTop: 0, cardBottom: 284, cta: { left: 540, right: 660, top: 250, bottom: 263 }, status: null };
  const draft = { state: "draft", href: null, cta: null, cardLeft: 700, cardRight: 1380, cardTop: 0, cardBottom: 284, status: { left: 1250, right: 1360, top: 250, bottom: 263, parent: "coverReelCaption", text: "В разработке" } };
  assert.equal(captionVerdict({ cards: [published, draft] }).pass, true);
  assert.equal(captionVerdict({ cards: [published, { ...draft, href: "/films/y" }] }).pass, false);
  assert.equal(captionVerdict({ cards: [published, { ...draft, cta: { left: 1, right: 2, top: 3, bottom: 4 } }] }).pass, false);
  assert.equal(captionVerdict({ cards: [published, { ...draft, status: null }] }).pass, false);
  assert.equal(captionVerdict({ cards: [published] }).pass, false, "an absent draft card is not a pass");
  assert.throws(() => captionVerdict({ cards: [] }), /absent surface is not a pass/);
});

test("D77: coverage counts verdicts, not files", async () => {
  const { coverageVerdict, REQUIRED_CELLS } = await import(visualLib);
  const all = [];
  for (const width of REQUIRED_CELLS.widths) {
    for (const deviceScaleFactor of REQUIRED_CELLS.deviceScaleFactors) {
      for (const state of REQUIRED_CELLS.states) all.push({ width, deviceScaleFactor, state, verdict: "PASS" });
    }
  }
  assert.equal(coverageVerdict(all).pass, true);
  assert.equal(coverageVerdict(all).required, 36);
  assert.equal(coverageVerdict(all.slice(1)).pass, false, "a missing cell fails");
  assert.equal(coverageVerdict(all.slice(1)).missing.length, 1);
  const unreviewed = all.map((cell, index) => (index === 4 ? { ...cell, verdict: "NOT REVIEWED" } : cell));
  assert.equal(coverageVerdict(unreviewed).pass, false, "captured without a verdict is not reviewed");
  assert.equal(coverageVerdict(unreviewed).unreviewed.length, 1);
  const noVerdict = all.map((cell, index) => (index === 4 ? { width: cell.width, deviceScaleFactor: cell.deviceScaleFactor, state: cell.state } : cell));
  assert.equal(coverageVerdict(noVerdict).unreviewed.length, 1);
  const failed = all.map((cell, index) => (index === 4 ? { ...cell, verdict: "FAIL" } : cell));
  assert.equal(coverageVerdict(failed).failed.length, 1);
  assert.equal(coverageVerdict(failed).pass, false);
});

test("D77: the visual audit is an instrument, not a product edit, and is not wired into CI", async () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(pkg.scripts["audit:visual"], "node scripts/visual-acceptance-audit.mjs");
  const { wiringInventory } = await import("../scripts/lib/audit-wiring.mjs");
  const workflows = readdirSync(".github/workflows").filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
    .map((name) => ({ name, text: readFileSync(join(".github/workflows", name), "utf8") }));
  const inventory = wiringInventory({ scripts: pkg.scripts, workflows });
  const visual = inventory.find((item) => item.alias === "audit:visual");
  assert.ok(visual, "the instrument must appear in the wiring inventory");
  assert.equal(visual.wired, false, "CI wiring is the owner's decision (#146), not the auditor's");
  const source = readFileSync("scripts/visual-acceptance-audit.mjs", "utf8");
  assert.ok(!/writeFileSync\([^)]*src\//.test(source), "the audit must not write product sources");
  assert.ok(source.includes("NOT REVIEWED"), "an absent surface must be reported, not passed");
  assert.ok(source.includes("VISUAL_MEASURED_REVISION"), "the measured head must be recorded separately from the instrument head");
});

// ── D81/D82 (R59): the instrument fix and the unlocked gates, with controls ───────

test("D81: the flight split reads the same script tags the markup split removes", async () => {
  const { splitDocument } = await import("../scripts/lib/payload-budget.mjs");
  const { stripScripts } = await import("../scripts/lib/html-scan.mjs");
  const flight = 'self.__next_f.push([1,"prose"])';
  // Measured before the fix: upper and mixed case gave flightUtf16 0 while the
  // markup side correctly excluded the same bytes — the share read as zero.
  for (const [open, close] of [["<script>", "</script>"], ["<SCRIPT>", "</SCRIPT>"], ["<Script>", "</Script >"], ["<script >", "</script\n>"]]) {
    const html = `<p>видимый</p>${open}${flight}${close}`;
    const split = splitDocument(html);
    assert.equal(split.markupUtf16, stripScripts(html).length, `${open}: the two sides must agree on what is markup`);
    assert.ok(split.flightUtf16 > 0, `${open}: the flight payload was not counted`);
    assert.ok(split.flightShare > 0, `${open}: a document that is mostly flight must not read as zero`);
  }
  // A script that is not flight stays out of the flight count.
  const other = splitDocument('<p>x</p><SCRIPT>var a = 1;</SCRIPT>');
  assert.equal(other.flightUtf16, 0);
  assert.throws(() => splitDocument(null), TypeError);
});

test("D82: the track invariant accepts another spelling and still refuses the defect", () => {
  // Legitimate alternatives a designer may choose — the property holds.
  assertTrackPinned({ width: "100%", "min-width": "0" }, "current remedy");
  assertTrackPinned({ "inline-size": "100%", "min-inline-size": "0px" }, "logical properties");
  assertTrackPinned({ width: "stretch", "min-width": "0rem" }, "stretch keyword");
  assertTrackPinned({ width: "-webkit-fill-available", "min-width": "0%" }, "fill-available");
  // The measured defect must still be refused.
  assert.throws(() => assertTrackPinned({ width: "auto", "min-width": "0" }, "auto width"), /pin the inline size/);
  assert.throws(() => assertTrackPinned({ "min-width": "0" }, "no width at all"), /pin the inline size/);
  assert.throws(() => assertTrackPinned({ width: "100%", "min-width": "auto" }, "automatic minimum"), /min-content floor/);
  assert.throws(() => assertTrackPinned({ width: "100%" }, "no minimum at all"), /min-content floor/);
  assert.throws(() => assertTrackPinned({ width: "50%", "min-width": "0" }, "half track"), /pin the inline size/);
});

test("D82: the legibility invariant accepts another token and still refuses a low-contrast one", async () => {
  const { contrast } = await import("../scripts/lib/contrast-pixels.mjs");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const tokenValue = (name) => {
    const match = new RegExp(`^\\s*--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`, "m").exec(tokens);
    assert.ok(match, `token --${name} must be a literal hex colour`);
    return [1, 3, 5].map((index) => Number.parseInt(match[1].slice(index, index + 2), 16));
  };
  const media = [100, 101, 99];
  // The current choice and a different token with the same measured legibility.
  assert.equal(assertClearsAA("var(--ink-1)", tokenValue, contrast, media, "overlay").token, "ink-1");
  assert.equal(assertClearsAA("var(--focus-color)", tokenValue, contrast, media, "overlay").token, "focus-color");
  // The two measured refusals: this is what makes the invariant non-trivial.
  assert.throws(() => assertClearsAA("var(--ink-2)", tokenValue, contrast, media, "overlay"), /below AA/);
  assert.throws(() => assertClearsAA("var(--ink-3)", tokenValue, contrast, media, "overlay"), /below AA/);
  assert.throws(() => assertClearsAA("#f2eee6", tokenValue, contrast, media, "overlay"), /literal token colour/);
  // The canvas is a different surface: the same token that fails on media passes here.
  const canvas = tokenValue("surface-canvas");
  assert.ok(assertClearsAA("var(--ink-3)", tokenValue, contrast, canvas, "canvas text").ratio >= 4.5);
});

test("D82: no visual-baseline audit is wired into CI, so design is not frozen by a gate", async () => {
  const { wiringInventory } = await import("../scripts/lib/audit-wiring.mjs");
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const workflows = readdirSync(".github/workflows").filter((name) => /\.ya?ml$/.test(name))
    .map((name) => ({ name, text: readFileSync(join(".github/workflows", name), "utf8") }));
  const inventory = wiringInventory({ scripts: pkg.scripts, workflows });
  const parity = inventory.find((item) => item.alias === "audit:style-parity");
  assert.ok(parity, "the visual fingerprint audit must exist");
  assert.equal(parity.wired, false, "a visual baseline is the owner's sign, not a CI freeze (W13)");
  const source = readFileSync("scripts/style-fingerprint.mjs", "utf8");
  assert.match(source, /--write/, "an intentional redesign must be able to record a new baseline");
  assert.match(source, /revision/, "a baseline must carry provenance so a mismatch is attributable");
});

test("D83: the reel status resolver reads both DOM spellings and the audit uses it", async () => {
  const { REEL_STATUS_SELECTOR } = await import(visualLib);
  assert.match(REEL_STATUS_SELECTOR, /\.coverReelStatus\b/, "the integrated right-slot status must be resolved");
  assert.match(REEL_STATUS_SELECTOR, /\.coverReelAvailability\b/, "the historical left-row status must still be resolved");
  const audit = readFileSync("scripts/visual-acceptance-audit.mjs", "utf8");
  // The collector and the positive control must both take the selector as an
  // argument: a page-side function cannot close over Node scope.
  assert.match(audit, /const captionFacts = \(statusSelector\) =>/, "the collector takes the selector");
  assert.match(audit, /const plantCaptionSlot = \(statusSelector\) =>/, "the control takes the selector");
  assert.equal((audit.match(/page\.evaluate\(captionFacts, REEL_STATUS_SELECTOR\)/g) ?? []).length, 2);
  assert.match(audit, /page\.evaluate\(plantCaptionSlot, REEL_STATUS_SELECTOR\)/);
  assert.ok(!/card\.querySelector\("\.coverReelAvailability"\)/.test(audit), "no single-spelling collector survives");
  // The draft is found by the absence of a link, not by an attribute the
  // integrated DOM no longer emits.
  assert.match(audit, /hasNot: page\.locator\("a\.coverReelLink"\)/);
  assert.ok(!/has: page\.locator\('\[data-state="draft"\]'\)/.test(audit), "the stale draft locator is gone");
});

test("D83: a status without data-state is still judged, and its absence still fails", async () => {
  const { captionVerdict } = await import(visualLib);
  const published = { state: "published", href: "/films/x", cardLeft: 80.64, cardRight: 760.64, cardTop: 1024.81, cardBottom: 1309.33, cta: { left: 620, right: 740.64, top: 1278.73, bottom: 1291.73 }, status: null };
  // The integrated shape: span.coverReelStatus inside the caption, no data-state.
  const draft = { state: "draft", href: null, cta: null, cardLeft: 776.64, cardRight: 1456.64, cardTop: 1024.81, cardBottom: 1309.33, status: { left: 1330, right: 1436.64, top: 1278.73, bottom: 1291.73, parent: "coverReelCaption", text: "В разработке" } };
  assert.equal(captionVerdict({ cards: [published, draft] }).pass, true);
  // A resolver that found nothing must not turn into a pass.
  const blind = captionVerdict({ cards: [published, { ...draft, status: null }] });
  assert.equal(blind.pass, false);
  assert.ok(blind.failures.some((line) => /carries no status at all/.test(line)));
  // The old left-row placement is still refused with the same measured offset.
  const old = captionVerdict({ cards: [published, { ...draft, status: { left: 838.19, right: 937.84, top: 1278.73, bottom: 1291.73, parent: "coverReelMeta", text: "В разработке" } }] });
  assert.equal(old.pass, false);
  assert.ok(old.failures.some((line) => /left meta row/.test(line)));
});

test("D83: a padded pill on the CTA row passes, a lifted or mislaid one still fails", async () => {
  const { captionVerdict } = await import(visualLib);
  const published = { state: "published", href: "/films/x", cardLeft: 21.84, cardRight: 333.52, cardTop: 379.19, cardBottom: 593.45, cta: { left: 192.83, right: 320.72, top: 566.27, bottom: 582.27 }, status: null };
  // Measured at 9bd677f, 390px: the pill is taller than the CTA text, bottoms equal.
  const pill = { state: "draft", href: null, cta: null, cardLeft: 349.52, cardRight: 661.19, cardTop: 379.19, cardBottom: 593.45, status: { left: 538.30, right: 648.39, top: 559.20, bottom: 582.27, parent: "coverReelCaption", text: "В разработке" } };
  assert.equal(captionVerdict({ cards: [published, pill] }).pass, true, "the integrated placement is accepted");
  // Lifted off the row by 20px: still refused, with the measured offset.
  const lifted = { ...pill, status: { ...pill.status, top: pill.status.top - 20, bottom: pill.status.bottom - 20 } };
  const verdict = captionVerdict({ cards: [published, lifted] });
  assert.equal(verdict.pass, false);
  assert.ok(verdict.failures.some((line) => /off by 20\.00px/.test(line)), verdict.failures.join("; "));
  // A one-pixel drift inside the tolerance is accepted; three pixels is not.
  assert.equal(captionVerdict({ cards: [published, { ...pill, status: { ...pill.status, bottom: pill.status.bottom - 1 } }] }).pass, true);
  assert.equal(captionVerdict({ cards: [published, { ...pill, status: { ...pill.status, bottom: pill.status.bottom - 3 } }] }).pass, false);
  // The horizontal axis is untouched by this correction.
  const sideways = { ...pill, status: { ...pill.status, left: 400, right: 500 } };
  assert.ok(captionVerdict({ cards: [published, sideways] }).failures.some((line) => /CTA axis/.test(line)));
});

// ── D86 (R61): критерий утечки на первой растровой строке ЗА пределами карты ─────

/** Синтетический RGBA-срез: строки внутри карты тёмные, снаружи — заданные. */
function leakCrop(width, height, rows) {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const colour = rows[y] ?? [3, 8, 14];
    for (let x = 0; x < width; x += 1) {
      const index = (width * y + x) << 2;
      data[index] = colour[0]; data[index + 1] = colour[1]; data[index + 2] = colour[2]; data[index + 3] = 255;
    }
  }
  return { width, height, data };
}

test("D86: the first raster row outside is pinned by geometry, not searched for", async () => {
  const { firstRasterRowOutside } = await import(visualLib);
  assert.equal(firstRasterRowOutside(600, 590, 1), 10);
  assert.equal(firstRasterRowOutside(600, 590, 1.25), 13);
  assert.equal(firstRasterRowOutside(600, 590, 2), 20);
  // A fractional edge rounds up: the row that still contains the edge is inside.
  assert.equal(firstRasterRowOutside(595.09, 591, 1.25), 6);
  assert.equal(firstRasterRowOutside(591, 591, 1.25), 0);
  assert.throws(() => firstRasterRowOutside(580, 590, 1.25), /edge is not captured/);
  assert.throws(() => firstRasterRowOutside(600, 590, 0), /positive device scale factor/);
  assert.throws(() => firstRasterRowOutside(Number.NaN, 590, 1), /Finite CSS coordinates/);
});

test("D86: a one-raster-row leak outside the card fails while the rows inside stay clean", async () => {
  const { leakVerdict, leakRowStats, cellVerdict } = await import(visualLib);
  const width = 100;
  const firstOutside = 13;
  // Замерено на продукте: три строки внутри — 0 насыщенных, первая снаружи — сотни.
  const clean = leakCrop(width, 18, {});
  const cleanVerdict = leakVerdict(clean, firstOutside);
  assert.equal(cleanVerdict.measured, true);
  assert.equal(cleanVerdict.pass, true);
  assert.equal(cleanVerdict.leak.saturated, 0);
  assert.equal(cleanVerdict.positionControl.saturated, 0);

  // Калибровка: (90,77,69) — разброс 21, ниже порога 24, поэтому НЕ считается
  // насыщенным; берём пиксель постера с разбросом 60, как в измеренной строке.
  const dimWarm = leakCrop(width, 18, { [firstOutside]: [90, 77, 69] });
  assert.equal(leakVerdict(dimWarm, firstOutside).pass, true, "a dim warm row below the threshold is not the artifact");
  const leaky = leakCrop(width, 18, { [firstOutside]: [120, 90, 60] });
  const leakyVerdict = leakVerdict(leaky, firstOutside);
  assert.equal(leakyVerdict.pass, false);
  assert.equal(leakyVerdict.leak.saturated, width);
  assert.equal(leakyVerdict.positionControl.saturated, 0, "the artifact is one raster row thick");
  assert.match(leakyVerdict.reasons[0], /100 saturated pixels on the first row outside/);
  // Строки внутри чистые — прежний критерий по тёплой строке этого не видит.
  for (const y of [firstOutside - 3, firstOutside - 2, firstOutside - 1]) {
    assert.equal(leakRowStats(leaky, y).saturated, 0);
  }
  // Ячейка обязана упасть, даже если кольцевой критерий считает кадр чистым.
  const cell = cellVerdict([{ at: 0, file: "x.png", image: leaky, firstOutsideRow: firstOutside }]);
  assert.equal(cell.verdict, "FAIL");
  assert.equal(cell.frames[0].leak.saturated, width);
  const cleanCell = cellVerdict([{ at: 0, file: "x.png", image: clean, firstOutsideRow: firstOutside }]);
  assert.equal(cleanCell.frames[0].leak.saturated, 0);

  // Двухстрочная утечка: контроль положения тоже обязан ругаться.
  const thick = leakCrop(width, 18, { [firstOutside]: [120, 90, 60], [firstOutside + 1]: [120, 90, 60] });
  const thickVerdict = leakVerdict(thick, firstOutside);
  assert.equal(thickVerdict.pass, false);
  assert.ok(thickVerdict.reasons.some((line) => /thicker than one row/.test(line)));

  // Срез, не содержащий строку снаружи, — НЕ ИЗМЕРЕНО, а не «чисто».
  const short = leakCrop(width, firstOutside + 1, {});
  const unmeasured = leakVerdict(short, firstOutside + 5);
  assert.equal(unmeasured.measured, false);
  assert.equal(unmeasured.pass, false);
  assert.match(unmeasured.reasons[0], /unmeasured, never a pass/);
  assert.throws(() => leakVerdict(clean, -1), /non-negative integer row/);
  assert.throws(() => leakRowStats(clean, 99), /outside the image/);
});

test("D86: the audit pins the leak row and the criterion cannot be satisfied by a warm row inside", async () => {
  const { EDGE_LEAK } = await import(visualLib);
  assert.equal(EDGE_LEAK.maxSaturated, 0, "the target is zero saturated pixels, not a raised allowance");
  assert.equal(EDGE_LEAK.saturationDelta, 24);
  const audit = readFileSync("scripts/visual-acceptance-audit.mjs", "utf8");
  assert.match(audit, /firstRasterRowOutside\(box\.y \+ box\.height, clipTop, deviceScaleFactor\)/);
  assert.match(audit, /const clipTop = Math\.max\(0, Math\.floor\(box\.y \+ box\.height\) - 10\)/);
  // D86b: the geometry must come from the link, which lifts on hover, not from the
  // list item, whose layout box does not move.
  assert.match(audit, /const box = await card\.locator\("\.coverReelLink"\)\.boundingBox\(\)/);
  const lib = readFileSync("scripts/lib/visual-acceptance.mjs", "utf8");
  assert.match(lib, /Number\.isInteger\(frame\.firstOutsideRow\) \? leakVerdict/);
  assert.match(lib, /const pass = edge\.pass && \(!leak \|\| leak\.pass\)/);
});

// ── D88 (R62): голое :has() без страховки для старого движка ─────────────────────

test("D88: a bare :has() rule is reported, a guarded one is not", async () => {
  const { hasSupportGaps, supportGuardReport } = await import("../scripts/lib/css-support-guard.mjs");
  const bare = ".track:has(.card:focus-visible) { padding-inline: 5px; }";
  const gaps = hasSupportGaps(bare, "x.css");
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].focusCritical, true);
  assert.equal(gaps[0].selector, ".track:has(.card:focus-visible)");
  assert.equal(gaps[0].line, 1);

  const guarded = "@supports selector(:has(*)) { .track:has(.card:focus-visible) { padding-inline: 5px; } }";
  assert.deepEqual(hasSupportGaps(guarded, "x.css"), [], "a guarded rule is not a gap");
  const negated = "@supports not selector(:has(*)) { .track:focus-within { padding-inline: 5px; } }";
  assert.deepEqual(hasSupportGaps(negated, "x.css"), [], "the fallback block itself is not a gap");

  // Сам предикат запроса поддержки — не использование селектора.
  assert.deepEqual(hasSupportGaps("@supports selector(:has(*)) { .a { color: red; } }", "x.css"), []);

  // Декоративное использование отделяется от фокусного, чтобы не раздувать отчёт.
  const decorative = hasSupportGaps(".label:has(input:checked) { background: gold; }", "x.css");
  assert.equal(decorative.length, 1);
  assert.equal(decorative[0].focusCritical, false);

  // Номера строк обязаны переживать многострочный комментарий.
  const commented = "/* одна\nдве\nтри */\n.track:has(.card:focus-visible) { padding: 0; }";
  assert.equal(hasSupportGaps(commented, "x.css")[0].line, 4);
  // Комментарий перед правилом не должен затекать в селектор.
  assert.equal(hasSupportGaps("/* хвост */ .track:has(.card:focus-visible) { padding: 0; }", "x.css")[0].selector, ".track:has(.card:focus-visible)");

  const report = supportGuardReport([{ file: "a.css", css: bare }, { file: "b.css", css: guarded }, { file: "c.css", css: ".label:has(input:checked){}" }]);
  assert.equal(report.files, 3);
  assert.equal(report.gaps, 2);
  assert.equal(report.focusCritical.length, 1);
  assert.equal(report.decorative.length, 1);
  assert.throws(() => hasSupportGaps(null), TypeError);
  assert.throws(() => supportGuardReport("nope"), TypeError);
});

test("D88: the reel focus gutter is the measured gap, and the repo already has the fallback convention", async () => {
  const { hasSupportGaps } = await import("../scripts/lib/css-support-guard.mjs");
  // Форма правила из интегрированной головы: жёлоб — единственное, что держит
  // кольцо внутри обрезающего трека. Без :has() оно обрезано на 5.00 px.
  const reel = ".coverReelTrack:has(.coverReelLink:focus-visible) { margin-inline:-5px; padding-inline:5px; scroll-padding-inline:5px; }";
  const gap = hasSupportGaps(reel, "src/styles/home/cover-reel.css")[0];
  assert.equal(gap.focusCritical, true);
  // Конвенция самого репозитория: явная страховка для движка без :has().
  const convention = readFileSync("scripts/lib/css-support-guard.mjs", "utf8");
  assert.match(convention, /@supports not selector\(:has\(\*\)\)/);
  const guardedReel = `@supports not selector(:has(*)) { .coverReelTrack:focus-within { margin-inline:-5px; padding-inline:5px; } }\n${reel}`;
  // Страховка не отменяет самого факта, что новое правило голое: она закрывает
  // только старый движок, поэтому детектор по-прежнему сообщает о правиле.
  assert.equal(hasSupportGaps(guardedReel, "x.css").length, 1);
});

// ── W21 (R63): прибор нагрузки не обвиняет здоровую страницу ───────────────────

test("W21: nomodule and preloaded scripts no longer fabricate a suspected holder", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const nav = { type: "navigate", responseEnd: 7, domContentLoadedEventEnd: 10, loadEventStart: 20, loadEventEnd: 21 };
  // R70 / W34: держатель нагрузки существует только пока load не наступил.
  // Положительные контроли ниже используют состояние «load ещё не наступил» —
  // иначе утверждение «зависший скрипт назван» лишено предмета. Отрицательные
  // контроли остаются на наступившем load, как и были.
  const pendingNav = { type: "navigate", responseEnd: 7, domContentLoadedEventEnd: 10, loadEventStart: 0, loadEventEnd: 0 };
  const probe = ({ scripts, styles = [], entries, navigation = nav }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    HTMLScriptElement: { prototype: { noModule: false } },
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    performance: { getEntriesByType: (kind) => (kind === "resource" ? entries : kind === "navigation" ? [navigation] : []) },
    document: { images: [], querySelectorAll: (s) => (s === "script[src]" ? scripts : s.includes("stylesheet") ? styles : []) },
  })));

  // Замерено на продукте: nomodule-скрипт объявлен, но никогда не запрашивается.
  const withNoModule = probe({
    scripts: [
      { src: "http://x/a.js", noModule: false },
      { src: "http://x/legacy.js", noModule: true },
    ],
    entries: [{ name: "http://x/a.js", responseEnd: 5, initiatorType: "script" }],
  });
  assert.deepEqual(withNoModule.suspected, [], "a never-fetched nomodule script is not a holder");
  assert.equal(withNoModule.declared.scripts, 1);
  assert.equal(withNoModule.noModuleSkipped, 1, "the exclusion is reported, not silent");
  assert.deepEqual(withNoModule.missingScripts, []);

  // Замерено: предзагруженный скрипт записан как initiatorType link.
  const preloaded = probe({
    scripts: [{ src: "http://x/a.js", noModule: false }, { src: "http://x/pre.js", noModule: false }],
    entries: [
      { name: "http://x/a.js", responseEnd: 5, initiatorType: "script" },
      { name: "http://x/pre.js", responseEnd: 6, initiatorType: "link" },
    ],
  });
  assert.deepEqual(preloaded.suspected, [], "a preloaded script is recorded, just under another initiator");
  assert.equal(preloaded.recorded.scripts, 2);
  assert.equal(preloaded.initiatorCounts.script, 1, "the old reading stays available");

  // Положительный контроль: действительно зависший скрипт по-прежнему назван.
  const stalled = probe({
    scripts: [{ src: "http://x/a.js", noModule: false }, { src: "http://x/stuck.js", noModule: false }],
    entries: [{ name: "http://x/a.js", responseEnd: 5, initiatorType: "script" }],
    navigation: pendingNav,
  });
  assert.deepEqual(stalled.suspected, ["scripts"]);
  assert.deepEqual(stalled.missingScripts, ["stuck.js"]);

  // Положительный контроль: зависшая таблица стилей больше не маскируется
  // посторонними записями link (прежнее правило считало все link и css).
  const stalledStyle = probe({
    scripts: [],
    styles: [{ href: "http://x/theme.css" }],
    entries: [
      { name: "http://x/font.woff2", responseEnd: 3, initiatorType: "css" },
      { name: "http://x/icon.svg", responseEnd: 4, initiatorType: "link" },
    ],
    navigation: pendingNav,
  });
  assert.deepEqual(stalledStyle.suspected, ["styles"], "unrelated link entries must not hide a stalled stylesheet");

  // Движок без поддержки модулей запрашивает nomodule — там он остаётся в счёте.
  const legacy = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    HTMLScriptElement: { prototype: {} },
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    performance: { getEntriesByType: (kind) => (kind === "navigation" ? [pendingNav] : []) },
    document: { images: [], querySelectorAll: (s) => (s === "script[src]" ? [{ src: "http://x/legacy.js", noModule: true }] : []) },
  })));
  assert.equal(legacy.declared.scripts, 1, "an engine without modules does fetch nomodule");
  assert.equal(legacy.noModuleSkipped, 0);
  assert.deepEqual(legacy.suspected, ["scripts"]);
});

test("W21: a finished script resource is never named as a holder (D57 kept)", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const result = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: (kind) => (kind === "resource" ? [
      { name: "http://x/main.js", responseEnd: 12, initiatorType: "script" },
      { name: "http://x/stuck.js", responseEnd: 0, initiatorType: "script" },
    ] : []) },
    document: { images: [], querySelectorAll: () => [] },
  })));
  assert.deepEqual(result.scriptResources, ["stuck.js"]);
  assert.ok(!result.scriptResources.includes("main.js"));
});

test("W21: the payload split uses the shared scanner, and both divergences are pinned", async () => {
  const { extractScripts, stripScripts } = await import("../scripts/lib/html-scan.mjs");
  const { splitDocument } = await import("../scripts/lib/payload-budget.mjs");
  const source = readFileSync("scripts/lib/payload-budget.mjs", "utf8");
  assert.ok(!/<script\\b/.test(source), "no regular-expression tag filter in the payload split");
  const { retiredScriptScan: retired } = await import("../scripts/lib/retired-script-scan.mjs");
  const same = [
    '<p>a</p><script>self.__next_f.push(1,"x")</script><p>b</p>',
    '<SCRIPT>self.__next_f.push(1,"x")</SCRIPT>',
    '<script async="">self.__next_f.push(1,"x")</script>',
    '<script>self.__next_f.push(1,"x")</script >',
    '<script>self.__next_f.push(1,"a</script>b")</script>',
    '<script>self.__next_f.push(1,"a")</script><script>self.__next_f.push(1,"b")</script>',
    "<p>plain</p>",
  ];
  for (const html of same) {
    assert.deepEqual(extractScripts(html), retired(html), `scanner diverged: ${html}`);
    assert.equal(splitDocument(html).flightUtf16, retired(html).filter((s) => s.includes("self.__next_f.push")).join("").length);
  }
  // Два намеренных расхождения с прежней регуляркой — закреплены, а не спрятаны.
  const unterminated = '<p>a</p><script>self.__next_f.push(1,"x")';
  assert.equal(retired(unterminated).length, 0);
  assert.equal(extractScripts(unterminated).length, 1, "the shared scanner keeps the trailing raw text");
  const closingWithAttribute = '<script>self.__next_f.push(1,"x")</script foo>';
  assert.equal(retired(closingWithAttribute).length, 0);
  assert.equal(extractScripts(closingWithAttribute).length, 1);
  // Обе стороны используют один сканер, поэтому двойного счёта нет.
  for (const html of [...same, unterminated, closingWithAttribute]) {
    const split = splitDocument(html);
    assert.ok(split.markupUtf16 + split.flightUtf16 <= html.length);
    assert.equal(split.markupUtf16, stripScripts(html).length);
  }
});

test("W21: evidence probes never create a predictable file in a shared temp directory", () => {
  const offenders = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { walk(path); continue; }
      if (!path.endsWith(".mjs")) continue;
      const text = readFileSync(path, "utf8");
      if (/writeFileSync\(\s*"\/tmp\//.test(text)) offenders.push(`${path}: hardcoded /tmp write`);
      if (/const out = "\/tmp\//.test(text)) offenders.push(`${path}: hardcoded /tmp output directory`);
    }
  };
  walk("docs/supermax/AUDITS/evidence");
  assert.deepEqual(offenders, [], "probes must use mkdtempSync (the repo convention since round 20)");
});

/* ── R68 / W27: a recorded-but-cancelled request is still a load holder ── */

test("W27: a cancelled stylesheet is named even when declared equals recorded", async () => {
  const { nameLoadHolders } = await import("../scripts/lib/load-diagnostics.mjs");
  // The exact payload CI run 47011653915 reported for mobile-webkit at 5ddfbe2:
  // every declared subresource was recorded, load never fired, and the hint said
  // nothing was suspected while a stylesheet load had been cancelled.
  const ci = {
    network: { pending: [], failed: [{ type: "stylesheet", url: "3sc2qf8kb0emd.css", error: "Load request cancelled" }], nonOk: [] },
    declared: { scripts: 13, styles: 3, images: 0 },
    recorded: { scripts: 13, styles: 3, images: 0 },
    suspected: [], loadFired: false,
    navigation: { type: "navigate", responseEnd: 210, domContentLoaded: 251, loadEventStart: 0, loadEventEnd: 0 },
  };
  const named = nameLoadHolders(ci);
  assert.deepEqual(named.countSuspected, [], "the count reading is preserved, not overwritten");
  assert.deepEqual(named.suspected, ["styles"], "a cancelled stylesheet holds the load event");
  assert.equal(named.holders.length, 1);
  assert.equal(named.holders[0].url, "3sc2qf8kb0emd.css");
  assert.equal(named.holders[0].error, "Load request cancelled");
  assert.equal(named.holders[0].state, "failed");

  // Healthy page: nothing failed, nothing pending, so the hint stays empty.
  const healthy = nameLoadHolders({ network: { pending: [], failed: [], nonOk: [] }, suspected: [], loadFired: true });
  assert.deepEqual(healthy.suspected, []);
  assert.deepEqual(healthy.holders, []);

  // Outstanding and non-OK blocking requests are holders too.
  assert.deepEqual(nameLoadHolders({ network: { pending: [{ type: "script", url: "stuck.js" }] }, suspected: [] }).suspected, ["scripts"]);
  assert.deepEqual(nameLoadHolders({ network: { nonOk: [{ type: "script", url: "gone.js", status: 404 }] }, suspected: [] }).suspected, ["scripts"]);

  // The count hint and the network evidence are unioned, never replaced.
  const both = nameLoadHolders({ network: { failed: [{ type: "stylesheet", url: "a.css", error: "x" }] }, suspected: ["images"] });
  assert.deepEqual(both.suspected.sort(), ["images", "styles"]);

  // A load-blocking font has no counter kind: it is reported as a holder without
  // inventing a kind the counters do not have.
  const font = nameLoadHolders({ network: { failed: [{ type: "font", url: "f.woff2", error: "x" }] }, suspected: [] });
  assert.deepEqual(font.suspected, []);
  assert.equal(font.holders.length, 1);
  assert.equal(font.holders[0].kind, null);

  // A non-blocking request is not a holder.
  assert.deepEqual(nameLoadHolders({ network: { failed: [{ type: "fetch", url: "x.json", error: "x" }] }, suspected: [] }).holders, []);

  // D57 survives: a finished resource is never named. Only failed/nonOk/pending
  // feed the holder list, so a completed script cannot become a holder.
  const finished = nameLoadHolders({ network: { pending: [], failed: [], nonOk: [] }, suspected: [], scriptResources: [] });
  assert.deepEqual(finished.holders, []);
  assert.deepEqual(finished.suspected, []);
});

test("W27: the timeout message names the cancelled stylesheet, not an empty hint", async () => {
  const { gotoWithLoadDiagnostics } = await import("../scripts/lib/load-diagnostics.mjs");
  const handlers = new Map();
  const request = (type, url, failure = null) => ({ resourceType: () => type, url: () => url, failure: () => failure });
  const cancelled = request("stylesheet", "http://x/3sc2qf8kb0emd.css", { errorText: "Load request cancelled" });
  const page = {
    on: (name, callback) => handlers.set(name, callback),
    off: (name, callback) => { if (handlers.get(name) === callback) handlers.delete(name); },
    goto: async () => {
      handlers.get("request")(cancelled);
      handlers.get("requestfailed")(cancelled);
      throw new Error("page.goto: Timeout 30000ms exceeded.");
    },
    evaluate: async () => ({
      declared: { scripts: 13, styles: 3, images: 0 }, recorded: { scripts: 13, styles: 3, images: 0 },
      suspected: [], loadFired: false,
    }),
  };
  let thrown;
  try { await gotoWithLoadDiagnostics(page, "http://x/article?spoilers=major", { waitUntil: "load" }); } catch (error) { thrown = error; }
  assert.match(thrown.message, /"suspected":\["styles"\]/, "the emitted hint must name the holder kind");
  assert.match(thrown.message, /"countSuspected":\[\]/, "the old count reading stays visible");
  assert.match(thrown.message, /3sc2qf8kb0emd\.css/);
  assert.equal(handlers.size, 0, "listeners are still removed after the failure");
});

test("W28: the retired reference scanner is pinned without a tag-filter regex", async () => {
  const { retiredScriptScan } = await import("../scripts/lib/retired-script-scan.mjs");
  const { extractScripts } = await import("../scripts/lib/html-scan.mjs");
  // Behaviours the retired expression had, pinned as literals so the reference
  // survives without keeping a CodeQL js/bad-tag-filter finding in the tree.
  const pinned = [
    ['<p>a</p><script>x</script><p>b</p>', ["<script>x</script>"]],
    ["<SCRIPT>x</SCRIPT>", ["<SCRIPT>x</SCRIPT>"]],
    ['<script async="">x</script>', ['<script async="">x</script>']],
    ["<script>x</script >", ["<script>x</script >"]],
    ["<script>x</script\t\n >", ["<script>x</script\t\n >"]],
    ['<script>a</script>b")</script>', ["<script>a</script>"]],
    ["<script>a</script><script>b</script>", ["<script>a</script>", "<script>b</script>"]],
    ["<p>plain</p>", []],
    ["", []],
    ["<script", []],
    ["<script>", []],
    // \b — a word character after the name means this is not a script tag.
    ["<scriptx>x</scriptx>", []],
    ["<script_9>x</script_9>", []],
    // \b must reject the open tag even when a valid closing tag follows.
    ["<scriptx>x</script>", []],
    ["<script_9>x</script>", []],
    // [^>]* cannot cross a '>', so an unquoted '>' ends the open tag early.
    ['<script a=">">x</script>', ['<script a=">">x</script>']],
    // The two intentional divergences from the product walker stay visible.
    ["<p>a</p><script>x", []],
    ["<script>x</script foo>", []],
    // Non-unicode /i never folds a non-ASCII character onto an ASCII one.
    ["<ſcript>x</ſcript>", []],
    ["<scriptK>x</scriptK>", []],
    // Characters whose lowercase IS ASCII must still not fold: the expression
    // has no `u` flag, so Canonicalize refuses a non-ASCII -> ASCII mapping.
    ["<scr\u0130pt>x</scr\u0130pt>", []],
    ["<scri\u212apt>x</scri\u212apt>", []],
    ["<script>x</scri\u212apt>", []],
    ["<scr\u0130pt>x</script>", []],
    ["<script>x</ſcript>", []],
    ["<script>x</scriptK>", []],
    // \s includes NBSP and the Unicode line separators.
    ["<script>x</script\u00a0>", ["<script>x</script\u00a0>"]],
    ["<script>x</script\u2028>", ["<script>x</script\u2028>"]],
    ["<script>x</script\v\f>", ["<script>x</script\v\f>"]],
  ];
  for (const [html, expected] of pinned) {
    assert.deepEqual(retiredScriptScan(html), expected, `retired reference changed: ${JSON.stringify(html)}`);
  }
  // The product walker keeps what the retired expression dropped.
  assert.equal(extractScripts("<p>a</p><script>x").length, 1);
  assert.equal(retiredScriptScan("<p>a</p><script>x").length, 0);
  assert.equal(extractScripts("<script>x</script foo>").length, 1);
  assert.equal(retiredScriptScan("<script>x</script foo>").length, 0);

  // The exact expression CodeQL flagged must not return to a scanned source.
  // Compared as a literal string, so this guard is not itself a tag filter.
  // Split so this guard line is not itself a copy of the expression.
  const flagged = String.raw`<script\b[^>]*>([\s\S]*?)<\/script` + String.raw`\s*>`;
  const listing = spawnSync("git", ["ls-files", "-z"], { encoding: "utf8" });
  assert.equal(listing.status, 0, "git ls-files must succeed");
  const offenders = [];
  for (const path of listing.stdout.split("\0")) {
    if (!/\.(?:[cm]?js|jsx|ts|tsx)$/.test(path)) continue;
    const code = readFileSync(path, "utf8").split("\n").filter(line => !/^\s*(?:\*|\/\/|\/\*)/.test(line)).join("\n");
    if (code.includes(flagged)) offenders.push(path);
  }
  assert.deepEqual(offenders, [], "the retired tag-filter regex must not return to scanned sources");
});

/* ── R69 / W30: a script token in a comment or an attribute is not an element ── */

test("W30: the scanner steps over comments, quoted attributes and raw-text elements", async () => {
  const { extractScripts, stripScripts, extractJsonLd } = await import("../scripts/lib/html-scan.mjs");
  // Каждый случай сверен с document.scripts живого Chromium
  // (evidence/round69/script-context-fixtures.json), а не с представлением о HTML.
  const cases = [
    ["<p>VISIBLE</p><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<p>VISIBLE</p>"],
    ["<!-- <script> -->VISIBLE<p>keep</p><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<!-- <script> -->VISIBLE<p>keep</p>"],
    ['<div title="<script>">VISIBLE</div><script>PAYLOAD</script>', ["<script>PAYLOAD</script>"], '<div title="<script>">VISIBLE</div>'],
    ["<div title='<script'>VISIBLE</div><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<div title='<script'>VISIBLE</div>"],
    ['<div title="<script x=>">VISIBLE</div><script>PAYLOAD</script>', ["<script>PAYLOAD</script>"], '<div title="<script x=>">VISIBLE</div>'],
    ["<!-- <script>GHOST</script> -->VISIBLE<script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<!-- <script>GHOST</script> -->VISIBLE"],
    ["<!-- <script>GHOST</script> -->VISIBLE", [], "<!-- <script>GHOST</script> -->VISIBLE"],
    ["<!-- <script> -->VISIBLE", [], "<!-- <script> -->VISIBLE"],
    // '>' внутри комментария: без пропуска комментария сканер выходит за него
    // и принимает ложный токен за элемент. Сверено с браузером.
    ["<!-- > <script> -->VISIBLE<p>keep</p><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<!-- > <script> -->VISIBLE<p>keep</p>"],
    ["<!-- a > b <script> -->VISIBLE<script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<!-- a > b <script> -->VISIBLE"],
    ["<style>/* <script> */ p{color:red}</style>VISIBLE<script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<style>/* <script> */ p{color:red}</style>VISIBLE"],
    ["<textarea><script></textarea>VISIBLE<script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<textarea><script></textarea>VISIBLE"],
    ["<title><script></title>VISIBLE<script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<title><script></title>VISIBLE"],
    ["<div data-x=<script>>VISIBLE</div><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<div data-x=<script>>VISIBLE</div>"],
    ["VISIBLE<script>A</script><!-- <script> --><script>B</script>", ["<script>A</script>", "<script>B</script>"], "VISIBLE<!-- <script> -->"],
    ["<p>VISIBLE a < b and c > d</p><script>PAYLOAD</script>", ["<script>PAYLOAD</script>"], "<p>VISIBLE a < b and c > d</p>"],
  ];
  for (const [html, scripts, stripped] of cases) {
    assert.deepEqual(extractScripts(html), scripts, `scanner disagrees with the browser: ${html}`);
    assert.equal(stripScripts(html), stripped, `visible text was removed: ${html}`);
  }
  // Ни один случай не имеет права удалить текст, который видит читатель.
  for (const [html] of cases) {
    if (!html.includes("VISIBLE")) continue;
    assert.ok(stripScripts(html).includes("VISIBLE"), `reader text lost: ${html}`);
  }

  // Bogus comment `<! … >` тоже не разметка: браузер видит 1 скрипт, не 2.
  assert.deepEqual(extractScripts("<! bogus <script> >VISIBLE<script>PAYLOAD</script>"), ["<script>PAYLOAD</script>"]);
  assert.equal(stripScripts("<! bogus <script> >VISIBLE<script>PAYLOAD</script>"), "<! bogus <script> >VISIBLE");

  // Комментарий не должен прятать и JSON-LD: блок внутри комментария не блок.
  assert.deepEqual(extractJsonLd('<!-- <script type="application/ld+json">{"ghost":1}</script> -->'), []);
  assert.deepEqual(extractJsonLd('<script type="application/ld+json">{"real":1}</script>'), ['{"real":1}']);
  // Кавычки атрибутов обязаны учитываться при поиске конца открывающего тега:
  // иначе тело JSON-LD начинается внутри атрибута. Сверено с textContent.
  assert.deepEqual(extractJsonLd('<script type="application/ld+json" data-x=">">{"real":1}</script>'), ['{"real":1}']);

  // Границы, которые прежний сканер уже держал, не ослаблены.
  assert.deepEqual(extractScripts("<script>x"), ["<script>x"]);
  assert.deepEqual(extractScripts("<script>x</script foo>"), ["<script>x</script foo>"]);
  assert.deepEqual(extractScripts("<script>x</script\t\n bar>"), ["<script>x</script\t\n bar>"]);
  assert.deepEqual(extractScripts("<scripture>x</scripture>"), []);
  assert.deepEqual(extractScripts('<script src="a.js" data-note="greater > sign">x</script>'), ['<script src="a.js" data-note="greater > sign">x</script>']);

  // noscript намеренно НЕ raw-text: при выключенном scripting его содержимое —
  // разметка. Замерено оба состояния: JS-on браузер видит 1, JS-off — 2.
  // Сканер согласен с JS-off, то есть считает больше, а не меньше.
  const noscript = "<noscript><script>GHOST</script></noscript>VISIBLE<script>PAYLOAD</script>";
  assert.equal(extractScripts(noscript).length, 2, "the scanner must agree with the no-JS parse");
  assert.ok(stripScripts(noscript).includes("VISIBLE"));
});

test("W32/W36: the in-page probe reports a cancellation without a network log, but claims no holder", async () => {
  const { LOAD_PROBE_EXPRESSION, LOAD_PROBE_JSON, nameLoadHolders } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  // Замерено в Chromium (evidence/round69/resource-timing-shape.json):
  // отменённый лист — responseEnd 235, все три размера 0; пустой 200 и кэш — нет.
  const probe = ({ entries, styles, scripts = [], images = [] }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ loadEventStart: 0, loadEventEnd: 0, responseEnd: 10, domContentLoadedEventEnd: 12, type: "navigate" }]) },
    document: {
      readyState: "interactive",
      images,
      querySelectorAll: selector => (selector.includes("script") ? scripts : selector.includes("stylesheet") ? styles : []),
    },
  })));
  const entry = (name, over = {}) => ({ name, initiatorType: "css", responseEnd: 235, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, ...over });
  // R70 / W33: признак доверяется только после калибровки — на странице должен
  // быть хотя бы один запрос с ненулевым размером, иначе движок размеры не
  // сообщает и чтение UNMEASURED. Живая страница всегда несёт такие запросы.
  const healthySibling = { name: "http://x/ok.css", initiatorType: "css", responseEnd: 240, transferSize: 20266, encodedBodySize: 19966, decodedBodySize: 104880 };
  const styles = [{ href: "http://x/a.css" }, { href: "http://x/ok.css" }];

  // Отменённый лист: счётчики равны, но держатель назван внутри страницы.
  const cancelled = probe({ entries: [healthySibling, entry("http://x/a.css")], styles });
  assert.deepEqual(cancelled.countSuspected, [], "the count reading stays balanced");
  // R72 / W36: наблюдение остаётся, вывод о держателе отозван — два раза
  // откалибровать его на реальном WebKit не удалось.
  assert.deepEqual(cancelled.suspected, [], "a zero size is an observation, not a holder");
  assert.equal(cancelled.zeroResponse.length, 1);
  assert.equal(cancelled.zeroResponse[0].kind, "styles");
  assert.equal(cancelled.zeroResponse[0].name, "a.css");

  // Пустой, но успешный ответ — не отказ: transferSize ненулевой.
  const empty200 = probe({ entries: [healthySibling, entry("http://x/a.css", { transferSize: 300 })], styles });
  assert.deepEqual(empty200.suspected, []);
  assert.deepEqual(empty200.zeroResponse, []);

  // Кэш — не отказ.
  const cached = probe({ entries: [healthySibling, entry("http://x/a.css", { transferSize: 20266, encodedBodySize: 19966, decodedBodySize: 104880 })], styles });
  assert.deepEqual(cached.suspected, []);

  // Зависший запрос Resource Timing не записывает вовсе (замерено: живой
  // сценарий stylesheet-stalled дал countSuspected ["styles"]). Поэтому его
  // по-прежнему ловит счётчик, а не новый признак.
  const stalled = probe({ entries: [healthySibling], styles });
  assert.deepEqual(stalled.zeroResponse, []);
  assert.deepEqual(stalled.countSuspected, ["styles"], "the count hint still names a never-recorded sheet");
  assert.deepEqual(stalled.suspected, ["styles"]);
  // Запись с responseEnd 0 не считается zero-response: она не «отказ с нулём».
  const unfinishedEntry = probe({ entries: [healthySibling, entry("http://x/a.css", { responseEnd: 0 })], styles });
  assert.deepEqual(unfinishedEntry.zeroResponse, [], "an unfinished entry is not a zero-response entry");
  assert.equal(unfinishedEntry.resources.length, 1, "it stays in the pre-existing resources field");

  // Чужой origin без Timing-Allow-Origin тоже даёт нули — исключён, не угадан.
  const crossOrigin = probe({ entries: [healthySibling, entry("https://cdn.test/a.css")], styles: [{ href: "https://cdn.test/a.css" }, { href: "http://x/ok.css" }] });
  assert.deepEqual(crossOrigin.zeroResponse, [], "cross-origin zeros are UNMEASURED, not evidence");

  // Скрипт и картинка получают свой вид, а не выдуманный.
  const script = probe({ entries: [healthySibling, entry("http://x/a.js", { initiatorType: "script" })], styles: [{ href: "http://x/ok.css" }], scripts: [{ src: "http://x/a.js", noModule: false }] });
  assert.deepEqual(script.zeroResponse[0].kind, "scripts", "the kind is still attributed");
  assert.deepEqual(script.suspected, []);
  const image = probe({ entries: [healthySibling, entry("http://x/a.png", { initiatorType: "img" })], styles: [{ href: "http://x/ok.css" }], images: [{ src: "http://x/a.png", complete: true, loading: "eager" }] });
  assert.deepEqual(image.zeroResponse[0].kind, "images");
  assert.deepEqual(image.suspected, []);

  // Неизвестный адрес держателем считается, но вид не выдумывается.
  const unknown = probe({ entries: [healthySibling, entry("http://x/orphan.css")], styles: [{ href: "http://x/ok.css" }] });
  assert.equal(unknown.zeroResponse.length, 1);
  assert.equal(unknown.zeroResponse[0].kind, null);
  assert.deepEqual(unknown.suspected, []);

  // Транспорт Apple Events читает то же выражение — правка достаётся обоим.
  assert.equal(LOAD_PROBE_JSON, `JSON.stringify(${LOAD_PROBE_EXPRESSION})`);

  // Обёртка Playwright сохраняет собственное чтение зонда, а не перезаписывает.
  const merged = nameLoadHolders({ network: { failed: [{ type: "script", url: "b.js", error: "x" }] },
    countSuspected: ["styles"], suspected: ["styles"], zeroResponse: [{ kind: "styles" }] });
  assert.deepEqual(merged.countSuspected, ["styles"]);
  assert.deepEqual(merged.suspected.sort(), ["scripts", "styles"]);
});

test("W36: the size signal names no holder on any engine shape — retracted, not re-guessed", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const probe = ({ entries, styles = [], scripts = [], images = [] }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ loadEventStart: 0, loadEventEnd: 0, responseEnd: 14, domContentLoadedEventEnd: 251, type: "navigate" }]) },
    document: { readyState: "interactive", images, querySelectorAll: s => (s.includes("script") ? scripts : s.includes("stylesheet") ? styles : []) },
  })));
  const zero = (name, initiatorType) => ({ name, initiatorType, responseEnd: 207, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 });
  const styles = [{ href: "http://x/s1.css" }, { href: "http://x/s2.css" }, { href: "http://x/s3.css" }];
  const scripts = [{ src: "http://x/j1.js", noModule: false }, { src: "http://x/j2.js", noModule: false }];
  const zeros = [zero("http://x/s1.css", "link"), zero("http://x/s2.css", "link"), zero("http://x/s3.css", "link"),
    zero("http://x/j1.js", "link"), zero("http://x/j2.js", "script")];

  // Форма A — моя ГИПОТЕЗА из W33: все записи нулевые. Наблюдением она не была:
  // груз CI обрезан ровно перед sizeReporting, и я закрепил догадку как замер.
  const allZero = probe({ entries: zeros, styles, scripts });
  assert.equal(allZero.sizeReporting, "all-zero-unmeasured");
  assert.deepEqual(allZero.suspected, []);
  assert.equal(allZero.zeroResponseCount, 5, "the observation survives the retraction");
  assert.equal(allZero.sizeSignal, "observation-only");

  // Форма B — то, что РЕАЛЬНО наблюдалось на 0e16fc6 (прогон 47032730207):
  // zeroResponseCount 13 при network {pending: [], failed: [], nonOk: []}.
  // Значит ненулевой размер где-то ЕСТЬ (калибратор W33 пропустил), а нули —
  // у названных листов и скриптов. Какая именно запись ненулевая, из обрезанного
  // груза не установлено; проверяются ОБА возможных источника.
  const image = { name: "http://x/p.png", initiatorType: "img", responseEnd: 210, transferSize: 4000, encodedBodySize: 3800, decodedBodySize: 9000 };
  const mixedImage = probe({ entries: [...zeros, image], styles, scripts, images: [{ src: "http://x/p.png", complete: true, loading: "eager" }] });
  assert.equal(mixedImage.sizeReporting, "populated", "the page-level calibrator passes — this is why W33 failed");
  assert.equal(mixedImage.zeroResponseCount, 5);
  assert.deepEqual(mixedImage.suspected, [], "and yet no holder may be named");
  assert.deepEqual(mixedImage.sizeReportingByKind.styles, { entries: 3, nonZero: 0, zero: 3 });
  assert.deepEqual(mixedImage.sizeReportingByKind.scripts, { entries: 2, nonZero: 0, zero: 2 });
  assert.deepEqual(mixedImage.sizeReportingByKind.images, { entries: 1, nonZero: 1, zero: 0 });

  const mixedScript = probe({ entries: [...zeros, { name: "http://x/ok.js", initiatorType: "script", responseEnd: 210, transferSize: 5000, encodedBodySize: 4800, decodedBodySize: 12000 }],
    styles, scripts: [...scripts, { src: "http://x/ok.js", noModule: false }] });
  assert.equal(mixedScript.sizeReportingByKind.scripts.nonZero, 1, "a non-zero sibling of the SAME kind");
  assert.deepEqual(mixedScript.suspected, [], "even a per-kind calibrator would not have saved this");

  // Chromium: отменённый лист виден как наблюдение, держателя называет сетевой
  // лог — он умел это и до W32, так что отзыв ничего работающего не отнимает.
  const chromium = probe({ entries: [{ name: "http://x/s2.css", initiatorType: "link", responseEnd: 240, transferSize: 20266, encodedBodySize: 19966, decodedBodySize: 104880 },
    zero("http://x/s1.css", "link"), zero("http://x/s3.css", "link")], styles });
  assert.equal(chromium.zeroResponseCount, 2);
  assert.deepEqual(chromium.suspected, []);

  // Счётчик по-прежнему называет держателя, пока load не наступил.
  const stalled = probe({ entries: [], styles });
  assert.deepEqual(stalled.countSuspected, ["styles"]);
  assert.deepEqual(stalled.suspected, ["styles"], "the engine-independent hint is untouched");

  // Нет своих записей — тоже не улика.
  const none = probe({ entries: [], styles: [] });
  assert.equal(none.sizeReporting, "no-same-origin-entries");
  assert.deepEqual(none.suspected, []);

  // W37: вывод идёт ДО массивов, иначе лимит аннотации 3400 знаков съедает
  // именно то поле, которое одно и показывает правду.
  const keys = Object.keys(mixedImage);
  assert.ok(keys.indexOf("sizeReporting") < keys.indexOf("zeroResponse"));
  assert.ok(keys.indexOf("sizeReportingByKind") < keys.indexOf("resources"));
  assert.ok(keys.indexOf("suspected") < keys.indexOf("scriptElements"));
  const cut = JSON.stringify(mixedImage).slice(0, 400);
  assert.ok(cut.includes("sizeReportingByKind"), "the discriminating field survives an early cut");
});

test("W34: a load that already fired has no holder, so the hint stays empty", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const probe = ({ entries, scripts = [], styles = [], loadEventStart }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ type: "navigate", responseEnd: 14, domContentLoadedEventEnd: 251, loadEventStart, loadEventEnd: loadEventStart ? loadEventStart + 1 : 0 }]) },
    document: { readyState: "complete", images: [], querySelectorAll: s => (s.includes("script") ? scripts : s.includes("stylesheet") ? styles : []) },
  })));
  const ok = { name: "http://x/ok.js", initiatorType: "script", responseEnd: 20, transferSize: 5000, encodedBodySize: 4800, decodedBodySize: 12000 };
  // Замерено: 3 из 12 здоровых загрузок давали countSuspected ['scripts'] при
  // loadFired true. Next.js добавляет async-чанки после load; такой узел не
  // блокирует load и записи Resource Timing не получает вовсе.
  const scripts = [{ src: "http://x/ok.js", noModule: false }, { src: "http://x/late-chunk.js", noModule: false, async: true }];
  const healthy = probe({ entries: [ok], scripts, loadEventStart: 300 });
  assert.equal(healthy.loadFired, true);
  assert.deepEqual(healthy.countSuspectedRaw, ["scripts"], "the arithmetic is preserved, not hidden");
  assert.deepEqual(healthy.countSuspected, [], "but there is no holder once load fired");
  assert.deepEqual(healthy.suspected, []);
  assert.deepEqual(healthy.missingScripts, ["late-chunk.js"], "the observation stays available");

  // Тот же документ до load: держатель назван, как и раньше.
  const pending = probe({ entries: [ok], scripts, loadEventStart: 0 });
  assert.equal(pending.loadFired, false);
  assert.deepEqual(pending.countSuspectedRaw, ["scripts"]);
  assert.deepEqual(pending.countSuspected, ["scripts"]);
  assert.deepEqual(pending.suspected, ["scripts"]);

  // Отменённый лист на наступившем load — наблюдение, а не держатель.
  const cancelledAfterLoad = probe({
    entries: [ok, { name: "http://x/a.css", initiatorType: "link", responseEnd: 36, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 }],
    styles: [{ href: "http://x/a.css" }], loadEventStart: 300 });
  assert.equal(cancelledAfterLoad.zeroResponseCount, 1, "the failed request is still reported");
  assert.deepEqual(cancelledAfterLoad.suspected, [], "it cannot hold an event that already fired");

  // loadFired неизвестен (нет записи navigation) — подсчёт не подавляется.
  const unknown = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: () => [] },
    document: { readyState: "interactive", images: [], querySelectorAll: s => (s.includes("script") ? [{ src: "http://x/a.js", noModule: false }] : []) },
  })));
  assert.equal(unknown.loadFired, null);
  assert.deepEqual(unknown.countSuspected, ["scripts"], "an unknown load state must not silence the hint");
});

test("W35: the published phase window accounts for every millisecond it leaves out", async () => {
  const { budgetWindow, recordPhase } = await import("../scripts/lib/scenario-budget.mjs");
  const { readFileSync } = await import("node:fs");

  // Реальный груз CI: чек 143986813898 на 23210bc. Дайджест заявил 94 фазы,
  // а payload нёс 40 — и сумма этих 40 равна 244426 мс из 480002 мс стены.
  const recorded = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round71/published-phases-23210bc.json", import.meta.url), "utf8"));
  assert.equal(recorded.recordedPhasesClaimedByDigest, 94);
  assert.equal(recorded.publishedPhases, 40);
  assert.equal(recorded.phases.length, 40);
  const realSum = recorded.phases.reduce((t, p) => t + p.ms, 0);
  assert.equal(realSum, 244426, "the published tail covers 51% of the wall");

  // То, что мы получили, честно показывает недостающую половину стены.
  const asReceived = budgetWindow({ deadlineMs: recorded.deadlineMs, elapsedMs: recorded.elapsedMs, phases: recorded.phases });
  assert.equal(asReceived.recordedMs, 244426);
  assert.equal(asReceived.coveredMs, 244426);
  assert.equal(asReceived.unaccountedMs, 235576, "the missing half is named, not silently absent");
  assert.equal(asReceived.unpublishedMs, 0);

  // Механика окна: ledger больше окна ⇒ непокрытое время названо.
  const ledger = [];
  for (let i = 1; i <= 94; i += 1) recordPhase(ledger, `phase ${i}`, i === 1 ? 235576 : 2600);
  const window = budgetWindow({ deadlineMs: 480000, elapsedMs: 480002, phases: ledger, limit: 40 });
  assert.equal(window.recordedPhases, 94);
  assert.equal(window.publishedPhases, 40);
  assert.equal(window.truncated, true);
  assert.equal(window.unpublishedMs, ledger.slice(0, 54).reduce((t, p) => t + p.ms, 0));
  assert.equal(window.coveredMs + window.unpublishedMs + window.unaccountedMs, 480002,
    "every millisecond of the wall is accounted for exactly once");

  // Полное окно по умолчанию: 94 фазы публикуются целиком, ничего не теряется.
  const full = budgetWindow({ deadlineMs: 480000, elapsedMs: 480002, phases: ledger });
  assert.equal(full.publishedPhases, 94);
  assert.equal(full.truncated, false);
  assert.equal(full.unpublishedMs, 0);

  // Граница самого ledger тоже видна, а не молча забывает.
  const dropped = budgetWindow({ deadlineMs: 480000, elapsedMs: 480002, phases: ledger, droppedPhases: 7 });
  assert.equal(dropped.droppedPhases, 7);
  assert.equal(dropped.truncated, true, "a trimmed ledger is a truncated report even when the window is full");

  // Пустой и мусорный ledger не выдумывает время.
  const empty = budgetWindow({ deadlineMs: 480000, elapsedMs: 480002, phases: [] });
  assert.equal(empty.recordedPhases, 0);
  assert.equal(empty.coveredMs, 0);
  assert.equal(empty.unaccountedMs, 480002);
  assert.equal(empty.truncated, false);
  const junk = [];
  recordPhase(junk, "", 10); recordPhase(junk, "x", -5); recordPhase(junk, "y", Number.NaN);
  assert.equal(budgetWindow({ deadlineMs: 480000, elapsedMs: 100, phases: junk }).recordedPhases, 0);
});

test("W38: the probe publishes what it never enumerated, without claiming a holder", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");
  const probe = ({ entries, readyState = "interactive", others = {} }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ type: "navigate", responseEnd: 53, domContentLoadedEventEnd: 597, loadEventStart: 0, loadEventEnd: 0 }]) },
    document: { readyState, images: [], querySelectorAll: s => (others[s] ?? []) },
  })));

  // Точная форма первого ПОЛНОГО груза настоящего Safari (чек 144011542082):
  // declared == recorded, load не наступил, доменContentLoaded 597 мс.
  const real = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round72/real-safari-navigation-payload.json", import.meta.url), "utf8"));
  assert.equal(real.payload.sizeReporting, "populated", "this is why the page-level calibrator of W33 passed");
  assert.equal(real.payload.zeroResponseCount, 13);
  assert.equal(real.payload.loadFired, false);
  assert.deepEqual(real.payload.declared, real.payload.recorded, "nothing declared is unrecorded");
  assert.equal(real.verdict.perKindBreakdownProven, false, "the per-kind truth is still unproven");

  const entries = [
    { name: "http://x/a.js", initiatorType: "script", responseEnd: 30, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 },
    { name: "http://x/f", initiatorType: "fetch", responseEnd: 40, transferSize: 100, encodedBodySize: 80, decodedBodySize: 80 },
    { name: "http://x/g", initiatorType: "fetch", responseEnd: 41, transferSize: 100, encodedBodySize: 80, decodedBodySize: 80 },
    { name: "http://x/h", initiatorType: "xmlhttprequest", responseEnd: 42, transferSize: 100, encodedBodySize: 80, decodedBodySize: 80 },
    { name: "http://x/i", initiatorType: "", responseEnd: 43, transferSize: 100, encodedBodySize: 80, decodedBodySize: 80 },
  ];
  const shape = probe({ entries, others: { iframe: [{ src: "http://x/frame" }, { src: "" }], object: [{ data: "http://x/o" }], embed: [], frame: [] } });
  assert.equal(shape.readyState, "interactive", "the document state is published, not inferred");
  assert.deepEqual(shape.initiatorTypes, { script: 1, fetch: 2, xmlhttprequest: 1, unknown: 1 },
    "the nine entries that were invisible outside script/link/css are now counted");
  assert.deepEqual(shape.initiatorCounts, { script: 1, link: 0, css: 0 }, "the old three-key reading is unchanged");
  // R76 / W42: фильтр «только с источником» был МОИМ пробелом — iframe со
  // srcdoc или без src тоже держит load. Теперь видно и то, и другое.
  assert.deepEqual(shape.otherBlocking.iframe, { total: 2, withSource: 1, withoutSource: 1, pending: 0, unmeasurable: 2 });
  assert.deepEqual(shape.otherBlocking.object, { total: 1, withSource: 1, withoutSource: 0, pending: 0, unmeasurable: 1 });
  assert.deepEqual(shape.suspected, [], "an observation never becomes a holder claim");
  assert.equal(shape.loadFired, false);

  // Ничего лишнего нет — пустой объект, а не выдуманные нули.
  const plain = probe({ entries: [], others: {} });
  assert.deepEqual(plain.otherBlocking, {});
  assert.deepEqual(plain.initiatorTypes, {});
  assert.equal(plain.readyState, "interactive");

  // complete тоже публикуется как факт.
  assert.equal(probe({ entries: [], readyState: "complete" }).readyState, "complete");

  // W37: новые наблюдения тоже идут до массивов, иначе их съест обрез.
  const keys = Object.keys(shape);
  assert.ok(keys.indexOf("readyState") < keys.indexOf("resources"));
  assert.ok(keys.indexOf("otherBlocking") < keys.indexOf("scriptElements"));
  assert.ok(JSON.stringify(shape).slice(0, 500).includes("otherBlocking"));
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

test("W40: the only population that reports sizes on Safari is finally named", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");
  const probe = ({ entries, styles = [], scripts = [] }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" },
    URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ type: "navigate", responseEnd: 21, domContentLoadedEventEnd: 21, loadEventStart: 0, loadEventEnd: 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: s => (s.includes("script") ? scripts : s.includes("stylesheet") ? styles : []) },
  })));

  // Замерено на настоящем Safari 27.2 (чек 144330671738 на 312c023):
  // styles nonZero 0, scripts nonZero 0, unattributed nonZero 8 из 9.
  const real = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round74/real-safari-per-kind-settled.json", import.meta.url), "utf8"));
  assert.deepEqual(real.measured.sizeReportingByKind.styles, { entries: 2, nonZero: 0, zero: 2 });
  assert.deepEqual(real.measured.sizeReportingByKind.scripts, { entries: 10, nonZero: 0, zero: 10 });
  assert.deepEqual(real.measured.sizeReportingByKind.unattributed, { entries: 9, nonZero: 8, zero: 1 });
  assert.equal(real.verdict.falsePositiveGone, true, "W36 confirmed on the real engine");
  assert.equal(real.verdict.perKindCalibrationWouldHaveWorked, true, "the R72 open question is settled by data");

  const zero = (name, type) => ({ name, initiatorType: type, responseEnd: 30, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 });
  const sized = (name, type) => ({ name, initiatorType: type, responseEnd: 31, transferSize: 900, encodedBodySize: 800, decodedBodySize: 1600 });
  const styles = [{ href: "http://x/s1.css" }, { href: "http://x/s2.css" }];
  const scripts = [{ src: "http://x/j1.js", noModule: false }];
  const entries = [zero("http://x/s1.css", "link"), zero("http://x/s2.css", "link"), zero("http://x/j1.js", "script"),
    sized("http://x/rsc-a", "fetch"), sized("http://x/rsc-b", "fetch"), zero("http://x/orphan.css", "link"),
    sized("http://x/p3", "link"), sized("http://x/p4", "link"), sized("http://x/p5", "link"), sized("http://x/p6", "link")];
  const shape = probe({ entries, styles, scripts });

  assert.equal(shape.unattributedCount, 7, "every entry not attributable to a declared node is counted");
  assert.equal(shape.unattributedEntries.length, 5, "the list is bounded");
  assert.deepEqual(shape.unattributedEntries[0], { name: "rsc-a", type: "fetch", responseEnd: 31, sizesReported: true });
  assert.deepEqual(shape.unattributedEntries[2], { name: "orphan.css", type: "link", responseEnd: 30, sizesReported: false },
    "an unattributed entry without sizes is not credited with sizes");
  assert.deepEqual(shape.sizeReportingByKind.unattributed, { entries: 7, nonZero: 6, zero: 1 });
  assert.deepEqual(shape.suspected, [], "naming them is an observation, never a holder claim");

  // Ни одной неприписанной записи — пустой список, а не выдуманные нули.
  const clean = probe({ entries: [zero("http://x/s1.css", "link")], styles: [{ href: "http://x/s1.css" }] });
  assert.equal(clean.unattributedCount, 0);
  assert.deepEqual(clean.unattributedEntries, []);

  // W37: новое наблюдение тоже доезжает через обрез.
  const keys = Object.keys(shape);
  assert.ok(keys.indexOf("unattributedEntries") < keys.indexOf("resources"));
  assert.ok(JSON.stringify(shape).slice(0, 700).includes("unattributedCount"));
});

test("W40b: a per-kind calibrator would still fabricate holders on Playwright WebKit", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");
  const real = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round74/app-shell-webkit-per-kind-refutes-per-kind.json", import.meta.url), "utf8"));
  // Замерено на чеке 144324439691 (Playwright WebKit, 312c023): три скрипта
  // размеры сообщают, десять — нет. Пер-видовой калибратор доверился бы нулям.
  assert.deepEqual(real.measured.sizeReportingByKind.scripts, { entries: 13, nonZero: 3, zero: 10 });
  assert.deepEqual(real.measured.suspected, [], "W36 holds on the second transport too");
  assert.equal(real.verdict.perKindCalibrationREFUTED.includes("SURVIVED"), true);

  const zero = name => ({ name, initiatorType: "script", responseEnd: 30, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 });
  const sized = name => ({ name, initiatorType: "script", responseEnd: 31, transferSize: 900, encodedBodySize: 800, decodedBodySize: 1600 });
  const scripts = Array.from({ length: 13 }, (_, i) => ({ src: `http://x/j${i}.js`, noModule: false }));
  const entries = scripts.map((n, i) => (i < 3 ? sized(n.src) : zero(n.src)));
  const shape = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? entries : [{ type: "navigate", responseEnd: 20, domContentLoadedEventEnd: 267, loadEventStart: 0, loadEventEnd: 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: s => (s.includes("script") ? scripts : []) },
  })));
  assert.deepEqual(shape.sizeReportingByKind.scripts, { entries: 13, nonZero: 3, zero: 10 });
  assert.equal(shape.zeroResponseCount, 10);
  assert.equal(shape.loadFired, false, "load really is pending — the tempting case for a calibrator");
  assert.deepEqual(shape.countSuspected, [], "declared equals recorded");
  assert.deepEqual(shape.suspected, [], "and still no holder may be named from sizes");
  // Явная защита от возврата пер-видовой калибровки: ненулевой брат того же
  // вида НЕ делает нули уликой.
  const perKindWouldName = shape.sizeReportingByKind.scripts.nonZero > 0 && shape.zeroResponseCount > 0;
  assert.equal(perKindWouldName, true, "this is exactly the shape a per-kind rule would misjudge");
});

test("W41: fonts are counted, and a loading face is a holder the engine states directly", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");

  // W40 назвал неприписанную популяцию — это оказались предзагруженные шрифты.
  const payoff = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round75/w40-payoff-unattributed-are-fonts.json", import.meta.url), "utf8"));
  assert.equal(payoff.finding.theUnattributedPopulationIsFonts, true);
  assert.ok(payoff.measured.unattributedEntries.every(e => e.name.endsWith(".woff2")));
  assert.deepEqual(payoff.measured.declared, payoff.measured.recorded,
    "declared never counted fonts, so it balances while a font may hold load");
  assert.equal(payoff.finding.notClaimed.includes("does NOT prove"), true, "the population is named, not the culprit");

  const probe = ({ faces, setStatus = "loaded", loadEventStart = 0, fonts = true }) => {
    const context = {
      location: { href: "http://x/page", origin: "http://x" }, URL,
      HTMLScriptElement: { prototype: { noModule: false } },
      performance: { getEntriesByType: kind => (kind === "resource" ? [] : [{ type: "navigate", responseEnd: 156, domContentLoadedEventEnd: 183, loadEventStart, loadEventEnd: loadEventStart ? loadEventStart + 1 : 0 }]) },
      document: { readyState: "interactive", images: [], querySelectorAll: () => [] },
    };
    if (fonts) context.document.fonts = { status: setStatus, forEach: cb => faces.forEach(cb) };
    return JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, context)));
  };
  const face = (family, status) => ({ family, status });

  // Лицо загружается — движок говорит это прямо, держатель назван.
  const loading = probe({ faces: [face("Inter", "loaded"), face("Oswald", "loading")] });
  assert.deepEqual(loading.fontFaces.byStatus, { loaded: 1, loading: 1 });
  assert.equal(loading.fontFaces.total, 2);
  assert.deepEqual(loading.fontFaces.pending, [{ family: "Oswald", status: "loading" }]);
  assert.deepEqual(loading.fontHolders, ["fonts"]);
  assert.deepEqual(loading.suspected, ["fonts"]);
  assert.deepEqual(loading.countSuspected, [], "the arithmetic hint is untouched");

  // Все загружены — держателя нет, даже если load ещё не наступил.
  const done = probe({ faces: [face("Inter", "loaded"), face("Oswald", "loaded")] });
  assert.deepEqual(done.fontHolders, []);
  assert.deepEqual(done.suspected, []);
  assert.equal(done.loadFired, false);

  // unloaded не держит load: лицо не запрошено.
  const idle = probe({ faces: [face("Inter", "unloaded")] });
  assert.deepEqual(idle.fontHolders, []);
  assert.deepEqual(idle.fontFaces.pending, [], "an unrequested face is not pending");

  // Ошибка лица — наблюдение, а не держатель: она load не держит.
  const broken = probe({ faces: [face("Inter", "error")] });
  assert.deepEqual(broken.fontFaces.pending, [{ family: "Inter", status: "error" }]);
  assert.deepEqual(broken.fontHolders, []);
  assert.deepEqual(broken.suspected, []);

  // Наступивший load: держать нечему, наблюдение остаётся.
  const fired = probe({ faces: [face("Oswald", "loading")], loadEventStart: 300 });
  assert.equal(fired.loadFired, true);
  assert.deepEqual(fired.fontHolders, ["fonts"], "the engine fact is still published");
  assert.deepEqual(fired.suspected, [], "but nothing holds an event that already fired");

  // API нет — UNMEASURED, а не выдуманный ноль.
  const absent = probe({ faces: [], fonts: false });
  assert.equal(absent.fontFaces, null);
  assert.deepEqual(absent.fontHolders, []);
  assert.deepEqual(absent.suspected, []);

  // Список ограничен пятью, счётчик — нет.
  const many = probe({ faces: Array.from({ length: 9 }, (_, i) => face(`F${i}`, "loading")) });
  assert.equal(many.fontFaces.total, 9);
  assert.equal(many.fontFaces.byStatus.loading, 9);
  assert.equal(many.fontFaces.pending.length, 5);

  // W37: наблюдение идёт до массивов.
  const keys = Object.keys(loading);
  assert.ok(keys.indexOf("fontFaces") < keys.indexOf("resources"));
  assert.ok(JSON.stringify(loading).slice(0, 800).includes("fontFaces"));
});

test("W42/W43: the font hypothesis is refuted; frames and media are observations, not claims", async () => {
  const { LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");

  // Оба хостовых транспорта на 015aeae опровергли шрифтовую гипотезу.
  const ref = JSON.parse(readFileSync(
    new URL("./../docs/supermax/AUDITS/evidence/round76/font-hypothesis-refuted.json", import.meta.url), "utf8"));
  for (const side of [ref.playwrightWebkit, ref.appleEventsSafari]) {
    assert.deepEqual(side.fontFaces.byStatus, { loaded: 6, unloaded: 6 });
    assert.deepEqual(side.fontFaces.pending, []);
    assert.deepEqual(side.fontHolders, []);
    assert.deepEqual(side.suspected, []);
    assert.deepEqual(side.otherBlocking, {});
  }
  assert.equal(ref.verdict.fontIsTheHolder, false);

  const probe = ({ others = {}, loadEventStart = 0 }) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? [] : [{ type: "navigate", responseEnd: 20, domContentLoadedEventEnd: 183, loadEventStart, loadEventEnd: loadEventStart ? loadEventStart + 1 : 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: s => (others[s] ?? []) },
  })));
  const frame = readyState => ({ contentDocument: { readyState } });
  const crossOrigin = { get contentDocument() { throw new Error("blocked"); } };
  const media = networkState => ({ networkState });

  // iframe без src, ещё не готовый — держатель назван, хотя источника нет.
  const srcdoc = probe({ others: { iframe: [{ srcdoc: "<p>x</p>", ...frame("loading") }] } });
  assert.deepEqual(srcdoc.otherBlocking.iframe, { total: 1, withSource: 0, withoutSource: 1, pending: 1, unmeasurable: 0 });
  // W43: живой контроль опроверг этот вывод — у зависшего кадра readyState
  // остался 'complete', хотя load не наступил. Наблюдение есть, вывода нет.
  assert.deepEqual(srcdoc.suspected, []);

  // Готовый iframe держателем не считается.
  const settled = probe({ others: { iframe: [frame("complete")] } });
  assert.deepEqual(settled.suspected, []);

  // Чужой origin недоступен — UNMEASURED, а не «готов».
  const foreign = probe({ others: { iframe: [crossOrigin] } });
  assert.equal(foreign.otherBlocking.iframe.unmeasurable, 1);
  assert.equal(foreign.otherBlocking.iframe.pending, 0);
  assert.deepEqual(foreign.suspected, [], "an inaccessible frame is not a claimed holder");

  // contentDocument null (ещё не создан) — тоже UNMEASURED.
  const noDoc = probe({ others: { iframe: [{ contentDocument: null }] } });
  assert.equal(noDoc.otherBlocking.iframe.unmeasurable, 1);
  assert.deepEqual(noDoc.suspected, []);

  // Медиа: NETWORK_LOADING держит load, EMPTY (preload=none) — нет.
  const loading = probe({ others: { video: [media(2)], audio: [media(2)] } });
  assert.deepEqual(loading.otherBlocking.video, { total: 1, byNetworkState: { 2: 1 }, pending: 1 });
  // W43: замерено — video в NETWORK_LOADING load НЕ держит (loadFired true при
  // pending 1). Значит состояние сети медиа — наблюдение, а не держатель.
  assert.deepEqual(loading.suspected, []);
  const idle = probe({ others: { video: [media(0), media(1)] } });
  assert.deepEqual(idle.otherBlocking.video, { total: 2, byNetworkState: { 0: 1, 1: 1 }, pending: 0 });
  assert.deepEqual(idle.suspected, []);
  const unknownState = probe({ others: { video: [{}] } });
  assert.deepEqual(unknownState.otherBlocking.video.byNetworkState, { unknown: 1 });
  assert.deepEqual(unknownState.suspected, []);

  // Наступивший load гасит вывод, наблюдения остаются.
  const fired = probe({ others: { iframe: [frame("loading")], video: [media(2)] }, loadEventStart: 300 });
  assert.equal(fired.loadFired, true);
  assert.deepEqual(fired.otherBlocking.iframe.pending, 1);
  assert.deepEqual(fired.suspected, []);

  // Пусто — пустой объект, не выдуманные нули.
  const empty = probe({});
  assert.deepEqual(empty.otherBlocking, {});

  // W44: пустой catch глотал и настоящую ошибку кода (мутация M93 выживала).
  // Сбой обязан оставить след, а не исчезнуть.
  const broken = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? [] : [{ type: "navigate", responseEnd: 20, domContentLoadedEventEnd: 183, loadEventStart: 0, loadEventEnd: 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: s => { if (s === "iframe" || s === "video") throw new Error("engine refused " + s); return []; } },
  })));
  assert.match(broken.otherBlocking.iframe.error, /engine refused iframe/);
  assert.match(broken.otherBlocking.video.error, /engine refused video/);
  assert.deepEqual(broken.suspected, [], "a visible failure still does not fabricate a holder");

  // W37: новое наблюдение идёт до массивов.
  assert.ok(Object.keys(srcdoc).indexOf("otherBlocking") < Object.keys(srcdoc).indexOf("resources"));
});

test("W46/W47: four proven load-holding populations my counter never saw", async () => {
  const { LOAD_PROBE_EXPRESSION, gotoWithLoadDiagnostics } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");

  // Живой контроль: все четыре держат load при declared == recorded.
  const live = JSON.parse(readFileSync(
    new URL("../docs/supermax/AUDITS/evidence/round77/hidden-populations.json", import.meta.url), "utf8"));
  assert.deepEqual(live.verdicts, {
    detachedImage: "HOLDS_LOAD", inputImage: "HOLDS_LOAD", svgImage: "HOLDS_LOAD", shadowImage: "HOLDS_LOAD",
  });
  for (const name of ["detached-image-stalled", "input-image-stalled", "svg-image-stalled", "shadow-image-stalled"]) {
    const row = live.rows.find(r => r.name === name);
    assert.ok(row.intercepted > 0, `${name} must prove it ran`);
    assert.equal(row.loadFired, false);
    assert.deepEqual(row.countSuspected, [], "the old counter is blind to it");
    assert.deepEqual(row.declared, row.recorded, "and so is the declared/recorded accounting");
  }

  const input = (complete, src = "/a.png") => ({ complete, src, getAttribute: () => src });
  const svg = href => ({ getAttribute: key => (key === "href" ? href : null) });
  const probe = ({ roots = {}, loadEventStart = 0 } = {}) => JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? [] : [{ type: "navigate", responseEnd: 20, domContentLoadedEventEnd: 183, loadEventStart, loadEventEnd: loadEventStart ? loadEventStart + 1 : 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: s => (roots[s] ?? []), shadowRoot: null },
  })));

  // W48: в Chromium 153 у input[type=image] свойства complete НЕТ — замерено
  // undefined при висящем запросе. Отсутствие показания — null, не ноль,
  // и держателем оно не считается. Прежний фейк выдумывал complete false.
  const realInput = probe({ roots: { 'input[type="image"]': [{ src: "/a.png", getAttribute: () => "/a.png" }] } });
  assert.deepEqual(realInput.hiddenBlocking.inputImages, { total: 1, incomplete: null });
  // Пустая популяция — измеренный ноль, а не UNMEASURED.
  assert.deepEqual(probe({}).hiddenBlocking.inputImages, undefined);
  const emptyShadow = probe({ roots: { "*": [{ shadowRoot: { querySelectorAll: () => [] } }] } });
  assert.deepEqual(emptyShadow.hiddenBlocking.shadowRoots.inputImages, { total: 0, incomplete: 0 });
  assert.deepEqual(realInput.hiddenHolders, []);
  assert.deepEqual(realInput.suspected, [], "no engine statement, no holder claim");

  // Движок, который свойство поддерживает, вправе назвать держателя.
  const pendingInput = probe({ roots: { 'input[type="image"]': [input(false)] } });
  assert.deepEqual(pendingInput.hiddenBlocking.inputImages, { total: 1, incomplete: 1 });
  assert.deepEqual(pendingInput.hiddenHolders, ["inputImages"]);
  assert.deepEqual(pendingInput.suspected, ["inputImages"]);

  // Готовый input держателем не считается.
  const doneInput = probe({ roots: { 'input[type="image"]': [input(true)] } });
  assert.deepEqual(doneInput.hiddenBlocking.inputImages, { total: 1, incomplete: 0 });
  assert.deepEqual(doneInput.suspected, []);

  // SVG <image>: свойства complete нет — наблюдение, а не притязание.
  const svgOnly = probe({ roots: { image: [svg("/a.png"), svg(null)] } });
  assert.deepEqual(svgOnly.hiddenBlocking.svgImages, { total: 2, withHref: 1 });
  assert.deepEqual(svgOnly.hiddenHolders, []);
  assert.deepEqual(svgOnly.suspected, [], "no engine statement, no holder claim");

  // Shadow-корень: зонд обязан заглянуть внутрь.
  const shadowImg = { shadowRoot: { querySelectorAll: s => (s === "img" ? [input(false)] : s === "*" ? [] : []) } };
  const shadowed = probe({ roots: { "*": [shadowImg] } });
  assert.deepEqual(shadowed.hiddenBlocking.shadowRoots.images, { total: 1, incomplete: 1 });
  assert.equal(shadowed.hiddenBlocking.shadowRoots.total, 1);
  assert.equal(shadowed.hiddenBlocking.shadowRoots.truncated, false);
  assert.deepEqual(shadowed.hiddenHolders, ["shadowImages"]);
  assert.deepEqual(shadowed.suspected, ["shadowImages"]);

  // Предел обхода публикуется, а не скрывается.
  const deep = { shadowRoot: null };
  let cursor = deep;
  for (let i = 0; i < 6; i++) { const next = { shadowRoot: null }; cursor.shadowRoot = { querySelectorAll: s => (s === "*" ? [next] : []) }; cursor = next; }
  const bounded = probe({ roots: { "*": [deep] } });
  assert.equal(bounded.hiddenBlocking.shadowRoots.truncated, true);

  // W49: усечение публикуется даже когда хостов не найдено — прежде обход
  // молча обрывался на живой статье в 5387 элементов и не сообщал ничего.
  const huge = { shadowRoot: null };
  const wide = probe({ roots: { "*": Array.from({ length: 20001 }, () => huge) } });
  assert.deepEqual(wide.hiddenBlocking.shadowRoots, {
    total: 0, truncated: true,
    inputImages: { total: 0, incomplete: 0 }, svgImages: { total: 0 }, images: { total: 0, incomplete: 0 },
  });

  // Сбой обхода виден, а не проглочен (правило W44).
  const broken = probe({ roots: { get "*"() { throw new Error("no walk"); } } });
  assert.match(broken.hiddenBlocking.shadowError, /no walk/);

  // Наступивший load гасит вывод, наблюдение остаётся.
  const fired = probe({ roots: { 'input[type="image"]': [input(false)] }, loadEventStart: 300 });
  assert.deepEqual(fired.hiddenHolders, ["inputImages"]);
  assert.deepEqual(fired.suspected, []);

  // Пустая страница — пустое наблюдение, не выдуманные нули.
  assert.deepEqual(probe({}).hiddenBlocking, {});

  // W47: незавершённый запрос неблокирующего типа виден в переписи,
  // но держателем не становится.
  const listeners = new Map();
  const page = {
    on: (event, fn) => listeners.set(event, fn),
    off: event => listeners.delete(event),
    goto: async () => {
      const req = url => ({ resourceType: () => "fetch", url: () => url, failure: () => null });
      listeners.get("request")(req("http://x/api/slow"));
      throw new Error("Timeout 6000ms exceeded");
    },
    evaluate: async () => ({ loadFired: false, suspected: [], countSuspected: [] }),
  };
  await assert.rejects(gotoWithLoadDiagnostics(page, "http://x/page", { waitUntil: "load" }), error => {
    const body = error.message.slice(error.message.indexOf("{"));
    const payload = JSON.parse(body.slice(0, body.lastIndexOf("}") + 1));
    assert.deepEqual(payload.network.pending, [], "a fetch is not a proven load holder");
    assert.equal(payload.network.pendingAllCount, 1);
    assert.deepEqual(payload.network.pendingByType, { fetch: 1 });
    assert.deepEqual(payload.network.pendingAll, [{ type: "fetch", url: "slow" }]);
    return true;
  });

  // Завершённый и провалившийся запросы обязаны исчезать из переписи:
  // иначе она назвала бы держателем то, что давно закончилось (M118).
  const settle = async event => {
    const seen = new Map();
    const target = {
      on: (name, fn) => seen.set(name, fn),
      off: name => seen.delete(name),
      goto: async () => {
        const request = { resourceType: () => "image", url: () => "http://x/done.png", failure: () => ({ errorText: "net::ERR_FAILED" }) };
        seen.get("request")(request);
        seen.get(event)(request);
        throw new Error("Timeout 6000ms exceeded");
      },
      evaluate: async () => ({ loadFired: false, suspected: [], countSuspected: [] }),
    };
    let captured = null;
    await assert.rejects(gotoWithLoadDiagnostics(target, "http://x/page", { waitUntil: "load" }), error => {
      const body = error.message.slice(error.message.indexOf("{"));
      captured = JSON.parse(body.slice(0, body.lastIndexOf("}") + 1));
      return true;
    });
    return captured.network;
  };
  const finished = await settle("requestfinished");
  assert.equal(finished.pendingAllCount, 0);
  assert.deepEqual(finished.pendingAll, []);
  assert.deepEqual(finished.pending, []);
  const failedNet = await settle("requestfailed");
  assert.equal(failedNet.pendingAllCount, 0);
  assert.deepEqual(failedNet.failed, [{ type: "image", url: "done.png", error: "net::ERR_FAILED" }]);
});

test("W50: the load event is observed directly, not inferred from populations", async () => {
  const { LOAD_PROBE_EXPRESSION, LOAD_EVENT_RECORDER, gotoWithLoadDiagnostics } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");

  // Живой контроль: здоровая страница пишет load, зависшая — нет, но пишет
  // interactive. Это прямое наблюдение события, а не вывод из loadEventStart.
  const live = JSON.parse(readFileSync(
    new URL("../docs/supermax/AUDITS/evidence/round78/load-events.json", import.meta.url), "utf8"));
  const healthy = live.rows.find(r => r.name === "healthy");
  const stalled = live.rows.find(r => r.name === "image-stalled");
  assert.ok(healthy.marks.some(m => m.type === "load"));
  assert.ok(stalled.intercepted > 0, "the control must prove it ran");
  assert.equal(stalled.loadFired, false);
  assert.ok(!stalled.marks.some(m => m.type === "load"), "no load mark on a held page");
  assert.ok(stalled.marks.some(m => m.type === "readystatechange" && m.state === "interactive"));
  assert.ok(stalled.documentAge > 0);
  // Переадресация даёт фон в две навигации; второй переход обязан быть больше.
  assert.equal(live.checks.baselineNavigations, 2);
  assert.ok(live.rows.find(r => r.name === "second-navigation").navigations > 2);
  // Удалённый фрейм в дереве не появляется — гипотеза не подтверждена.
  assert.equal(live.checks.detachedFrameVisibleInTree, false);

  const probe = ({ marks, now = 1234, prerendering, loadEventStart = 0 } = {}) => {
    const context = {
      location: { href: "http://x/page", origin: "http://x" }, URL,
      HTMLScriptElement: { prototype: { noModule: false } },
      performance: { getEntriesByType: kind => (kind === "resource" ? [] : [{ type: "navigate", responseEnd: 20, domContentLoadedEventEnd: 183, loadEventStart, loadEventEnd: 0 }]) },
      document: { readyState: "interactive", images: [], querySelectorAll: () => [] },
    };
    if (marks !== undefined) context.__dmrLoadEvents = marks;
    if (typeof now === "number") context.performance.now = () => now;
    if (prerendering !== undefined) context.document.prerendering = prerendering;
    return JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, context)));
  };

  // Отсутствие регистратора — null, а не пустой массив «событий не было».
  const absent = probe({});
  assert.equal(absent.loadEvents, null);
  assert.equal(absent.documentAge, 1234);
  assert.equal(absent.prerendering, null);

  // Пустой массив — это измеренное «меток нет», отличное от null.
  const empty = probe({ marks: [] });
  assert.deepEqual(empty.loadEvents, []);
  assert.notEqual(empty.loadEvents, null);

  const marked = probe({ marks: [{ type: "readystatechange", state: "interactive", t: 10 }] });
  assert.deepEqual(marked.loadEvents, [{ type: "readystatechange", state: "interactive", t: 10 }]);
  assert.equal(probe({ marks: Array.from({ length: 40 }, (_, i) => ({ type: "x", t: i })) }).loadEvents.length, 24);
  assert.equal(probe({ prerendering: true }).prerendering, true);
  assert.equal(probe({ prerendering: false }).prerendering, false);
  assert.equal(probe({ prerendering: "yes" }).prerendering, null, "a non-boolean is not a measurement");
  assert.equal(probe({ now: null }).documentAge, null, "absent API is UNMEASURED, never zero");

  // Регистратор ИСПОЛНЯЕТСЯ, а не только читается как текст: иначе снятие
  // слушателя load проходило бы незамеченным (M134 выживала именно так).
  const runRecorder = () => {
    const listeners = new Map();
    const win = { addEventListener: (n, fn) => listeners.set(`window:${n}`, fn) };
    const doc = { readyState: "loading", addEventListener: (n, fn) => listeners.set(`document:${n}`, fn) };
    const context = { window: win, document: doc, performance: { now: () => 42 } };
    runInNewContext(LOAD_EVENT_RECORDER, context);
    return { listeners, win, doc };
  };
  const rec = runRecorder();
  assert.ok(Array.isArray(rec.win.__dmrLoadEvents));
  // Объекты приходят из другого realm: сравнивается значение, не прототип.
  const plain = value => JSON.parse(JSON.stringify(value));
  assert.deepEqual(plain(rec.win.__dmrLoadEvents[0]), { type: "installed", state: "loading", t: 42 });
  rec.doc.readyState = "interactive";
  rec.listeners.get("document:readystatechange")();
  rec.listeners.get("window:DOMContentLoaded")();
  rec.listeners.get("window:load")();
  rec.listeners.get("window:pageshow")({ persisted: false });
  assert.deepEqual(plain(rec.win.__dmrLoadEvents).map(m => m.type),
    ["installed", "readystatechange", "DOMContentLoaded", "load", "pageshow"]);
  assert.equal(rec.win.__dmrLoadEvents[1].state, "interactive");
  assert.equal(rec.win.__dmrLoadEvents[4].state, "fresh");
  // Повторная установка не плодит слушателей и не сбрасывает метки.
  const before = rec.win.__dmrLoadEvents.length;
  runInNewContext(LOAD_EVENT_RECORDER, { window: rec.win, document: rec.doc, performance: { now: () => 99 } });
  assert.equal(rec.win.__dmrLoadEvents.length, before);
  // Метки ограничены, чтобы не раздуть диагностику.
  for (let i = 0; i < 40; i++) rec.listeners.get("window:load")();
  assert.equal(rec.win.__dmrLoadEvents.length, 24);
  // Регистратор пассивен: никаких обёрток конструкторов.
  assert.ok(!/window\.Image\s*=|document\.createElement\s*=/.test(LOAD_EVENT_RECORDER));

  // Транспорт: регистратор ставится один раз, навигации считаются, дерево
  // фреймов публикуется, и сбой его чтения виден, а не выглядит как «нет фреймов».
  const build = ({ frameThrow = false, withFrames = true } = {}) => {
    const seen = new Map();
    const installs = [];
    const main = { url: () => "http://x/main", isDetached: () => false };
    return {
      installs,
      page: {
        addInitScript: async script => installs.push(script),
        mainFrame: () => main,
        frames: () => { if (frameThrow) throw new Error("frames refused"); return [main]; },
        on: (n, fn) => seen.set(n, fn),
        off: n => seen.delete(n),
        goto: async () => {
          seen.get("framenavigated")(main);
          seen.get("framenavigated")(main);
          throw new Error("Timeout 6000ms exceeded");
        },
        evaluate: async () => ({ loadFired: false, suspected: [], countSuspected: [] }),
        ...(withFrames ? {} : { frames: undefined }),
      },
    };
  };
  const read = async page => {
    let payload = null;
    await assert.rejects(gotoWithLoadDiagnostics(page, "http://x/page", { waitUntil: "load" }), error => {
      const at = error.message.indexOf("Navigation diagnostics (awaited load): ");
      const body = error.message.slice(at + 39);
      payload = JSON.parse(body.slice(0, body.lastIndexOf("}") + 1));
      return true;
    });
    return payload;
  };
  const first = build();
  const payload = await read(first.page);
  assert.equal(first.installs.length, 1);
  assert.equal(payload.network.navigations, 2);
  assert.deepEqual(payload.frames, [{ url: "http://x/main", detached: false }]);
  await read(first.page);
  assert.equal(first.installs.length, 1, "the recorder is installed once per page, not per navigation");

  const broken = build({ frameThrow: true });
  const brokenPayload = await read(broken.page);
  assert.match(brokenPayload.frames.error, /frames refused/);
  const noApi = build({ withFrames: false });
  assert.equal((await read(noApi.page)).frames, null, "no API is UNMEASURED, not an empty tree");
});

test("W51: a same-document navigation is not a second document, and the request census is complete", async () => {
  const { gotoWithLoadDiagnostics, LOAD_PROBE_EXPRESSION } = await import("../scripts/lib/load-diagnostics.mjs");
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");

  // Замерено: две framenavigated с ОДНИМ адресом, одна метка installed.
  // Объяснение R78 («переадресация маршрута») было ошибочным.
  const kind = JSON.parse(readFileSync(
    new URL("../docs/supermax/AUDITS/evidence/round79/navigation-kind.json", import.meta.url), "utf8"));
  assert.equal(kind.verdict, "SECOND_NAVIGATION_IS_SAME_DOCUMENT");
  assert.equal(kind.installedMarks, 1);
  assert.equal(kind.observedNavigations, 2);
  assert.equal(kind.sameUrl, true);
  assert.equal(kind.sameDocumentNavigations, 1);

  // Гипотеза «лист не применился из-за MIME» опровергнута до постановки.
  const mime = JSON.parse(readFileSync(
    new URL("../docs/supermax/AUDITS/evidence/round79/sheet-mime-experiment.json", import.meta.url), "utf8"));
  for (const row of mime.rows) {
    assert.equal(row.threw, false, `${row.name}: load fired even with a refused stylesheet`);
    assert.equal(row.applied, row.links, "styleSheets counts refused sheets too, so it is not an applied signal");
  }

  const build = ({ marks, requests = 0, navs = 2, requestType = "script" } = {}) => {
    const seen = new Map();
    const main = { url: () => "http://x/main", isDetached: () => false };
    return {
      page: {
        addInitScript: async () => {},
        mainFrame: () => main,
        frames: () => [main],
        on: (n, fn) => seen.set(n, fn),
        off: n => seen.delete(n),
        goto: async () => {
          for (let i = 0; i < navs; i++) seen.get("framenavigated")(main);
          for (let i = 0; i < requests; i++) {
            const request = { resourceType: () => requestType, url: () => `http://x/s${i}.js`, failure: () => null };
            seen.get("request")(request);
            seen.get("requestfinished")(request);
          }
          throw new Error("Timeout 6000ms exceeded");
        },
        evaluate: async () => ({ loadFired: false, suspected: [], countSuspected: [], loadEvents: marks }),
      },
    };
  };
  const read = async page => {
    let payload = null;
    await assert.rejects(gotoWithLoadDiagnostics(page, "http://x/page", { waitUntil: "load" }), error => {
      const at = error.message.indexOf("Navigation diagnostics (awaited load): ");
      const body = error.message.slice(at + 39);
      payload = JSON.parse(body.slice(0, body.lastIndexOf("}") + 1));
      return true;
    });
    return payload;
  };

  const one = await read(build({ marks: [{ type: "installed", state: "loading", t: 1 }] }).page);
  assert.equal(one.network.navigations, 2);
  assert.equal(one.network.documentStarts, 1);
  assert.equal(one.network.sameDocumentNavigations, 1, "hydration replaceState is not a second document");

  // Метки смешанные: считать надо документы, а не все метки подряд (M137).
  const mixed = await read(build({ marks: [
    { type: "installed", state: "loading", t: 1 },
    { type: "readystatechange", state: "interactive", t: 2 },
    { type: "DOMContentLoaded", t: 3 },
  ] }).page);
  assert.equal(mixed.network.documentStarts, 1);
  assert.equal(mixed.network.sameDocumentNavigations, 1);

  const two = await read(build({ marks: [{ type: "installed" }, { type: "installed" }] }).page);
  assert.equal(two.network.documentStarts, 2);
  assert.equal(two.network.sameDocumentNavigations, 0);

  // Нет меток — null, а не выдуманный ноль и не «все переходы однодокументные».
  const absent = await read(build({ marks: null }).page);
  assert.equal(absent.network.documentStarts, null);
  assert.equal(absent.network.sameDocumentNavigations, null);
  const empty = await read(build({ marks: [] }).page);
  assert.equal(empty.network.documentStarts, 0);
  assert.equal(empty.network.sameDocumentNavigations, 2);

  // Перепись запросов включает завершённые, а не только висящие.
  const counted = await read(build({ marks: [], requests: 3 }).page);
  assert.equal(counted.network.requestCount, 3);
  assert.equal(counted.network.pendingAllCount, 0, "finished requests are counted but not outstanding");
  // Неблокирующий тип тоже входит в перепись: иначе она снова стала бы
  // моей догадкой о том, что важно (M138).
  const fetches = await read(build({ marks: [], requests: 2, requestType: "fetch" }).page);
  assert.equal(fetches.network.requestCount, 2);
  assert.deepEqual(fetches.network.pending, []);

  // Число записей тайминга уже публиковалось как resourceCount — дубль снят.
  const probe = JSON.parse(JSON.stringify(runInNewContext(LOAD_PROBE_EXPRESSION, {
    location: { href: "http://x/page", origin: "http://x" }, URL,
    HTMLScriptElement: { prototype: { noModule: false } },
    performance: { getEntriesByType: kind => (kind === "resource" ? [{ name: "http://x/a.js", responseEnd: 1, initiatorType: "script" }] : [{ type: "navigate", responseEnd: 1, domContentLoadedEventEnd: 1, loadEventStart: 0, loadEventEnd: 0 }]) },
    document: { readyState: "interactive", images: [], querySelectorAll: () => [] },
  })));
  assert.equal(probe.resourceCount, 1);
  assert.equal("resourceEntryCount" in probe, false, "no duplicated counter");
  assert.equal("documentStarts" in probe, false, "one source of truth: the marks themselves");
});

test("W52: a live control must prove which build it measured", async () => {
  const { verifyServedBuild, localBuildId } = await import("../scripts/lib/build-identity.mjs");
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");

  const id = "J17vqiEMFZ32kNzcQr_NU";
  const asked = [];
  const { mkdtempSync: mkdtemp, writeFileSync: writeFile, mkdirSync: mkdir } = await import("node:fs");
  const { tmpdir: tmp } = await import("node:os");
  const { join: joinPath } = await import("node:path");
  const tree = mkdtemp(joinPath(tmp(), "dmr-w53-tree-"));
  mkdir(joinPath(tree, ".next", "static", id), { recursive: true });
  const manifestBody = "self.__BUILD_MANIFEST = {};";
  writeFile(joinPath(tree, ".next", "static", id, "_buildManifest.js"), manifestBody);
  // R80: посторонний сервер отвечает 200 на любой адрес — код сам по себе
  // ничего не удостоверяет, сравнивается содержимое.
  const fetchStatus = (status, body = manifestBody) => async url => { asked.push(url); return { status, text: async () => body }; };

  const same = await verifyServedBuild("http://x:3920/", id, fetchStatus(200), tree);
  assert.deepEqual(same, { expected: id, status: 200, matches: true, reason: "served build manifest is byte-identical to the working tree" });
  assert.equal(asked[0], `http://x:3920/_next/static/${id}/_buildManifest.js`);

  // Замерено живьём: чужая сборка отвечает 404 на этот адрес.
  const foreign = await verifyServedBuild("http://x:3919", id, fetchStatus(404), tree);
  assert.equal(foreign.matches, false);
  assert.match(foreign.reason, /FOREIGN BUILD/);

  // Всё прочее — UNMEASURED, никогда не совпадение.
  for (const status of [500, 302, 403]) {
    const row = await verifyServedBuild("http://x", id, fetchStatus(status), tree);
    assert.equal(row.matches, null, `status ${status} must not be read as a match`);
  }
  const threw = await verifyServedBuild("http://x", id, async () => { throw new Error("ECONNREFUSED"); }, tree);
  assert.equal(threw.matches, null);
  assert.match(threw.reason, /ECONNREFUSED/);
  assert.equal((await verifyServedBuild("http://x", null, fetchStatus(200), tree)).matches, null);
  assert.equal((await verifyServedBuild("http://x", "", fetchStatus(200), tree)).matches, null);
  assert.equal((await verifyServedBuild("http://x", id, undefined)).matches, null);

  // Идентификатор читается из дерева; отсутствие сборки — null, не пустая строка.
  const root = mkdtempSync(join(tmpdir(), "dmr-build-id-"));
  assert.equal(localBuildId(root), null);
  mkdirSync(join(root, ".next"));
  writeFileSync(join(root, ".next/BUILD_ID"), "  abc123\n");
  assert.equal(localBuildId(root), "abc123");
  writeFileSync(join(root, ".next/BUILD_ID"), "   \n");
  assert.equal(localBuildId(root), null);
});

test("W53: readiness means a verified build, not any server answering 200", async () => {
  const { verifyServedBuild, waitForVerifiedServer } = await import("../scripts/lib/build-identity.mjs");
  const { mkdtempSync, writeFileSync, mkdirSync, readFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createHash } = await import("node:crypto");

  // Замерено живьём: посторонний сервер ответил на первой попытке за 54 мс,
  // и прежний цикл готовности принял его за свой.
  const race = JSON.parse(readFileSync(
    new URL("../docs/supermax/AUDITS/evidence/round80/readiness-race.json", import.meta.url), "utf8"));
  assert.equal(race.verdict, "FOREIGN_SERVER_ACCEPTED_AS_READY");
  assert.equal(race.oldPredicateReady, true);
  assert.equal(race.answeredBy, "FOREIGN SERVER");
  assert.equal(race.attempts, 1);
  assert.equal(race.servedBuildIdentity.matches, false);
  assert.match(race.servedBuildIdentity.reason, /content differs/);
  // Отрицательный контроль живьём: своя сборка на свободном порту принимается.
  assert.equal(race.newReadiness.accepted, false);
  assert.match(race.newReadiness.error, /FOREIGN BUILD/);
  assert.equal(race.ownBuildAccepted, true, "a gate that only rejects is useless");
  assert.equal(race.ownReadiness.matches, true);

  const id = "buildid80";
  const tree = mkdtempSync(join(tmpdir(), "dmr-w53-"));
  mkdirSync(join(tree, ".next", "static", id), { recursive: true });
  const body = "self.__BUILD_MANIFEST = {\"pages\":{}};";
  writeFileSync(join(tree, ".next", "static", id, "_buildManifest.js"), body);
  const manifestUrl = `/_next/static/${id}/_buildManifest.js`;

  // Посторонний сервер: 200 на всё, включая манифест, но содержимое другое.
  const impostor = async () => ({ ok: true, status: 200, text: async () => "FOREIGN SERVER" });
  const honest = async url => ({ ok: true, status: url.endsWith(manifestUrl) ? 200 : 200, text: async () => body });

  // Прошлая проверка (только код) обманывалась; новая — нет.
  const fooled = await verifyServedBuild("http://x", id, async () => ({ status: 200, text: async () => "FOREIGN SERVER" }), tree);
  assert.equal(fooled.matches, false);
  assert.match(fooled.reason, /200 was returned but the manifest content differs/);
  const real = await verifyServedBuild("http://x", id, honest, tree);
  assert.equal(real.matches, true);
  assert.equal(createHash("sha256").update(Buffer.from(body, "utf8")).digest("hex"),
    createHash("sha256").update(readFileSync(join(tree, ".next", "static", id, "_buildManifest.js"))).digest("hex"));

  // Готовность: чужой сервер отвергается сразу, а не после бюджета.
  let calls = 0;
  const counting = async url => { calls++; return impostor(url); };
  await assert.rejects(waitForVerifiedServer("http://x", {
    server: { exitCode: null }, expected: id, root: tree, attempts: 5, delayMs: 0, fetchImpl: counting, sleep: async () => {},
  }), /FOREIGN BUILD/);
  assert.ok(calls <= 2, "a foreign build must fail on the first answer, not after the whole budget");

  // Свой сервер принимается.
  const okIdentity = await waitForVerifiedServer("http://x", {
    server: { exitCode: null }, expected: id, root: tree, attempts: 3, delayMs: 0, fetchImpl: honest, sleep: async () => {},
  });
  assert.equal(okIdentity.matches, true);

  // Умерший свой процесс — ошибка, а не «ждём дальше».
  await assert.rejects(waitForVerifiedServer("http://x", {
    server: { exitCode: 1 }, expected: id, root: tree, attempts: 3, delayMs: 0, fetchImpl: honest, sleep: async () => {},
  }), /exited with code 1/);
  const boom = new Error("spawn failed");
  await assert.rejects(waitForVerifiedServer("http://x", {
    server: { exitCode: null, error: boom }, expected: id, root: tree, attempts: 3, delayMs: 0, fetchImpl: honest, sleep: async () => {},
  }), /spawn failed/);

  // Несовпадение показаний к концу бюджета — UNMEASURED и падение, не проход.
  await assert.rejects(waitForVerifiedServer("http://x", {
    server: { exitCode: null }, expected: id, root: tree, attempts: 2, delayMs: 0,
    fetchImpl: async () => ({ ok: true, status: 500, text: async () => "" }), sleep: async () => {},
  }), /never served a verified build/);
  // Нет идентификатора сборки — тоже падение, а не молчаливый проход.
  await assert.rejects(waitForVerifiedServer("http://x", {
    server: { exitCode: null }, expected: null, root: tree, attempts: 2, delayMs: 0, fetchImpl: honest, sleep: async () => {},
  }), /never served a verified build/);
});

test("W54: a claimed revision is not a measurement, and every preview proves its build", async () => {
  const { measureRevisionClaim } = await import("../scripts/lib/build-identity.mjs");
  const { readFileSync: read, mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createHash } = await import("node:crypto");

  // Живой контроль на настоящих серверах: своё дерево, ложное заявление,
  // отсутствие заявления и посторонний сервер, отвечающий 200 на всё.
  const live = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round81/revision-claim.json", import.meta.url), "utf8"));
  assert.equal(live.verdict, "CLAIM_SEPARATED_FROM_OBSERVATION");
  assert.deepEqual(live.verdicts, {
    ownClaimVerified: true, falseClaimCaught: true, noClaimIsUnverified: true,
    foreignNeverConfirmed: true, everyDocumentHashed: true, foreignDocumentDiffers: true,
  });
  // В улике лежат суждения, а не сетевой текст (CodeQL js/http-to-file-access).
  assert.match(live.persisted, /judgements only/);
  assert.equal(live.rows[0].verified, true);
  assert.equal(live.rows[0].verdict, "OWN_BUILD_CLAIM_MATCHES_HEAD");
  assert.equal(live.rows[1].verified, false, "a claim contradicting the served build must be caught");
  assert.equal(live.rows[1].verdict, "FALSE_CLAIM");
  assert.equal(live.rows[2].verified, null);
  assert.equal(live.rows[2].verdict, "NO_CLAIM");
  assert.equal(live.rows[3].verified, null, "a foreign build can never confirm a claim");
  assert.equal(live.rows[3].verdict, "FOREIGN_BUILD_UNVERIFIED");
  assert.equal(live.rows[3].servedMatches, false);
  // Заявление и наблюдение — разные величины: у чужого сервера иной документ.
  assert.equal(live.rows[0].documentDiffersFromOwn, false);
  assert.equal(live.rows[3].documentDiffersFromOwn, true);
  for (const row of live.rows) assert.equal(row.documentRead, true);

  const id = "buildid81";
  const tree = mkdtempSync(join(tmpdir(), "dmr-w54-"));
  mkdirSync(join(tree, ".next", "static", id), { recursive: true });
  const manifest = "self.__BUILD_MANIFEST = {};";
  writeFileSync(join(tree, ".next", "static", id, "_buildManifest.js"), manifest);
  const head = "1111111111111111111111111111111111111111";
  const ownFetch = async url => ({
    status: 200, ok: true,
    text: async () => (url.includes("_buildManifest") ? manifest : "<html>own</html>"),
  });

  const confirmed = await measureRevisionClaim({ base: "http://x", claimed: head, expected: id, root: tree, headRevision: head, fetchImpl: ownFetch });
  assert.equal(confirmed.verified, true);
  assert.equal(confirmed.claimed, head);
  assert.equal(confirmed.document.bytes, "<html>own</html>".length);
  // Наблюдение должно быть настоящим хешем, а не сохранённым полем в улике.
  assert.match(confirmed.document.sha256, /^[0-9a-f]{64}$/);
  assert.equal(confirmed.document.sha256,
    createHash("sha256").update(Buffer.from("<html>own</html>", "utf8")).digest("hex"));
  assert.equal(confirmed.document.reason, "served document hashed as measured");

  // Чужая сборка НЕ подтверждает заявление даже если оно равно HEAD.
  // Этот случай исполняется, а не читается из улики: иначе мутация выживает.
  const foreignFetch = async url => ({
    status: url.includes("_buildManifest") ? 404 : 200, ok: true,
    text: async () => (url.includes("_buildManifest") ? "" : "<html>foreign</html>"),
  });
  const foreignClaim = await measureRevisionClaim({ base: "http://x", claimed: head, expected: id, root: tree, headRevision: head, fetchImpl: foreignFetch });
  assert.equal(foreignClaim.servedIdentity.matches, false);
  assert.equal(foreignClaim.verified, null, "a foreign build must never confirm a claim, even a matching one");
  // Содержимое отличается при том же коде 200 — тоже чужая сборка.
  const impostorFetch = async url => ({
    status: 200, ok: true, text: async () => (url.includes("_buildManifest") ? "self.__BUILD_MANIFEST = {fake};" : "<html>foreign</html>"),
  });
  const impostorClaim = await measureRevisionClaim({ base: "http://x", claimed: head, expected: id, root: tree, headRevision: head, fetchImpl: impostorFetch });
  assert.equal(impostorClaim.servedIdentity.matches, false);
  assert.equal(impostorClaim.verified, null);

  // Порт служит этим деревом, но названа другая ревизия — ловится.
  const liar = await measureRevisionClaim({ base: "http://x", claimed: "2".repeat(40), expected: id, root: tree, headRevision: head, fetchImpl: ownFetch });
  assert.equal(liar.verified, false);
  assert.match(liar.reason, /FALSE CLAIM/);

  // Пробелы не считаются заявлением; пустое заявление — UNVERIFIED, не проход.
  for (const claimed of [null, "", "   ", undefined, 42]) {
    const row = await measureRevisionClaim({ base: "http://x", claimed, expected: id, root: tree, headRevision: head, fetchImpl: ownFetch });
    assert.equal(row.verified, null, `claim ${JSON.stringify(claimed)} must stay UNVERIFIED`);
    assert.equal(row.claimed, null);
  }

  // Без HEAD дерева подтвердить нечем — тоже UNVERIFIED.
  const noHead = await measureRevisionClaim({ base: "http://x", claimed: head, expected: id, root: tree, headRevision: null, fetchImpl: ownFetch });
  assert.equal(noHead.verified, null);

  // Нечитаемый документ — UNMEASURED, а не молчаливый ноль.
  const broken = await measureRevisionClaim({
    base: "http://x", claimed: head, expected: id, root: tree, headRevision: head,
    fetchImpl: async url => (url.includes("_buildManifest") ? { status: 200, text: async () => manifest } : { status: 200 }),
  });
  assert.equal(broken.document.sha256, null);
  assert.match(broken.document.reason, /UNMEASURED/);
  const thrown = await measureRevisionClaim({
    base: "http://x", claimed: head, expected: id, root: tree, headRevision: head,
    fetchImpl: async url => { if (!url.includes("_buildManifest")) throw new Error("ECONNRESET"); return { status: 200, text: async () => manifest }; },
  });
  assert.equal(thrown.document.sha256, null);
  assert.match(thrown.document.reason, /ECONNRESET/);
  // Отказ запроса обязан читаться как отказ, а не как измерение.
  assert.match(thrown.document.reason, /request failed/);
  assert.match(thrown.document.reason, /UNMEASURED/);
  assert.doesNotMatch(thrown.document.reason, /^measured/);
  assert.match(broken.document.reason, /UNMEASURED/);

  // Все три точки подъёма превью обязаны удостоверяать сборку.
  for (const file of ["run-contrast-audit.mjs", "assistive-audit.mjs", "ios-safari-audit.mjs"]) {
    const source = read(new URL(`../scripts/${file}`, import.meta.url), "utf8");
    assert.match(source, /waitForVerifiedServer/, `${file} must wait for a verified build`);
    assert.doesNotMatch(source, /if \(\(await fetch\(base\)\)\.ok\) \{ ready = true/, `${file} must not accept any 200 as readiness`);
  }
  // Визуальный аудит отделяет заявление от наблюдения и проваливает ложь.
  const visual = read(new URL("../scripts/visual-acceptance-audit.mjs", import.meta.url), "utf8");
  assert.match(visual, /measureRevisionClaim/);
  assert.match(visual, /revisionClaim\.verified === false/);
});

test("W55: an incomplete lazy image is not a load holder, and the eager control proves the instrument", async () => {
  const { readFileSync: read } = await import("node:fs");
  const live = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round81/lazy-image-holder.json", import.meta.url), "utf8"));

  // Хостовое наблюдение: 30 незавершённых ленивых узлов при пустом suspected.
  assert.equal(live.hostedObservation.loadFired, false);
  assert.equal(live.hostedObservation.lazyIncomplete, 30);
  assert.equal(live.hostedObservation.declaredImages, 0);
  assert.deepEqual(live.hostedObservation.suspected, []);

  // Опровержение относится ТОЛЬКО к Chromium: на хосте падает Safari, а WebKit
  // здесь не установлен. Переносить вывод на другой движок нельзя.
  assert.match(live.engine, /^Chromium /);
  assert.match(live.engineScope, /Chromium only/);
  assert.match(live.safariVerdict, /^UNKNOWN/);
  assert.equal(live.codeChanged, false);
  // Гипотеза ОПРОВЕРГНУТА в Chromium, а не принята на веру.
  assert.equal(live.offscreenVerdict, "LAZY_IMAGE_NEVER_FETCHED_OFFSCREEN");
  assert.equal(live.inViewportVerdict, "LAZY_IN_VIEWPORT_DOES_NOT_HOLD_LOAD");
  // Положительный контроль обязан держать load — иначе опыт ничего не значит.
  assert.equal(live.eagerControl, "EAGER_HOLDS_LOAD");
  assert.equal(live.instrumentBlindSpotConfirmed, false);

  const offscreen = live.rows.find(row => row.case === "lazy offscreen");
  const inViewport = live.rows.find(row => row.case === "lazy IN viewport");
  const eager = live.rows.find(row => row.loading === "eager");
  // Вне поля зрения ленивый узел вообще не запрашивается.
  assert.equal(offscreen.imageRequests, 0);
  assert.equal(offscreen.loadFired, true);
  assert.equal(offscreen.imageComplete, false);
  // В поле зрения он запрашивается, но load всё равно наступает.
  assert.equal(inViewport.imageRequests, 1);
  assert.equal(inViewport.loadFired, true);
  assert.equal(inViewport.imageComplete, false);
  // Тот же незавершённый ответ, но eager — load НЕ наступает. Разница в loading.
  assert.equal(eager.imageRequests, 1);
  assert.equal(eager.loadFired, false);
  assert.equal(eager.readyState, "interactive");
  assert.equal(eager.holdsLoad, true);

  // Исключение ленивых из арифметики держателей оправдано измерением.
  const source = read(new URL("../scripts/lib/load-diagnostics.mjs", import.meta.url), "utf8");
  assert.match(source, /images: eager\.length/);
  assert.match(source, /const eager = all\.filter\(i => i\.loading !== 'lazy'\)/);
});

test("W56: a build id reaches the network only through a constant alphabet", async () => {
  const { safeBuildId, verifyServedBuild } = await import("../scripts/lib/build-identity.mjs");
  const { readFileSync: read } = await import("node:fs");

  // Хост назвал js/file-access-to-http: значение с диска попадало в адрес
  // запроса. Каждый символ результата берётся из постоянного алфавита.
  for (const good of ["3ZHRj5OeiLnP7M4e2x7B6", "abc-DEF_123", "a"]) {
    assert.equal(safeBuildId(good), good);
  }
  // Обход пути, разделители и управляющие символы отвергаются целиком.
  for (const bad of ["../../etc/passwd", "a/b", "a?b", "a#b", "a b", "a\nb", "a\r\nHost: x", "", "x".repeat(65), null, undefined, 42, {}]) {
    assert.equal(safeBuildId(bad), null, `unsafe build id ${JSON.stringify(bad)} must be refused`);
  }

  // Отказ происходит ДО запроса: небезопасный идентификатор не уходит в сеть.
  let calls = 0;
  const counting = async () => { calls++; return { status: 200, text: async () => "" }; };
  const refused = await verifyServedBuild("http://x", "../../etc/passwd", counting);
  assert.equal(calls, 0, "an unsafe build id must never reach the network");
  assert.equal(refused.matches, null);
  assert.match(refused.reason, /not a plain identifier: UNMEASURED/);

  // M169 (взять символ из входа, а не из алфавита) эквивалентен по поведению:
  // для любого символа алфавита A[A.indexOf(ch)] === ch. Убивать его нечем и
  // не нужно — форма с константой нужна статическому анализу, а не поведению.
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
  for (const character of alphabet) assert.equal(alphabet[alphabet.indexOf(character)], character);

  // Находка хоста зафиксирована как улика, а не пересказана по памяти.
  const findings = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round81/codeql-js-findings.json", import.meta.url), "utf8"));
  assert.equal(findings.findings.length, 2);
  assert.deepEqual(findings.findings.map(f => f.rule).sort(), ["js/file-access-to-http", "js/http-to-file-access"]);
  assert.ok(findings.findings.every(f => /build-identity\.mjs|readiness-race\.mjs/.test(f.file)),
    "both hosted findings were in my own code");

  // Сетевое тело больше не пишется в улику дословно.
  const race = read(new URL("../docs/supermax/AUDITS/evidence/round80/readiness-race.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(race, /answeredBy = \(await response\.text\(\)\)\.slice/);
  assert.match(race, /=== "FOREIGN SERVER" \? "FOREIGN SERVER" : "OTHER"/);
});

test("W57: an evidence receipt is read whole and verified, never partially", async () => {
  const { parseManifest, assembleChunks, decodeReceipt, receiptCheckRunIds } = await import("../scripts/lib/evidence-receipt.mjs");
  const { gzipSync } = await import("node:zlib");
  const { createHash } = await import("node:crypto");
  const { readFileSync: read } = await import("node:fs");

  // Настоящая улика хоста: 1385 фрагментов в ДВУХ check-run. Ручной разбор
  // дважды обманывался — сначала обрезкой, затем первой страницей из пяти.
  const live = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round82/receipt-read.json", import.meta.url), "utf8"));
  assert.equal(live.chunks, 1385);
  assert.equal(live.annotationsRead, 1385);
  assert.deepEqual(live.parts, [144844090449, 144844094608]);
  assert.equal(live.sha256Verified, true);
  assert.equal(live.bytes, 4152713);
  // Улика доказывает, что моя проверка готовности W54 исполнилась на хосте.
  assert.equal(live.buildIdentity.matches, true);
  assert.match(live.buildIdentity.reason, /byte-identical/);

  const payload = { summary: { note: "receipt" }, scans: [], screenshots: [] };
  const bytes = gzipSync(Buffer.from(JSON.stringify(payload), "utf8"));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const base64 = bytes.toString("base64");
  const size = 40;
  const pieces = base64.match(new RegExp(`.{1,${size}}`, "g"));
  const manifest = { revision: "a".repeat(40), sha256, encoding: "gzip+base64", chunks: pieces.length, bytes: bytes.length };
  const annotations = pieces.map((message, index) => ({ title: `chunk-${String(index + 1).padStart(4, "0")}`, message }));

  const decoded = decodeReceipt({ manifest, annotations });
  assert.deepEqual(decoded.payload, payload);
  assert.equal(decoded.sha256, sha256);

  // Порядок берётся из заголовка, а не из порядка выдачи.
  const shuffled = [...annotations].reverse();
  assert.deepEqual(decodeReceipt({ manifest, annotations: shuffled }).payload, payload);

  // Недостающий фрагмент — ошибка, а не частичный результат.
  assert.throws(() => decodeReceipt({ manifest, annotations: annotations.slice(0, -1) }), /Incomplete evidence: 1 of/);
  // Разрыв нумерации ловится даже при верном количестве.
  const gapped = annotations.map((row, index) => (index === 2 ? { ...row, title: "chunk-9999" } : row));
  assert.throws(() => decodeReceipt({ manifest, annotations: gapped }), /Incomplete evidence/);
  // Дубликат фрагмента — ошибка.
  assert.throws(() => decodeReceipt({ manifest, annotations: [...annotations, annotations[0]] }), /Duplicate evidence chunk/);
  // Подмена содержимого при том же числе фрагментов — ошибка по хешу.
  const tampered = annotations.map((row, index) => (index === 1 ? { ...row, message: "A".repeat(row.message.length) } : row));
  assert.throws(() => decodeReceipt({ manifest, annotations: tampered }), /sha256 mismatch/);
  // Обрезанный поток с верным хешем невозможен, но число байт тоже сверяется.
  assert.throws(() => decodeReceipt({ manifest: { ...manifest, bytes: bytes.length + 1 }, annotations }), /byte count mismatch/);
  // ОБРЕЗАННЫЙ поток с хешем, пересчитанным по обрезанным байтам: проверка
  // хеша проходит, поэтому распаковка обязана упасть сама. Без этого случая
  // мутация с finishFlush=Z_SYNC_FLUSH выживает и выдаёт половину улики.
  const truncated = bytes.subarray(0, bytes.length - 8);
  const truncated64 = truncated.toString("base64");
  const truncatedPieces = truncated64.match(/.{1,40}/g);
  assert.throws(() => decodeReceipt({
    manifest: { ...manifest, chunks: truncatedPieces.length, bytes: truncated.length,
      sha256: createHash("sha256").update(truncated).digest("hex") },
    annotations: truncatedPieces.map((message, index) => ({ title: `chunk-${String(index + 1).padStart(4, "0")}`, message })),
  }), /not a complete gzip stream/);

  // Не-gzip содержимое с пересчитанным хешем — всё равно ошибка.
  const plain = Buffer.from("not gzip", "utf8");
  const plain64 = plain.toString("base64");
  assert.throws(() => decodeReceipt({
    manifest: { ...manifest, chunks: 1, bytes: plain.length, sha256: createHash("sha256").update(plain).digest("hex") },
    annotations: [{ title: "chunk-0001", message: plain64 }],
  }), /not a complete gzip stream/);

  // Манифест без обязательных полей не принимается за улику.
  assert.equal(parseManifest(undefined), null);
  assert.equal(parseManifest("not json"), null);
  assert.equal(parseManifest(JSON.stringify({ encoding: "gzip+base64", chunks: 0, sha256 })), null);
  assert.equal(parseManifest(JSON.stringify({ encoding: "raw", chunks: 1, sha256 })), null);
  assert.equal(parseManifest(JSON.stringify({ encoding: "gzip+base64", chunks: 1, sha256: "zz" })), null);
  assert.equal(parseManifest(JSON.stringify(manifest)).chunks, pieces.length);
  assert.throws(() => decodeReceipt({ manifest: null, annotations }), /No evidence manifest/);

  // Все объявленные части обязательны к чтению.
  assert.deepEqual(receiptCheckRunIds({ parts: [{ id: 1 }, { id: 2 }] }, 1), [1, 2]);
  assert.deepEqual(receiptCheckRunIds({}, 7), [7]);
  assert.throws(() => assembleChunks([], manifest), /Incomplete evidence/);

  // Идентификаторы частей приходят из удалённого манифеста и попадают в
  // аргумент команды: всё, кроме целого положительного числа, отвергается.
  for (const bad of ["--help", "1; rm -rf /", "1\n--flag", 0, -1, 1.5, null, undefined, {}, NaN]) {
    assert.throws(() => receiptCheckRunIds({ parts: [{ id: bad }] }, 1), /Invalid evidence check-run id/);
  }
  assert.throws(() => receiptCheckRunIds({}, "--help"), /Invalid evidence check-run id/);

  // Владелец/имя репозитория тоже уходит в аргумент: ведущее тире и пробелы
  // отвергаются целиком, а не экранируются на месте.
  const { safeRepository, readAllAnnotations } = await import("../scripts/read-evidence-receipt.mjs");
  assert.equal(safeRepository("FedorMilovanov/DeepMovieReview"), "FedorMilovanov/DeepMovieReview");
  for (const bad of ["--upload-pack=x/y", "a/b c", "a/b\nc", "/abs/path", "a/", "/b", "a//b", "", null, 42]) {
    assert.equal(safeRepository(bad), null, `unsafe repository ${JSON.stringify(bad)} must be refused`);
  }
  // Негодный идентификатор не доходит до обращения к сети.
  let fetched = 0;
  assert.throws(() => readAllAnnotations("--help", () => { fetched++; return []; }), /Invalid check-run id/);
  assert.equal(fetched, 0);

  // Первая страница НИКОГДА не считается целым: чтение идёт до пустой.
  const { safeApiPath } = await import("../scripts/read-evidence-receipt.mjs");
  const pages = { 1: [{ title: "chunk-0001" }], 2: [{ title: "chunk-0002" }], 3: [] };
  const asked = [];
  const all = readAllAnnotations(123, page => { asked.push(page); return pages[page]; });
  assert.deepEqual(asked, [1, 2, 3]);
  assert.equal(all.length, 2);
  // Ровно заполненная последняя страница не останавливает чтение.
  const full = readAllAnnotations(123, page => (page <= 2 ? [{ title: `chunk-000${page}` }] : []));
  assert.equal(full.length, 2);

  // Путь API принимает только постоянную форму с целыми числами.
  assert.equal(safeApiPath("/check-runs/123"), "/check-runs/123");
  assert.equal(safeApiPath("/check-runs/123/annotations?per_page=100&page=2"), "/check-runs/123/annotations?per_page=100&page=2");
  for (const bad of ["/check-runs/--help", "/check-runs/1; rm -rf /", "/check-runs/1/annotations?per_page=100&page=1 x",
    "/repos/x/y", "/check-runs/", "/check-runs/1/../../secrets", "", null, 42]) {
    assert.equal(safeApiPath(bad), null, `unsafe API path ${JSON.stringify(bad)} must be refused`);
  }
});

test("W58: the hosted iOS failure is browser setup, and its blind spot is recorded", async () => {
  const { readFileSync: read } = await import("node:fs");
  const diagnosis = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round82/ios-onboarding-failure.json", import.meta.url), "utf8"));

  // Моя проверка готовности W54 исполнилась на хосте и прошла, а не только локально.
  assert.equal(diagnosis.readinessGatePassedOnHost, true);
  assert.equal(diagnosis.readinessGate.matches, true);
  // Провал — в нативном Safari, а не в продукте: жестов продукта не было вовсе.
  assert.match(diagnosis.failure, /Safari native onboarding remained visible/);
  assert.equal(diagnosis.productGesturesExercised, 0);
  assert.equal(diagnosis.xcodebuildExit, 65);
  assert.equal(diagnosis.timedOut, false);
  // Слепое пятно: снимка блокирующей накладки в улике нет.
  assert.equal(diagnosis.screenshotsInReceipt, 0);
  assert.match(diagnosis.undetermined, /animating out or genuinely stuck/);
  assert.match(diagnosis.notClaimed, /no product defect is shown/);

  // Диагноз не меняет вердикт: добавлены только снимки на пути провала.
  const swift = read(new URL("../scripts/ios-native-ui/Tests/NativeGestureTests.swift", import.meta.url), "utf8");
  assert.match(swift, /capture\("DMR-safari-onboarding-before-close"\)/);
  assert.match(swift, /capture\("DMR-safari-onboarding-after-close"\)/);
  // Само утверждение осталось прежним — ожидание не добавлено наугад.
  assert.match(swift, /XCTAssertFalse\(safariOnboarding\.exists,\s*\n\s*"Safari native onboarding remained visible after a real Close tap"\)/);

  // Вердикт хоста прочитан целиком, и находки CodeQL действительно сняты.
  const verdict = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round82/ci-verdict-21b9aab.json", import.meta.url), "utf8"));
  assert.equal(verdict.verified.codeqlJavascriptFindingFixed, true);
  const byName = Object.fromEntries(verdict.jobs.map(job => [job.name, job.conclusion]));
  assert.equal(byName["Full CodeQL (javascript)"], "success");
  assert.equal(byName["Native iOS Safari"], "failure");
  // Подпись задержки load на этой голове НЕ повторилась ни в одном канале.
  assert.equal(byName["app-shell"], "success");
  assert.equal(byName["Actual AT (macos-15)"], "success");
});

test("W59: a successful load records a comparable baseline without touching the failure budget", async () => {
  const { gotoWithLoadDiagnostics, loadBaselineSnapshot, resetLoadBaselines, compactLoadBaseline,
    recordLoadBaseline, LOAD_BASELINE_LIMIT, LOAD_DIAGNOSTIC_LIMIT } = await import("../scripts/lib/load-diagnostics.mjs");
  const { readFileSync: read } = await import("node:fs");

  // Живая база на своей сборке: тот же маршрут, где на хосте падал WebKit.
  const live = JSON.parse(read(
    new URL("../docs/supermax/AUDITS/evidence/round83/engine-baseline.json", import.meta.url), "utf8"));
  assert.equal(live.verdict, "SUCCESS_BASELINE_COMPARABLE");
  assert.deepEqual(live.verdicts, {
    everyBaselineLoadFired: true, everyBaselineHasSizeCounts: true, bufferBounded: true,
    sameRouteAsHostedFailure: true, failureBudgetUntouched: true,
  });
  assert.match(live.engine, /^Chromium /);
  assert.match(live.engineScope, /WebKit is not installed/);
  assert.equal(live.buildIdentity.matches, true);
  // Здоровый Chromium не даёт нулевых размеров вовсе — в отличие от Apple-движков.
  const chromiumEntry = live.entries.find(entry => entry.route.includes("/article"));
  assert.equal(chromiumEntry.zeroResponseCount, 0);
  assert.equal(chromiumEntry.sizeReportingByKind.scripts.zero, 0);
  assert.ok(chromiumEntry.sizeReportingByKind.scripts.nonZero > 0);
  // Хостовые провалы обоих Apple-движков зафиксированы рядом для сравнения.
  assert.equal(live.hostedFailure.webkit.loadFired, false);
  assert.equal(live.hostedFailure.nativeSafari.loadFired, false);
  assert.ok(live.hostedFailure.webkit.zeroResponseCount > 0);
  assert.ok(live.hostedFailure.nativeSafari.zeroResponseCount > 0);

  // Бюджет аннотации отказа не изменился ради нового поля.
  assert.equal(LOAD_DIAGNOSTIC_LIMIT, 1200);
  assert.equal(live.failureBudgetUnchanged, 1200);

  // Компактная база не тащит массивы: только счётчики.
  const compact = compactLoadBaseline({ loadFired: true, readyState: "complete", zeroResponseCount: 0,
    sameOriginEntryCount: 20, sizeReportingByKind: { scripts: { entries: 10, nonZero: 10, zero: 0 } },
    unattributedEntries: [{ name: "big" }], resources: [{ name: "big" }] },
  { url: "http://x/films/a?spoilers=none", waitUntil: "load", elapsedMs: 123.6 });
  assert.deepEqual(Object.keys(compact).sort(), ["elapsedMs", "loadFired", "probeError", "readyState",
    "route", "sameOriginEntryCount", "sizeReportingByKind", "waitUntil", "zeroResponseCount"]);
  assert.equal(compact.route, "/films/a?spoilers=none");
  assert.equal(compact.elapsedMs, 124);
  // Нечитаемый прибор — UNMEASURED, а не выдуманный ноль.
  const unreadable = compactLoadBaseline({ probeError: "crashed" }, { url: "http://x/a", elapsedMs: NaN });
  assert.equal(unreadable.loadFired, null);
  assert.equal(unreadable.zeroResponseCount, null);
  assert.equal(unreadable.elapsedMs, null);
  assert.equal(unreadable.probeError, "crashed");

  // Буфер ограничен и отсекает старое, а не растёт без предела.
  resetLoadBaselines();
  for (let index = 0; index < LOAD_BASELINE_LIMIT + 5; index++) recordLoadBaseline({ route: `/r${index}` });
  const snapshot = loadBaselineSnapshot();
  assert.equal(snapshot.length, LOAD_BASELINE_LIMIT);
  assert.equal(snapshot[0].route, "/r5");
  // Снимок — копия: правка снаружи не портит буфер.
  snapshot[0].route = "tampered";
  assert.equal(loadBaselineSnapshot()[0].route, "/r5");
  resetLoadBaselines();
  assert.deepEqual(loadBaselineSnapshot(), []);

  // Флаг baseline не уходит в Playwright и не включается сам собой.
  const seen = [];
  const fakePage = { goto: async (url, options) => { seen.push(options); return { ok: true }; },
    evaluate: async () => ({ loadFired: true, readyState: "complete", zeroResponseCount: 0, sameOriginEntryCount: 1, sizeReportingByKind: {} }) };
  await gotoWithLoadDiagnostics(fakePage, "http://x/plain", { waitUntil: "load" });
  assert.deepEqual(loadBaselineSnapshot(), [], "no baseline unless explicitly requested");
  await gotoWithLoadDiagnostics(fakePage, "http://x/with", { waitUntil: "load", baseline: true });
  assert.equal(loadBaselineSnapshot().length, 1);
  assert.ok(seen.every(options => !("baseline" in options)), "our flag must not reach page.goto");
  assert.equal(seen[0].waitUntil, "load");
  resetLoadBaselines();

  // Аудит действительно публикует базу и запрашивает её на маршруте отказа.
  const audit = read(new URL("../scripts/mobile-path-audit.mjs", import.meta.url), "utf8");
  assert.match(audit, /spoilers=\$\{level\}`, \{ waitUntil: "load", baseline: true \}/);
  assert.match(audit, /report\.loadBaselines = loadBaselineSnapshot\(\)/);
});
