import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

/**
 * The pack we hand to the integrator, checked rather than promised.
 *
 * `docs/108-COVER-HANDOVER-PACK.md` is the single description of what the cover
 * consists of: the component, its stylesheet, the visibility hook, the guard,
 * the loop pipeline and nine media files. Until now that list lived in prose and
 * in someone's head — and the cover has already changed plate twice, so a list
 * like that rots silently. Here it is parsed out of the document and compared
 * with the tree: size and SHA-256 per file, plus the plate names read from the
 * component itself.
 *
 * Three separate promises, deliberately:
 *
 * 1. The manifest is the tree. An asset that disappears during `public/`
 *    cleanup, or a poster regenerated under the same name, turns this red and
 *    names the file.
 * 2. The manifest is complete. Plate files are read from `PLATES` in the
 *    component, so a fourth plate cannot arrive without a manifest row.
 * 3. The prose is the code. The reel order printed in the document must equal
 *    the order the component plays, so the contract cannot drift away from the
 *    thing it describes.
 *
 * What this does not do: it says nothing about whether a plate is good, and it
 * does not touch the budgets — `tests/cover-hero.test.mjs` owns those, and its
 * failure text is the one a reader should see for weight.
 */
const DOC = "docs/108-COVER-HANDOVER-PACK.md";
const COMPONENT = "src/components/cover-hero.tsx";

const doc = readFileSync(DOC, "utf8");
const component = readFileSync(COMPONENT, "utf8");

/** One row: | `path` | bytes | `sha256 prefix` | */
function manifest() {
  const rows = [...doc.matchAll(/^\| `([^`\n]+)` \| (\d+) \| `([0-9a-f]{16})` \|$/gm)]
    .map((match) => ({ path: match[1], bytes: Number(match[2]), sha: match[3] }));
  assert.ok(rows.length >= 14, `the manifest lists ${rows.length} files; the cover pack is at least 14`);
  return rows;
}

function plates() {
  const list = component.match(/const PLATES: Plate\[\] = \[([\s\S]*?)\n\];/);
  assert.ok(list, "the hero must declare its plates in one list");
  return [...list[1].matchAll(/label: "([^"]+)"/g)].map((match) => match[1]);
}

test("the manifest and the tree are the same files", () => {
  const rows = manifest();
  const wrong = [];

  for (const row of rows) {
    if (!existsSync(row.path)) {
      wrong.push(`${row.path}: missing`);
      continue;
    }
    const body = readFileSync(row.path);
    if (body.length !== row.bytes) {
      wrong.push(`${row.path}: ${body.length} bytes, manifest says ${row.bytes}`);
    }
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 16);
    if (hash !== row.sha) {
      wrong.push(`${row.path}: sha256 ${hash}, manifest says ${row.sha}`);
    }
  }

  assert.deepEqual(wrong, [], `the handover pack is not the tree:\n  ${wrong.join("\n  ")}`);
});

test("every file the hero names is in the pack", () => {
  const listed = new Set(manifest().map((row) => row.path));

  const referenced = new Set(
    [...component.matchAll(/\/brand\/motion\/([\w.-]+\.(?:mp4|webm|jpg|png))/g)]
      .map((match) => `public/brand/motion/${match[1]}`),
  );
  assert.ok(referenced.size >= 9, `the hero names ${referenced.size} media files, expected at least 9`);

  const code = [
    COMPONENT,
    "src/styles/home/cover.css",
    "src/lib/use-near-viewport.ts",
    "tests/cover-hero.test.mjs",
    "scripts/brand/loop-from-video.py",
  ];

  const missing = [...referenced, ...code].filter((path) => !listed.has(path));
  assert.deepEqual(
    missing,
    [],
    `these files are part of the cover but not in the handover manifest:\n  ${missing.join("\n  ")}`,
  );
});

test("the reel order in the document is the order the hero plays", () => {
  const order = plates();
  assert.equal(order.length, 3, `the hero declares ${order.length} plates, the document promises three`);

  const printed = `01 ${order[0]} · 02 ${order[1]} · 03 ${order[2]}`;
  assert.ok(
    doc.includes(printed),
    `the handover document must print the reel as "${printed}" — otherwise the contract describes a different cover`,
  );

  const opening = component.match(/const OPENING_PLATE = "([\w-]+)"/)?.[1];
  assert.equal(opening, "vortex", "the issue is opened by the vortex plate");
  assert.equal(order[1], "Вихрь", "and the vortex plate is the second one in the reel");
});
