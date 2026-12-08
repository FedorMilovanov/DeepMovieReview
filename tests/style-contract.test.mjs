import { expectedDocument404Log } from "../scripts/lib/browser-audit-exceptions.mjs";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { hasUnprefixedDeclaration } from "../scripts/lib/style-compat.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

test("rendered contrast saves the exact PNG pair and pixel geometry for a failed capture", async () => {
  const { PNG } = await import("pngjs");
  const { inspectContrastCapture } = await import("../scripts/lib/contrast-capture-inspection.mjs");
  const { writeContrastCapture } = await import("../scripts/lib/rendered-contrast.mjs");
  const directory = mkdtempSync(join(tmpdir(), "dmr-contrast-capture-"));
  const frame = alphas => {
    const image = new PNG({ width: 2, height: 1 });
    image.data.set([12, 34, 56, alphas[0], 78, 90, 12, alphas[1]]);
    return PNG.sync.write(image);
  };
  const original = frame([255, 255]), background = frame([254, 255]);
  try {
    const files = writeContrastCapture(directory, "webkit-390-0-page-0", original, background, {
      scan: "webkit-390-0-page",
      browser: "webkit",
      tile: 0,
      phase: "foreground-mask",
      status: "background-validation-error",
      error: { name: "AssertionError", message: "Background PNG must be opaque" },
      viewport: { width: 2, height: 1 },
      boxes: [{ id: 7, line: 1, sample: { x: 0, y: 0, width: 2, height: 1 }, foreground: [255, 255, 255, 1] }],
    });
    assert.deepEqual(readFileSync(join(directory, files.original)), original);
    assert.equal(PNG.sync.read(readFileSync(join(directory, files.background))).data[3], 254);
    const manifest = JSON.parse(readFileSync(join(directory, files.capture), "utf8"));
    assert.equal(manifest.schema, "dmr-rendered-contrast-capture/v1");
    assert.equal(manifest.status, "background-validation-error");
    assert.deepEqual(manifest.error, { name: "AssertionError", message: "Background PNG must be opaque" });
    assert.deepEqual(manifest.boxes[0].sample, { x: 0, y: 0, width: 2, height: 1 });
    assert.equal(manifest.original.sha256, files.originalSha256);
    assert.equal(manifest.background.sha256, files.backgroundSha256);
    const inspection = inspectContrastCapture(join(directory, files.capture));
    assert.deepEqual(inspection.captureError, { name: "AssertionError", message: "Background PNG must be opaque" });
    assert.equal(inspection.leakedBoxIds, null, "a failed capture does not claim completed isolation");
    assert.equal(inspection.background.alpha.nonOpaquePixels, 1);
    assert.deepEqual(inspection.background.alpha.firstNonOpaque, { x: 0, y: 0, alpha: 254 });
    assert.equal(inspection.sampledRanges[0].nonOpaquePixels, 1);
    assert.deepEqual(inspection.sampledRanges[0].firstNonOpaque, { x: 0, y: 0, alpha: 254 });
    assert.equal(inspection.captureIntegrityPassed, false, "an opacity error is not a contrast pass");
    assert.throws(() => {
      writeFileSync(join(directory, files.capture), JSON.stringify({ ...manifest,
        background: { ...manifest.background, file: "../outside.png" } }));
      inspectContrastCapture(join(directory, files.capture));
    }, /plain file inside the manifest directory/);
    assert.throws(() => {
      writeFileSync(join(directory, files.capture), JSON.stringify(manifest));
      writeFileSync(join(directory, files.background), original);
      inspectContrastCapture(join(directory, files.capture));
    }, /Background frame SHA-256 mismatch/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

function createRenderedContrastPageFixture(lib, snapshot, frames) {
  const named = new Map([
    [lib.snapshotTextPaint, () => snapshot],
    [lib.changedTextGeometry, () => []],
    [lib.refreshTextRanges, () => undefined],
    [lib.maskTextPaint, () => undefined],
    [lib.restoreTextPaint, () => undefined],
    [lib.hardMaskTextPaint, () => undefined],
    [lib.revealVerticalScroll, () => []],
    [lib.revealHorizontalScroll, () => []],
  ]);
  const state = { dispose: async () => {} };
  let screenshots = 0;
  const page = {
    context: () => ({ browser: () => ({ browserType: () => ({ name: () => "chromium" }), version: () => "synthetic-fixture" }) }),
    waitForTimeout: async () => {},
    evaluateHandle: async () => state,
    evaluate: async fn => {
      if (named.has(fn)) return named.get(fn)();
      const source = fn.toString();
      if (source.includes("unmasked")) return { moved: [], unmasked: [] };
      if (source.includes("measured.includes")) return null;
      if (source.includes("s.owners")) return [{ target: ["p"], ids: snapshot.boxes.map(box => box.id) }];
      if (source.includes("s.textChanges")) return [];
      if (source.includes("s.records.map")) return snapshot.boxes.map(box => ({
        id: box.id, version: box.version, connected: true, lines: 1, emptyLines: [],
      }));
      if (source.includes("scrollY")) return 0;
      return undefined;
    },
    screenshot: async () => {
      const bytes = frames[Math.min(screenshots, frames.length - 1)];
      screenshots++;
      if (bytes instanceof Error) throw bytes;
      return bytes;
    },
  };
  return { page, get screenshotCount() { return screenshots; } };
}

test("renderedContrast keeps alpha failures strict across alpha-only, mixed, and opaque-leak paths", async () => {
  const { PNG } = await import("pngjs");
  const lib = await import("../scripts/lib/rendered-contrast.mjs");
  const { inspectContrastCapture } = await import("../scripts/lib/contrast-capture-inspection.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-rendered-contrast-alpha-cases-"));
  const makeSnapshot = count => ({
    scroll: 0, width: 100, height: 50, end: true,
    boxes: Array.from({ length: count }, (_, id) => {
      const x = id ? 30 : 10;
      return { id, version: 0, line: 0,
        rect: { x, y: 10, width: 10, height: 10, right: x + 10, bottom: 20 },
        rowOrigin: 10, occluded: Array(10).fill(false), foreground: [255, 255, 255, 1],
        color: "rgb(255, 255, 255)", threshold: 4.5, settling: false, backgroundExplainable: false };
    }),
  });
  const frame = (alphaDefect = false, opaqueLeak = false) => {
    const image = new PNG({ width: 100, height: 50 });
    for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([0, 0, 0, 255], offset);
    if (alphaDefect) image.data[(11 * image.width + 11) * 4 + 3] = 254;
    if (opaqueLeak) for (let y = 10; y < 20; y++) for (let x = 30; x < 40; x++) {
      image.data.set([255, 255, 255, 255], (y * image.width + x) * 4);
    }
    return PNG.sync.write(image);
  };
  try {
    for (const [name, badFrame] of [["alpha-only", frame(true)], ["mixed", frame(true, true)]]) {
      const directory = join(root, name);
      const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), badFrame]);
      await assert.rejects(lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, name),
        /Background PNG must be opaque/);
      assert.equal(fixture.screenshotCount, 2, `${name} opacity defects must fail before a recovery screenshot`);
      const manifestPath = join(directory, `${name}-0-capture.json`);
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      assert.equal(manifest.status, "background-validation-error");
      assert.match(manifest.error.message, /254 !== 255/);
      assert.equal("leakedBoxIds" in manifest, false, "a failed alpha check cannot claim a completed leak-list check");
      const inspected = inspectContrastCapture(manifestPath);
      assert.equal(inspected.captureIntegrityPassed, false);
      assert.equal(inspected.sampledNonOpaquePixels, 1);
      assert.equal(inspected.sampledRanges[0].firstNonOpaque.alpha, 254);
      assert.equal(inspected.captureAttempts.length, 0, "a one-shot failure stays at the primary background path");
      assert.equal(inspected.attemptSampledNonOpaquePixels, 0);
      if (name === "mixed") {
        const stored = PNG.sync.read(readFileSync(join(directory, manifest.background.file)));
        assert.equal(stored.data[(11 * stored.width + 11) * 4 + 3], 254, "the anomalous first box stays on disk");
        assert.deepEqual([...stored.data.subarray((11 * stored.width + 31) * 4, (11 * stored.width + 31) * 4 + 4)],
          [255, 255, 255, 255], "the opaque leaking sibling cannot hide the alpha failure");
      }
    }

    const directory = join(root, "opaque-leak-recovered");
    const fixture = createRenderedContrastPageFixture(lib, makeSnapshot(2), [frame(), frame(false, true), frame()]);
    const result = await lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "opaque-leak-recovered");
    assert.equal(result.pass, true, "an opaque-only leak may use the existing bounded hard-mask recovery");
    assert.equal(fixture.screenshotCount, 3);
    const manifestPath = join(directory, "opaque-leak-recovered-0-capture.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    assert.equal(manifest.status, "foreground-leak-check-complete");
    assert.deepEqual(manifest.leakedBoxIds, []);
    const inspected = inspectContrastCapture(manifestPath);
    assert.equal(inspected.captureIntegrityPassed, true);
    assert.equal(inspected.captureAttempts.length, 1);
    assert.deepEqual(inspected.captureAttempts.map(attempt => attempt.leakedBoxIds), [[1]]);
    const initialLeak = PNG.sync.read(readFileSync(join(directory, inspected.captureAttempts[0].file)));
    assert.deepEqual([...initialLeak.data.subarray((11 * initialLeak.width + 31) * 4, (11 * initialLeak.width + 31) * 4 + 4)],
      [255, 255, 255, 255], "the recoverable opaque leak frame survives the later clean capture");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("renderedContrast archives both verification frames before strict alpha validation", async () => {
  const { PNG } = await import("pngjs");
  const lib = await import("../scripts/lib/rendered-contrast.mjs");
  const { inspectContrastCapture } = await import("../scripts/lib/contrast-capture-inspection.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-rendered-contrast-verification-"));
  const directory = join(root, "artifact");
  const snapshot = {
    scroll: 0, width: 100, height: 50, end: true,
    boxes: [{ id: 0, version: 0, line: 0,
      rect: { x: 10, y: 10, width: 10, height: 10, right: 20, bottom: 20 },
      rowOrigin: 10, occluded: Array(10).fill(false), foreground: [119, 119, 119, 1],
      color: "rgb(119, 119, 119)", threshold: 4.5, settling: false, backgroundExplainable: false }],
  };
  const frame = (color, alphaDefect = false) => {
    const image = new PNG({ width: 100, height: 50 });
    for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([color, color, color, 255], offset);
    if (alphaDefect) image.data[(11 * image.width + 11) * 4 + 3] = 254;
    return PNG.sync.write(image);
  };
  const cli = resolve("scripts/inspect-rendered-contrast-capture.mjs");
  try {
    const cleanDirectory = join(root, "clean");
    const cleanFixture = createRenderedContrastPageFixture(lib, snapshot,
      [frame(0), frame(255), frame(255), frame(255)]);
    await lib.renderedContrast(cleanFixture.page, [{ target: ["p"] }], cleanDirectory, "verify-clean");
    assert.equal(cleanFixture.screenshotCount, 4, "the clean verification path captures the same two raw frames");
    const cleanManifestPath = join(cleanDirectory, "verify-clean-0-capture.json");
    const cleanManifest = JSON.parse(readFileSync(cleanManifestPath, "utf8"));
    assert.equal(cleanManifest.verificationFrames.length, 2, "successful verification frames are linked to the primary manifest");
    const cleanReport = inspectContrastCapture(cleanManifestPath);
    assert.equal(cleanReport.captureIntegrityPassed, true);
    assert.equal(cleanReport.verificationFramesPassed, true);
    assert.deepEqual(cleanReport.verificationFrames.map(frame => frame.phase), ["verification-0", "verification-1"]);
    const cleanBatch = spawnSync(process.execPath, [cli, cleanDirectory], { encoding: "utf8" });
    assert.equal(cleanBatch.status, 0, cleanBatch.stderr);
    assert.equal(JSON.parse(cleanBatch.stdout).summary.verificationFrames, 2);

    // The first (main) pair is opaque but below threshold, so the real caller
    // takes two verification screenshots. The first verification has alpha 254;
    // the later clean frame must not replace or erase it.
    const fixture = createRenderedContrastPageFixture(lib, snapshot,
      [frame(0), frame(255), frame(255, true), frame(255)]);
    await assert.rejects(lib.renderedContrast(fixture.page, [{ target: ["p"] }], directory, "verify-alpha"),
      /Background PNG must be opaque/);
    assert.equal(fixture.screenshotCount, 4, "both verification screenshots were captured before validation");
    const names = readdirSync(directory).sort();
    assert.ok(names.includes("verify-alpha-0-0-verified.png"));
    assert.ok(names.includes("verify-alpha-0-1-verified.png"));
    const failingFrame = PNG.sync.read(readFileSync(join(directory, "verify-alpha-0-0-verified.png")));
    assert.equal(failingFrame.data[(11 * failingFrame.width + 11) * 4 + 3], 254);
    const verificationManifestPath = join(directory, "verify-alpha-0-0-verification-capture.json");
    const verification = JSON.parse(readFileSync(verificationManifestPath, "utf8"));
    assert.equal(verification.phase, "verification-0");
    assert.equal(verification.status, "background-validation-error");
    assert.equal(verification.verificationFrames.length, 2, "both raw verification screenshots receive hashes and stage metadata");
    const inspected = inspectContrastCapture(verificationManifestPath);
    assert.equal(inspected.captureUnavailable, false, "an opacity/decode failure follows an available screenshot");
    assert.equal(inspected.captureIntegrityPassed, false);
    assert.equal(inspected.sampledNonOpaquePixels, 1);
    assert.equal(inspected.sampledRanges[0].firstNonOpaque.alpha, 254);
    assert.equal(inspected.verificationFrames.length, 2);
    assert.equal(inspected.verificationSampledNonOpaquePixels, 1);
    assert.deepEqual(inspected.verificationFrames.map(frame => frame.phase), ["verification-0", "verification-1"]);
    assert.equal(inspected.verificationFrames[0].integrityValidated, false);
    assert.equal(inspected.verificationFrames[1].integrityValidated, true);

    const report = spawnSync(process.execPath, [cli, directory], { encoding: "utf8" });
    assert.equal(report.status, 1, report.stderr);
    assert.deepEqual(JSON.parse(report.stdout).summary, {
      total: 2, inspected: 2, passed: 1, notApplicable: 0, failed: 1,
      backgroundNonOpaquePixels: 1, sampledNonOpaquePixels: 1,
      captureAttempts: 0, attemptBackgroundNonOpaquePixels: 0, attemptSampledNonOpaquePixels: 0,
      verificationFrames: 2, verificationBackgroundNonOpaquePixels: 1, verificationSampledNonOpaquePixels: 1,
    });

    const captureErrorDirectory = join(root, "capture-error");
    const captureErrorFixture = createRenderedContrastPageFixture(lib, snapshot,
      [frame(0), frame(255), frame(255), new Error("synthetic verification screenshot failure")]);
    await assert.rejects(lib.renderedContrast(captureErrorFixture.page, [{ target: ["p"] }], captureErrorDirectory, "capture-error"),
      /synthetic verification screenshot failure/);
    const captureErrorManifestPath = join(captureErrorDirectory, "capture-error-0-1-verification-capture.json");
    const captureErrorReport = inspectContrastCapture(captureErrorManifestPath);
    assert.equal(captureErrorReport.captureUnavailable, true);
    assert.match(captureErrorReport.captureError.message, /verification screenshot failure/);
    assert.equal(captureErrorReport.verificationFrames.length, 1, "the earlier raw pass is retained when the next screenshot fails");
    assert.ok(readdirSync(captureErrorDirectory).includes("capture-error-0-0-verified.png"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("rendered-contrast CI inspects saved capture artifacts after the audit even on failure", () => {
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  const lines = workflow.split(String.fromCharCode(10));
  const start = lines.indexOf("  rendered-contrast:");
  assert.notEqual(start, -1, "The rendered-contrast job must exist");
  const end = lines.findIndex((line, index) => index > start && /^  [a-z][a-z0-9-]*:$/.test(line));
  const job = lines.slice(start, end < 0 ? undefined : end);
  const audit = job.findIndex(line => line.trim() === "run: node scripts/run-contrast-audit.mjs");
  assert.ok(job.slice(0, audit).some(line => line.trim() === "id: contrast_audit"));
  const inspection = job.findIndex(line => line.trim() === "- name: Inspect saved rendered-contrast captures");
  assert.ok(audit >= 0 && inspection > audit, "Inspect the captures produced by the audit");
  const nextStep = job.findIndex((line, index) => index > inspection && line.startsWith("      - "));
  const step = job.slice(inspection, nextStep < 0 ? undefined : nextStep).join(String.fromCharCode(10));
  assert.ok(step.includes("if: always()"), "Diagnostics must run even if the audit fails");
  assert.ok(step.includes("shell: bash"));
  assert.ok(step.includes("mkdir -p a11y-report/paint-pairs"), "even an absent capture directory must produce a structured inspection report");
  assert.ok(step.includes("node scripts/inspect-rendered-contrast-capture.mjs a11y-report/paint-pairs | tee a11y-report/capture-inspection.json"));
  assert.ok(!step.includes("[[ -d a11y-report/paint-pairs ]]"), "missing captures must use the inspector's fail-closed JSON path");

  const publication = job.findIndex(line => line.trim() === "- name: Publish measured bounds without relabeling incomplete as pass");
  const upload = job.findIndex(line => line.trim() === "- name: Preserve original and background-isolation PNG pairs");
  assert.ok(publication > inspection && upload > publication, "publication and artifact upload must follow inspection");
  const stepBlock = index => {
    const next = job.findIndex((line, lineIndex) => lineIndex > index && line.startsWith("      - "));
    return job.slice(index, next < 0 ? undefined : next).join(String.fromCharCode(10));
  };
  const publicationStep = stepBlock(publication);
  assert.ok(publicationStep.includes("if: always() && (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)"),
    "measured evidence publication must still run after inspection fails for same-repository runs");
  assert.ok(publicationStep.includes("node scripts/publish-a11y-evidence.mjs a11y-report contrast-${{ matrix.browser }}"));
  const uploadStep = stepBlock(upload);
  assert.ok(uploadStep.includes("if: always()"), "artifact upload must still run after evidence publication fails");
  assert.ok(uploadStep.includes("name: contrast-${{ matrix.browser }}-${{ github.event.pull_request.head.sha || github.sha }}"));
  assert.ok(uploadStep.includes("path: a11y-report/"), "the upload path must include the inspection report and saved PNG pairs");
  assert.ok(uploadStep.includes("if-no-files-found: error"), "a missing evidence directory must not look like a successful artifact upload");

  // Exercise the exact inspector shell body when the audit emitted no directory
  // and no summary. tee must leave structured diagnostics before publication
  // fails closed; the always-upload step still has a useful file to collect.
  const runLines = step.split(String.fromCharCode(10));
  const runHeader = runLines.findIndex(line => line.trim() === "run: |");
  assert.notEqual(runHeader, -1);
  const runBody = [];
  for (const line of runLines.slice(runHeader + 1)) {
    if (!line.startsWith("          ")) break;
    runBody.push(line.slice(10));
  }
  const shellQuote = value => `'${value.replaceAll("'", "'\\''")}'`;
  const cli = resolve("scripts/inspect-rendered-contrast-capture.mjs");
  const workflowShell = runBody.join(String.fromCharCode(10)).replace(
    "node scripts/inspect-rendered-contrast-capture.mjs",
    `${shellQuote(process.execPath)} ${shellQuote(cli)}`);
  const root = mkdtempSync(join(tmpdir(), "dmr-contrast-missing-report-"));
  try {
    const inspectionRun = spawnSync("bash", ["-euo", "pipefail", "-c", workflowShell], { cwd: root, encoding: "utf8" });
    assert.equal(inspectionRun.status, 1, inspectionRun.stderr);
    const reportPath = join(root, "a11y-report", "capture-inspection.json");
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    assert.equal(report.errors[0].code, "no-capture-manifests");

    const publisher = spawnSync(process.execPath, [resolve("scripts/publish-a11y-evidence.mjs"),
      "a11y-report", "contrast-webkit"], {
      cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "false" },
    });
    assert.equal(publisher.status, 1, "publication must fail closed when summary.json is absent");
    assert.ok((publisher.stdout + publisher.stderr).includes("ENOENT: no such file or directory, open 'a11y-report/summary.json'"));
    assert.ok(readFileSync(reportPath, "utf8").includes("no-capture-manifests"),
      "the inspector artifact remains available after publication fails");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("contrast capture CLI summarizes nested artifact directories and fails on any invalid manifest", async () => {
  const { PNG } = await import("pngjs");
  const { writeContrastCapture } = await import("../scripts/lib/rendered-contrast.mjs");
  const root = mkdtempSync(join(tmpdir(), "dmr-contrast-batch-"));
  const goodPairs = join(root, "good", "a11y-report", "paint-pairs");
  const mixedPairs = join(root, "mixed", "a11y-report", "paint-pairs");
  mkdirSync(goodPairs, { recursive: true });
  mkdirSync(mixedPairs, { recursive: true });
  const frame = alpha => {
    const image = new PNG({ width: 2, height: 1 });
    image.data.set([12, 34, 56, 255, 78, 90, 12, alpha]);
    return PNG.sync.write(image);
  };
  const original = frame(255), opaque = frame(255), damaged = frame(254);
  const details = (scan, status, error, boxes = [{ id: 7, line: 1, sample: { x: 0, y: 0, width: 2, height: 1 }, foreground: [255, 255, 255, 1] }]) => ({
    scan,
    browser: "webkit",
    browserVersion: "27.2",
    tile: 0,
    phase: "foreground-mask",
    status,
    ...(error ? { error: { name: "AssertionError", message: error } } : {}),
    viewport: { width: 2, height: 1 },
    boxes,
    leakedBoxIds: [],
  });
  try {
    writeContrastCapture(goodPairs, "webkit-valid", original, opaque,
      details("webkit-valid", "foreground-leak-check-complete"));
    const noRangesFiles = writeContrastCapture(goodPairs, "webkit-no-ranges", original, opaque,
      details("webkit-no-ranges", "foreground-leak-check-complete", null, []));
    writeContrastCapture(goodPairs, "webkit-alpha-outside-sample", original, damaged,
      details("webkit-alpha-outside-sample", "foreground-leak-check-complete", null,
        [{ id: 11, line: 1, sample: { x: 0, y: 0, width: 1, height: 1 }, foreground: [255, 255, 255, 1] }]));
    writeContrastCapture(mixedPairs, "webkit-valid", original, opaque,
      details("webkit-valid", "foreground-leak-check-complete"));
    writeContrastCapture(mixedPairs, "webkit-invalid", original, damaged,
      details("webkit-invalid", "background-validation-error", "Background PNG must be opaque"));
    const incompleteFiles = writeContrastCapture(mixedPairs, "webkit-incomplete", original, opaque,
      details("webkit-incomplete", "foreground-leak-check-complete"));
    const incompletePath = join(mixedPairs, incompleteFiles.capture);
    const incompleteManifest = JSON.parse(readFileSync(incompletePath, "utf8"));
    delete incompleteManifest.leakedBoxIds;
    writeFileSync(incompletePath, JSON.stringify(incompleteManifest));
    writeContrastCapture(mixedPairs, "webkit-contradictory", original, opaque,
      details("webkit-contradictory", "foreground-leak-check-complete", "Unexpected stored capture error"));
    writeContrastCapture(mixedPairs, "webkit-zero-width", original, opaque,
      details("webkit-zero-width", "foreground-leak-check-complete", null,
        [{ id: 8, line: 1, sample: { x: 0, y: 0, width: 0, height: 1 }, foreground: [255, 255, 255, 1] }]));
    writeContrastCapture(mixedPairs, "webkit-fractional-zero-width", original, opaque,
      details("webkit-fractional-zero-width", "foreground-leak-check-complete", null,
        [{ id: 9, line: 1, sample: { x: 0.2, y: 0, width: 0, height: 1 }, foreground: [255, 255, 255, 1] }]));
    writeContrastCapture(mixedPairs, "webkit-outside-frame", original, opaque,
      details("webkit-outside-frame", "foreground-leak-check-complete", null,
        [{ id: 10, line: 1, sample: { x: 5, y: 0, width: 1, height: 1 }, foreground: [255, 255, 255, 1] }]));
    writeFileSync(join(mixedPairs, "webkit-corrupt-capture.json"), "not JSON");
    writeFileSync(join(root, "mixed", "a11y-report", "summary.json"), "{}");

    const cli = resolve("scripts/inspect-rendered-contrast-capture.mjs");
    const good = spawnSync(process.execPath, [cli, join(root, "good")], { encoding: "utf8" });
    assert.equal(good.status, 0, good.stderr);
    const goodReport = JSON.parse(good.stdout);
    assert.equal(goodReport.schema, "dmr-rendered-contrast-batch-inspection/v3");
    assert.deepEqual(goodReport.summary, {
      total: 3, inspected: 3, passed: 2, notApplicable: 1, failed: 0,
      backgroundNonOpaquePixels: 1, sampledNonOpaquePixels: 0,
      captureAttempts: 0, attemptBackgroundNonOpaquePixels: 0, attemptSampledNonOpaquePixels: 0,
      verificationFrames: 0, verificationBackgroundNonOpaquePixels: 0, verificationSampledNonOpaquePixels: 0,
    });
    const outsideSampleAlpha = goodReport.captures.find(capture => capture.scan === "webkit-alpha-outside-sample");
    assert.equal(outsideSampleAlpha.captureIntegrityPassed, true, "alpha outside the sampled rectangle is reported but is not a sampled opacity failure");
    assert.equal(outsideSampleAlpha.backgroundNonOpaquePixels, 1);
    assert.equal(outsideSampleAlpha.sampledNonOpaquePixels, 0);
    const noRanges = goodReport.captures.find(capture => capture.scan === "webkit-no-ranges");
    assert.equal(noRanges.samplingStatus, "not-applicable");
    assert.equal(noRanges.sampledPixelsOpaque, null);
    assert.equal(noRanges.captureIntegrityPassed, null, "empty filtered tiles are unknown, never a green capture pass");
    const singleNoRanges = spawnSync(process.execPath, [cli, join(goodPairs, noRangesFiles.capture)], { encoding: "utf8" });
    assert.equal(singleNoRanges.status, 1, "a standalone capture with no sampled pixels cannot pass");
    const singleNoRangesReport = JSON.parse(singleNoRanges.stdout);
    assert.equal(singleNoRangesReport.schema, "dmr-rendered-contrast-inspection/v3");
    assert.equal(singleNoRangesReport.captureIntegrityPassed, null);

    const noDataRoot = join(root, "no-data");
    const noDataPairs = join(noDataRoot, "a11y-report", "paint-pairs");
    mkdirSync(noDataPairs, { recursive: true });
    writeContrastCapture(noDataPairs, "webkit-only-no-ranges", original, opaque,
      details("webkit-only-no-ranges", "foreground-leak-check-complete", null, []));
    const noData = spawnSync(process.execPath, [cli, noDataRoot], { encoding: "utf8" });
    assert.equal(noData.status, 1, "a batch with no sampled captures cannot pass");
    const noDataReport = JSON.parse(noData.stdout);
    assert.equal(noDataReport.errors[0].code, "no-sampled-captures");
    assert.deepEqual(noDataReport.summary, {
      total: 1, inspected: 1, passed: 0, notApplicable: 1, failed: 0,
      backgroundNonOpaquePixels: 0, sampledNonOpaquePixels: 0,
      captureAttempts: 0, attemptBackgroundNonOpaquePixels: 0, attemptSampledNonOpaquePixels: 0,
      verificationFrames: 0, verificationBackgroundNonOpaquePixels: 0, verificationSampledNonOpaquePixels: 0,
    });

    const emptyRoot = join(root, "empty");
    mkdirSync(emptyRoot);
    writeFileSync(join(emptyRoot, "summary.json"), "{}");
    const empty = spawnSync(process.execPath, [cli, emptyRoot], { encoding: "utf8" });
    assert.equal(empty.status, 1);
    const emptyReport = JSON.parse(empty.stdout);
    assert.deepEqual(emptyReport.errors, [{
      code: "no-capture-manifests",
      message: `No *-capture.json manifests found in ${emptyRoot}`,
    }]);
    assert.deepEqual(emptyReport.summary, {
      total: 0, inspected: 0, passed: 0, notApplicable: 0, failed: 0,
      backgroundNonOpaquePixels: 0, sampledNonOpaquePixels: 0,
      captureAttempts: 0, attemptBackgroundNonOpaquePixels: 0, attemptSampledNonOpaquePixels: 0,
      verificationFrames: 0, verificationBackgroundNonOpaquePixels: 0, verificationSampledNonOpaquePixels: 0,
    });

    // Even if a future retry leaves a clean final pair, an earlier non-opaque
    // sampled attempt remains a strict failure, not a recoverable PASS.
    const recoveredPairs = join(root, "recovered", "a11y-report", "paint-pairs");
    mkdirSync(recoveredPairs, { recursive: true });
    const { createHash } = await import("node:crypto");
    const attemptFile = (name, bytes) => {
      writeFileSync(join(recoveredPairs, name), bytes);
      return { file: name, sha256: createHash("sha256").update(bytes).digest("hex") };
    };
    const earlier = attemptFile("webkit-recovered-attempt-0.png", damaged);
    const final = attemptFile("webkit-recovered-attempt-1.png", opaque);
    const recoveredDetails = details("webkit-recovered-alpha", "foreground-leak-check-complete");
    recoveredDetails.phase = "scroll-recompose";
    recoveredDetails.captureAttempts = [
      { ...earlier, phase: "foreground-mask", status: "foreground-leak-check-complete", leakedBoxIds: [7] },
      { ...final, phase: "scroll-recompose", status: "foreground-leak-check-complete", leakedBoxIds: [] },
    ];
    writeContrastCapture(recoveredPairs, "webkit-recovered-alpha", original, opaque, recoveredDetails);
    const recovered = spawnSync(process.execPath, [cli, join(root, "recovered")], { encoding: "utf8" });
    assert.equal(recovered.status, 1, "a later opaque retry cannot erase a prior alpha=254 sampled frame");
    const recoveredReport = JSON.parse(recovered.stdout);
    assert.deepEqual(recoveredReport.summary, {
      total: 1, inspected: 1, passed: 0, notApplicable: 0, failed: 1,
      backgroundNonOpaquePixels: 0, sampledNonOpaquePixels: 0,
      captureAttempts: 2, attemptBackgroundNonOpaquePixels: 1, attemptSampledNonOpaquePixels: 1,
      verificationFrames: 0, verificationBackgroundNonOpaquePixels: 0, verificationSampledNonOpaquePixels: 0,
    });
    const recoveredCapture = recoveredReport.captures[0];
    assert.equal(recoveredCapture.isolationPassed, true, "the final leak list is valid and empty");
    assert.equal(recoveredCapture.captureAttemptsPassed, false, "intermediate sampled opacity is still fail-closed");
    assert.equal(recoveredCapture.captureIntegrityPassed, false);
    assert.equal(recoveredCapture.captureAttempts[0].anomalousRanges[0].firstNonOpaque.alpha, 254);
    assert.equal(recoveredCapture.captureAttempts[1].integrityValidated, true);

    const mixed = spawnSync(process.execPath, [cli, join(root, "mixed")], { encoding: "utf8" });
    assert.equal(mixed.status, 1, mixed.stderr);
    const mixedReport = JSON.parse(mixed.stdout);
    assert.deepEqual(mixedReport.summary, {
      total: 8, inspected: 7, passed: 1, notApplicable: 0, failed: 7,
      backgroundNonOpaquePixels: 1, sampledNonOpaquePixels: 1,
      captureAttempts: 0, attemptBackgroundNonOpaquePixels: 0, attemptSampledNonOpaquePixels: 0,
      verificationFrames: 0, verificationBackgroundNonOpaquePixels: 0, verificationSampledNonOpaquePixels: 0,
    });
    const invalid = mixedReport.captures.find(capture => capture.scan === "webkit-invalid");
    assert.equal(invalid.captureIntegrityPassed, false);
    assert.deepEqual(invalid.captureError, { name: "AssertionError", message: "Background PNG must be opaque" });
    assert.equal(invalid.anomalousRanges[0].firstNonOpaque.alpha, 254);
    const incomplete = mixedReport.captures.find(capture => capture.scan === "webkit-incomplete");
    assert.equal(incomplete.captureIntegrityPassed, false);
    assert.equal(incomplete.isolationPassed, false);
    assert.equal(incomplete.leakedBoxIds, null);
    const contradictory = mixedReport.captures.find(capture => capture.scan === "webkit-contradictory");
    assert.equal(contradictory.captureIntegrityPassed, false);
    assert.equal(contradictory.isolationPassed, false);
    assert.deepEqual(contradictory.captureError, { name: "AssertionError", message: "Unexpected stored capture error" });
    const corrupt = mixedReport.captures.find(capture => capture.manifest.endsWith("webkit-corrupt-capture.json"));
    assert.equal(corrupt.captureIntegrityPassed, false);
    assert.match(corrupt.error, /JSON/);
    for (const [scan, reason] of [
      ["webkit-zero-width", "zero-area"],
      ["webkit-fractional-zero-width", "zero-area"],
      ["webkit-outside-frame", "outside-frame"],
    ]) {
      const invalidSample = mixedReport.captures.find(capture => capture.scan === scan);
      assert.equal(invalidSample.captureIntegrityPassed, false, `${scan} must not become a green no-data capture`);
      assert.equal(invalidSample.samplingStatus, "invalid");
      assert.equal(invalidSample.checkedPixels, 0);
      assert.equal(invalidSample.unmeasuredRanges, 1);
      assert.deepEqual(invalidSample.samplingIssues.map(issue => issue.reason), [reason]);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("optional anomaly-frame profiler validates rectangles and reports only sampled alpha evidence", async () => {
  const { PNG } = await import("pngjs");
  const { linkSync, lstatSync, symlinkSync } = await import("node:fs");
  const root = mkdtempSync(join(tmpdir(), "dmr-anomaly-frame-profile-"));
  const input = join(root, "capture.png");
  const reportFile = join(root, "profile.json");
  const cli = resolve("scripts/inspect-anomaly-frame.mjs");
  const image = new PNG({ width: 4, height: 3 });
  for (let offset = 0; offset < image.data.length; offset += 4) image.data.set([10, 20, 30, 255], offset);
  image.data[(1 * image.width + 1) * 4 + 3] = 254;
  image.data[(1 * image.width + 2) * 4 + 3] = 253;
  image.data[(2 * image.width + 2) * 4 + 3] = 254;
  writeFileSync(input, PNG.sync.write(image));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  try {
    const full = run(input);
    assert.equal(full.status, 1, "a sampled alpha other than 255 is reported as a strict failure");
    const profile = JSON.parse(full.stdout);
    assert.equal(profile.schema, "dmr-anomaly-frame-profile/v1");
    assert.deepEqual(profile.dimensions, { width: 4, height: 3 });
    assert.deepEqual(profile.sampleRect, { x: 0, y: 0, width: 4, height: 3 });
    assert.equal(profile.sampled, 12);
    assert.equal(profile.defective, 3);
    assert.deepEqual(profile.alphaHistogram, [{ alpha: 254, count: 2 }, { alpha: 253, count: 1 }]);
    assert.deepEqual(profile.defectBounds, { x: 1, y: 1, width: 2, height: 2 });
    assert.deepEqual(profile.hottestRows, [{ y: 1, count: 2 }, { y: 2, count: 1 }]);
    assert.deepEqual(profile.hottestColumns, [{ x: 2, count: 2 }, { x: 1, count: 1 }]);
    assert.equal(profile.verdicts.leakVote, "not-assessed-by-this-profiler");

    const interior = run(input, "--rect", "1,1,2,2", "--json", reportFile);
    assert.equal(interior.status, 1);
    const interiorProfile = JSON.parse(interior.stdout);
    assert.deepEqual(interiorProfile.sampleRect, { x: 1, y: 1, width: 2, height: 2 });
    assert.equal(interiorProfile.sampled, 4);
    assert.equal(interiorProfile.defective, 3);
    assert.deepEqual(JSON.parse(readFileSync(reportFile, "utf8")), interiorProfile);

    const cleanRegion = run(input, "--rect", "0,0,1,1");
    assert.equal(cleanRegion.status, 0, "alpha defects outside a validated region are reported as outside that sample");
    assert.equal(JSON.parse(cleanRegion.stdout).defective, 0);

    for (const rect of ["-1,1,2,1", "1.5,1,1,1", "3,0,2,1", "1,1,0,1", "0,0,1,0", "oops", "0,0,9007199254740992,1"]) {
      const invalid = run(input, "--rect", rect);
      assert.equal(invalid.status, 2, `${rect} must be rejected, not clamped, wrapped or called opaque`);
      assert.equal(invalid.stdout, "");
      assert.match(invalid.stderr, /--rect/);
    }
    const missingRect = run(input, "--rect");
    assert.equal(missingRect.status, 2, "bare --rect must not silently switch to a full-frame scan");
    assert.equal(missingRect.stdout, "");
    const overwrite = run(input, "--json", input);
    assert.equal(overwrite.status, 2, "the JSON output cannot overwrite the evidence PNG");
    const sourceBytes = readFileSync(input);
    const rewriteExistingReport = run(input, "--json", reportFile);
    assert.equal(rewriteExistingReport.status, 1, "a distinct report path can be atomically replaced");
    assert.deepEqual(readFileSync(input), sourceBytes, "writing a separate report never changes the evidence PNG");

    const cleanInput = join(root, "clean.png");
    const cleanImage = new PNG({ width: 4, height: 3 });
    for (let offset = 0; offset < cleanImage.data.length; offset += 4) cleanImage.data.set([10, 20, 30, 255], offset);
    const cleanBytes = PNG.sync.write(cleanImage);
    writeFileSync(cleanInput, cleanBytes);
    const cleanReport = join(root, "clean-profile.json");
    const cleanResult = run(cleanInput, "--json", cleanReport);
    assert.equal(cleanResult.status, 0, "a clean PNG retains the normal zero exit status");
    assert.deepEqual(readFileSync(cleanInput), cleanBytes);
    assert.equal(JSON.parse(readFileSync(cleanReport, "utf8")).defective, 0);

    for (const [source, label, bytes] of [[input, "defective", sourceBytes], [cleanInput, "clean", cleanBytes]]) {
      const symlinkReport = join(root, `${label}-symlink-report.png`);
      symlinkSync(source, symlinkReport);
      const symlinkResult = run(source, "--json", symlinkReport);
      assert.equal(symlinkResult.status, 2, `${label} symlink alias must be rejected before profiling output`);
      assert.equal(symlinkResult.stdout, "");
      assert.match(symlinkResult.stderr, /symbolic link/);
      assert.deepEqual(readFileSync(source), bytes, `${label} source remains byte-identical through a symlink alias`);
      assert.ok(lstatSync(symlinkReport).isSymbolicLink(), "rejection leaves the caller's symlink intact");

      const hardlinkReport = join(root, `${label}-hardlink-report.png`);
      linkSync(source, hardlinkReport);
      const hardlinkResult = run(source, "--json", hardlinkReport);
      assert.equal(hardlinkResult.status, 2, `${label} hardlink alias must be rejected`);
      assert.equal(hardlinkResult.stdout, "");
      assert.match(hardlinkResult.stderr, /alias the input/);
      assert.deepEqual(readFileSync(source), bytes, `${label} hardlinked source remains byte-identical`);
      assert.deepEqual(readFileSync(hardlinkReport), bytes, "the hardlink alias remains the original PNG");
    }

    const inputSymlink = join(root, "input-symlink.png");
    symlinkSync(cleanInput, inputSymlink);
    const inputSymlinkResult = run(inputSymlink, "--json", cleanInput);
    assert.equal(inputSymlinkResult.status, 2, "a symlinked input cannot be overwritten through its target path");
    assert.deepEqual(readFileSync(cleanInput), cleanBytes);
    assert.ok(lstatSync(inputSymlink).isSymbolicLink());

    const parentAlias = join(root, "parent-alias");
    symlinkSync(root, parentAlias, "dir");
    const parentAliasedReport = run(cleanInput, "--json", join(parentAlias, "clean.png"));
    assert.equal(parentAliasedReport.status, 2, "symlinked parent directories resolve to the source identity");
    assert.deepEqual(readFileSync(cleanInput), cleanBytes);
  } finally { rmSync(root, { recursive: true, force: true }); }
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
  // Playwright serialises these functions into the browser, where imports do not exist.
  for (const name of ["snapshotTextPaint", "maskTextPaint", "restoreTextPaint", "refreshTextRanges", "hardMaskTextPaint"]) {
    const source = lib[name].toString();
    for (const helper of ["samePaintedColor", "exposedRows", "rectangleContrast", "missingRangeIds"]) {
      assert.ok(!source.includes(`${helper}(`), `${name} must not call ${helper}`);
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
