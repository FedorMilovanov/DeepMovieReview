import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

// Why this file exists.
//
// `libc` in package-lock.json is written by the npm that last resolved the
// lock, not by anything in package.json. npm 10 (still the npm bundled with
// some Node 24 images, and the npm on the older stands) emits none of these
// fields at all, and a single `npm install` on npm 10 deletes every one of
// them from a lock that had them. The lock then still installs on glibc, so
// nothing in CI notices — but `npm install --os=linux --cpu=x64 --libc=musl`
// on npm 11 then resolves *both* libc variants of six native families and
// plans 13 x64 platform links instead of 8, i.e. glibc binaries on a musl
// host. Measured on this tree before the fields were restored: 13 links and
// 330 packages; after: 8 links and 325 packages, one variant per family.
//
// The registry declares `libc` for the versions in this lock as follows:
// @img/sharp* 16 entries, @oxlint/binding-linux-* 8, @next/swc-linux-* 4,
// @tailwindcss/oxide-linux-* 4, lightningcss-linux-* 4 — 36 in total. The
// value is a single-element array: ["glibc"] or ["musl"].
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));

// Architectures are spelled out on purpose: an entry that carries `libc` but
// matches none of these is reported as unclassified instead of silently
// passing, so a new binding family forces a decision here rather than a
// silently incomplete contract. The two `-gnueabihf` / `-musleabihf` oklint
// and lightningcss builds are deliberately absent: the registry declares no
// `libc` for them, so they cannot be required to carry one.
const LIBC_BEARING = [
  /^@img\/sharp-linux-/,
  /^@img\/sharp-linuxmusl-/,
  /^@img\/sharp-libvips-linux-/,
  /^@img\/sharp-libvips-linuxmusl-/,
  /^@next\/swc-linux-/,
  /^@oxlint\/binding-linux-(arm64|ppc64|riscv64|s390x|x64)-(gnu|musl)$/,
  /^@tailwindcss\/oxide-linux-(arm64|x64)-(gnu|musl)$/,
  /^lightningcss-linux-(arm64|x64)-(gnu|musl)$/,
];

const entries = Object.entries(lock.packages)
  .filter(([path]) => path.startsWith("node_modules/"))
  .map(([path, entry]) => ({ name: path.slice("node_modules/".length), entry }));

const expectedLibc = name => {
  if (/musl/.test(name)) return ["musl"];
  if (/-gnu$/.test(name)) return ["glibc"];
  // sharp spells its glibc builds without a libc infix: @img/sharp-linux-x64,
  // @img/sharp-libvips-linux-arm64.
  return ["glibc"];
};

test("every native libc variant in the lock declares the libc it is built for", () => {
  const bearing = entries.filter(({ name }) => LIBC_BEARING.some(pattern => pattern.test(name)));
  assert.ok(bearing.length >= 36, `expected at least 36 libc-bearing entries, found ${bearing.length}`);

  const stripped = bearing.filter(({ entry }) => !entry.libc).map(({ name }) => name);
  assert.deepEqual(stripped, [],
    "these native bindings lost their `libc` field — regenerate the lock with npm 11, not npm 10");

  const wrong = [];
  for (const { name, entry } of bearing) {
    if (JSON.stringify(entry.libc) !== JSON.stringify(expectedLibc(name))) {
      wrong.push(`${name}: expected ${JSON.stringify(expectedLibc(name))}, found ${JSON.stringify(entry.libc)}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("no entry carries a libc value outside the declared contract", () => {
  const unclassified = entries
    .filter(({ entry }) => entry.libc)
    .filter(({ name }) => !LIBC_BEARING.some(pattern => pattern.test(name)))
    .map(({ name, entry }) => `${name} ${JSON.stringify(entry.libc)}`);
  assert.deepEqual(unclassified, [],
    "a native binding declares libc but is not covered by LIBC_BEARING — extend the contract");
});

test("glibc and musl variants are both described, so the choice is not a coin flip", () => {
  const declared = entries.filter(({ entry }) => entry.libc);
  for (const { name, entry } of declared) {
    assert.equal(entry.libc.length, 1, `${name} declares more than one libc`);
    assert.ok(["glibc", "musl"].includes(entry.libc[0]), name);
  }
  // Each family must offer both, otherwise the field could not be honouring a
  // --libc request at all.
  for (const family of [/@next\/swc-linux-/, /@tailwindcss\/oxide-linux-/, /lightningcss-linux-/, /@img\/sharp-linux/]) {
    const group = declared.filter(({ name }) => family.test(name));
    const variants = new Set(group.map(({ entry }) => entry.libc[0]));
    assert.deepEqual([...variants].sort(), ["glibc", "musl"], `family ${family} lacks one libc variant`);
  }
});
