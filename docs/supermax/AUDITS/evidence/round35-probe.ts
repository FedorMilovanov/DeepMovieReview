import assert from "node:assert/strict";
import test from "node:test";
import { filmPackages } from "../src/data/film-registry";

/**
 * PROBE R35 — scriptural attribution, measured before any edit.
 *
 * A. An inline citation must be declared in scriptureRefs (abbreviations normalised).
 * B. A quoted scriptural cry must carry a reference for that cry.
 * C. A purpose asserted for a scriptural act must not rest on the event verse alone.
 */

const BOOKS: Record<string, string> = {
  "бытие": "gen", "быт": "gen",
  "исход": "exod", "исх": "exod",
  "псалом": "ps", "псал": "ps", "пс": "ps",
  "деяния": "acts", "деян": "acts",
  "иоанна": "john", "иоанн": "john", "ин": "john",
  "римлянам": "rom", "рим": "rom",
  "галатам": "gal", "гал": "gal",
  "матфея": "matt", "матфе": "matt", "мф": "matt",
  "марка": "mark", "марк": "mark", "мк": "mark",
  "луки": "luke", "лука": "luke", "лк": "luke",
  "коринфянам": "cor", "кор": "cor",
  "иона": "jonah", "ионы": "jonah", "ион": "jonah",
  "притчи": "prov", "притч": "prov",
  "иаков": "james", "иак": "james",
  "судей": "judg", "суд": "judg",
  "тимофею": "tim", "тим": "tim",
  "ефесянам": "eph", "еф": "eph",
  "второзаконие": "deut", "втор": "deut",
  "евреям": "heb", "евр": "heb",
};

const key = (book: string, chapter: string, verse: string): string | null => {
  const id = BOOKS[book.toLowerCase()];
  return id ? `${id} ${chapter}:${verse.replace(/-/g, "–")}` : null;
};

const cites = (text: string): string[] => {
  const out: string[] = [];
  for (const m of text.matchAll(/([А-Я][а-яё]+)\s(\d+):(\d+(?:[–-]\d+)?)/g)) {
    const k = key(m[1], m[2], m[3]);
    if (k) out.push(k);
  }
  return out;
};

const CRIES: Record<string, string[]> = {
  "осанна": ["matt 21:9", "mark 11:9", "john 12:13"],
  "распни": ["luke 23:21", "john 19:15", "matt 27:22"],
};

const EVENT_ONLY = new Set(["jonah 1:4"]);
const PURPOSE = /посылается с другой целью|чтобы очнуться и вернуться|с другой целью/i;

type Surface = { where: string; text: string; refs: string[] };

const surfaces = (): Surface[] => {
  const out: Surface[] = [];
  for (const pkg of filmPackages) {
    for (const filmModule of pkg.modules ?? []) {
      const rec = filmModule as unknown as Record<string, unknown>;
      if (rec.kind !== "biblical-synthesis") continue;
      const refs = (rec.scriptureRefs as string[] | undefined) ?? [];
      const text = ["observation", "principle", "application", "qualification"]
        .map((f) => (typeof rec[f] === "string" ? (rec[f] as string) : "")).join("\n");
      out.push({ where: `${pkg.film.slug}/${filmModule.id}`, text, refs });
    }
    const article = (pkg as unknown as Record<string, unknown>).article as
      | { sections?: Array<{ blocks?: Array<Record<string, unknown>> }> } | undefined;
    for (const section of article?.sections ?? []) {
      for (const block of section.blocks ?? []) {
        if (typeof block.text !== "string") continue;
        const refs = (block.scriptureRefs as string[] | undefined) ?? [];
        if (!refs.length) continue;
        out.push({ where: `${pkg.film.slug}/${String(block.id)}`, text: block.text, refs });
      }
    }
  }
  return out;
};

test("PROBE A: inline citations that are not declared", () => {
  const rows: string[] = [];
  for (const s of surfaces()) {
    const declared = new Set(s.refs.flatMap(cites));
    for (const c of new Set(cites(s.text))) {
      if (!declared.has(c)) rows.push(`${s.where}: inline ${c} not declared`);
    }
  }
  console.log("PROBE A (" + rows.length + "):\n" + (rows.join("\n") || "(none)"));
  assert.ok(true);
});

test("PROBE B: scriptural cries quoted without a reference for the cry", () => {
  const rows: string[] = [];
  for (const s of surfaces()) {
    const declared = new Set(s.refs.flatMap(cites));
    for (const [cry, allowed] of Object.entries(CRIES)) {
      if (!new RegExp(`«${cry}»`, "i").test(s.text)) continue;
      if (allowed.some((a) => declared.has(a))) continue;
      rows.push(`${s.where}: «${cry}» quoted, none of ${allowed.join("/")} declared`);
    }
  }
  console.log("PROBE B (" + rows.length + "):\n" + (rows.join("\n") || "(none)"));
  assert.ok(true);
});

test("PROBE C: purpose resting on an event-only verse", () => {
  const rows: string[] = [];
  for (const s of surfaces()) {
    if (!PURPOSE.test(s.text)) continue;
    const declared = s.refs.flatMap(cites);
    const event = declared.filter((c) => EVENT_ONLY.has(c));
    if (!event.length) continue;
    const books = new Set(event.map((c) => c.split(" ")[0]));
    const support = declared.some((c) => books.has(c.split(" ")[0]) && !EVENT_ONLY.has(c));
    if (!support) rows.push(`${s.where}: purpose asserted, only event verse ${event.join(",")} declared`);
  }
  console.log("PROBE C (" + rows.length + "):\n" + (rows.join("\n") || "(none)"));
  assert.ok(true);
});

test("PROBE D: same-crowd identity wording", () => {
  const rows: string[] = [];
  for (const s of surfaces()) {
    if (/та толпа, что кричала/i.test(s.text)) rows.push(`${s.where}: asserts one crowd shouted both cries`);
  }
  console.log("PROBE D (" + rows.length + "):\n" + (rows.join("\n") || "(none)"));
  assert.ok(true);
});
