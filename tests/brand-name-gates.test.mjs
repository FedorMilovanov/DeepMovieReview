import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  RETIRED_SITE_NAMES,
  accessibleNameContains,
  brandNamePattern,
  brandVisibleText,
  readSiteName,
  retiredNames,
} from "../scripts/lib/brand-name.mjs";

// The gates that read the publication's name used to hard-code it. After the
// owner renames the publication, one of them went red on a *correct* rename and
// another went green because the new name was never in its list. These tests pin
// the shared reader, and pin that the three scripts keep using it.

const headerSource = () => readFileSync("src/components/site-header.tsx", "utf8");

test("the name is read from the declaration the product renders", () => {
  const declared = /^export const SITE_NAME = "([^"]+)";$/m.exec(readFileSync("src/data/site-identity.ts", "utf8"))?.[1];
  assert.ok(declared, "site-identity.ts must declare SITE_NAME on one line");
  assert.equal(readSiteName(), declared);
  assert.match(readSiteName(), /^[A-Z][A-Z ]+$/, "the masthead is an uppercase latin mark");
});

test("reading fails closed instead of returning an empty name", () => {
  const dir = mkdtempSync(join(tmpdir(), "brand-name-"));
  try {
    const commented = join(dir, "commented.ts");
    writeFileSync(commented, '// export const SITE_NAME = "CAUSTICS";\n/* export const SITE_NAME = "CAUSTICS"; */\n');
    assert.throws(() => readSiteName(commented), /no exported SITE_NAME declaration/);

    const absent = join(dir, "absent.ts");
    writeFileSync(absent, "export const SITE_TAGLINE = \"…\";\n");
    assert.throws(() => readSiteName(absent), /no exported SITE_NAME declaration/);

    const quoted = join(dir, "quoted.ts");
    writeFileSync(quoted, 'export const SITE_NAME = "MOVIE";\n');
    assert.equal(readSiteName(quoted), "MOVIE");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the forbidden pattern carries the current name and every retired one", () => {
  const pattern = brandNamePattern("MOVIE");
  for (const name of ["MOVIE", "movie", ...RETIRED_SITE_NAMES]) {
    assert.ok(pattern.test(name), `${name} must be forbidden on a surface that carries no name`);
  }
  assert.equal(pattern.test("Фильмы"), false);
  // A name that is also a regex would otherwise become a wildcard.
  assert.equal(brandNamePattern("A+B").test("AAAB"), false);
  assert.equal(brandNamePattern("A+B").test("A+B"), true);
});

test("a comment in site-identity.ts is not a declaration", () => {
  const source = readFileSync("src/data/site-identity.ts", "utf8");
  assert.match(source, /Deep Waters|Глубокие воды/, "the rename history is explained in prose");
  assert.equal(readSiteName(), /^export const SITE_NAME = "([^"]+)";$/m.exec(source)[1]);
});

test("markup is read as text, including the JSX spacing between nodes", () => {
  assert.equal(
    brandVisibleText('<strong lang="en">CAUSTICS</strong>{" "}<small lang="en">Beyond the frame</small>'),
    "CAUSTICS Beyond the frame",
  );
  assert.equal(brandVisibleText('<span aria-hidden="true"><svg><path d="M1 2h3"/></svg></span>{" "}<span>MOVIE</span>'), "MOVIE");
  assert.equal(brandVisibleText("<span>a&nbsp;b</span>"), "a b");
});

test("the accessible name must contain the visible label contiguously", () => {
  const current = brandVisibleText(/className="brandText">([\s\S]*?)<\/span>/.exec(headerSource())?.[1] ?? "");
  const label = /className="brand"[^>]*aria-label="([^"]+)"/.exec(headerSource())?.[1] ?? "";
  assert.ok(current && label, "the header still declares both");
  assert.equal(accessibleNameContains(label, current), true, "the shipped header passes its own gate");

  // The mark the owner approved: camera + lettering + a subtitle inside the same
  // wordmark. The old audit read only <strong>+<small> and passed whatever the
  // rest became; this rule reads the whole text.
  const v3 = '<span aria-hidden="true"><svg><path d="M1 2h3"/></svg></span><span lang="en">MOVIE</span>{" "}<span>КИНО · ЧЕЛОВЕК · ИСТИНА</span>';
  const v3Visible = brandVisibleText(v3);
  assert.equal(v3Visible, "MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА");
  // The label has to repeat the visible string, separators included: the mark
  // prints «·» and the label that writes «.» is a different visible phrase.
  assert.equal(accessibleNameContains("MOVIE КИНО · ЧЕЛОВЕК · ИСТИНА — на главную", v3Visible), true);
  assert.equal(accessibleNameContains("MOVIE Кино. Человек. Истина. — на главную", v3Visible), false);
  // The measured near miss: every visible word present, the phrase broken by a
  // dash. Speech input says what it sees, so this is a failure, not a nit.
  assert.equal(accessibleNameContains("MOVIE — Кино. Человек. Истина. — на главную", v3Visible), false);
  assert.equal(accessibleNameContains("MOVIE — на главную", v3Visible), false, "a hidden subtitle is not readable");
  assert.equal(accessibleNameContains(label, ""), false);
});

test("the three evidence gates read the name instead of hard-coding it", () => {
  const scripts = ["scripts/study-evidence.mjs", "scripts/session-evidence.mjs", "scripts/homepage-audit.mjs"];
  for (const path of scripts) {
    const source = readFileSync(path, "utf8");
    assert.ok(source.includes('lib/brand-name.mjs'), `${path} must read the shared declaration`);
    // Case-sensitive on purpose: the emblem's file is `caustics-hover.mp4`, and a
    // filename is not the masthead. What a gate used to hard-code was upper case.
    assert.doesNotMatch(source, /CAUSTICS|DEEP WATERS/, `${path} must not carry the name as a literal`);
  }
  const study = readFileSync("scripts/study-evidence.mjs", "utf8");
  assert.match(study, /readSiteName\(\)/, "the header assert compares against the declared name");
  const session = readFileSync("scripts/session-evidence.mjs", "utf8");
  assert.match(session, /brandNamePattern\(readSiteName\(\)\)/, "the forbidden list is built, not typed");
});

test("a name is retired in both places, or the gate says so", () => {
  // The rename script rewrites the retired names; the gate forbids them. A name
  // added to one list only is how a half-renamed branch ships with a green gate.
  const rename = readFileSync("scripts/brand/rename-legacy-name.mjs", "utf8");
  for (const name of retiredNames(readSiteName())) {
    assert.ok(rename.includes(name), `rename-legacy-name.mjs must still rewrite «${name}»`);
  }
});

test("the rename script rewrites every retired name to the current one", () => {
  // A rewriter that turns one retired name into another is not a gate: it reports
  // success and ships the middle name. This runs the real script on a fixture
  // holding every retired spelling and reads what comes out.
  const dir = mkdtempSync(join(tmpdir(), "brand-rename-"));
  try {
    const sample = join(dir, "sample.ts");
    const retired = retiredNames(readSiteName());
    writeFileSync(sample, retired.map((name) => `const value = "${name}";`).join("\n") + "\n");
    const run = spawnSync(process.execPath, ["scripts/brand/rename-legacy-name.mjs", dir, "--write"], { encoding: "utf8" });
    const after = readFileSync(sample, "utf8");
    assert.equal(run.status, 0, `rename left occurrences behind:\n${run.stdout}\n${run.stderr}`);
    assert.equal(
      retired.some((name) => after.toLocaleLowerCase().includes(name.toLocaleLowerCase())),
      false,
      `a retired name survived the rewrite: ${after}`,
    );
    for (const line of after.trim().split("\n")) {
      assert.ok(
        line.toLocaleLowerCase().includes(readSiteName().toLocaleLowerCase()),
        `the rewrite must land on the current name, not on another retired one: ${line}`,
      );
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a rename bans the name it replaces, not only the oldest one", () => {
  // CAUSTICS is the masthead today, so it is allowed; after the move to MOVIE a
  // surface without a name must not carry it. A list that knows only «Deep
  // Waters» would go on passing through exactly that rename.
  const today = brandNamePattern("CAUSTICS");
  const afterRename = brandNamePattern("MOVIE");
  assert.equal(today.test("CAUSTICS"), true, "the masthead's own name is carried by the product");
  assert.equal(afterRename.test("CAUSTICS"), true, "the previous masthead is forbidden after the rename");
  assert.equal(afterRename.test("caustics-method-v1"), true, "a stored id that carries the old name is caught too");
  assert.equal(retiredNames("MOVIE").includes("CAUSTICS"), true);
  assert.equal(retiredNames("CAUSTICS").includes("CAUSTICS"), false, "the current name is not retired from itself");
  assert.equal(retiredNames("CAUSTICS").includes("Caustics"), false, "case is not a second name");
});
