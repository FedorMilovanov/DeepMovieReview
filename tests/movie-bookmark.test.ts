import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStudyHash, studyHash } from "@/lib/movie/bookmark";

const slug = "film-2";
const key = "a-choice";
const person = "film2-ch-23";

test("the other view of a portrait has its own strict address without granting access", () => {
  const place = { slug, person, reverse: true } as const;
  const hash = "#study/film-2/portrait/film2-ch-23/reverse";
  assert.equal(studyHash(place), hash);
  assert.deepEqual(parseStudyHash(hash), place);
  for (const suffix of ["/", "/full", "?spoilers=full", "/1", "/reverse"])
    assert.equal(parseStudyHash(hash + suffix), null);
});

test("meeting bookmarks use one-based moments and zero-based viewpoints", () => {
  for (const moment of [0, 1, 2]) {
    for (const side of [0, 1, 2]) {
      const place = { slug, key, moment, side };
      const hash = `#study/film-2/meeting/a-choice/${moment + 1}/${side}`;
      assert.equal(studyHash(place), hash);
      assert.deepEqual(parseStudyHash(hash), place);
    }
  }
});

test("sharing a location never shares the reader's answers, notes or spoiler permission", () => {
  const privateState = { level: "FULL", impression: 2, passage: true, note: "personal" };
  const profile = { slug, person, ...privateState };
  const meeting = { slug, key, moment: 0, side: 2, ...privateState };
  assert.equal(studyHash(profile), "#study/film-2/portrait/film2-ch-23");
  assert.deepEqual(parseStudyHash(studyHash(profile)), { slug, person });
  assert.equal(studyHash(meeting), "#study/film-2/meeting/a-choice/1/2");
  assert.deepEqual(parseStudyHash(studyHash(meeting)), { slug, key, moment: 0, side: 2 });
});

test("study fragments require exact segment counts and canonical numbers", () => {
  for (const hash of [
    "",
    "#scene-1-2",
    "study/a/portrait/b",
    "#study/a/portraits/b",
    "#study/a/portrait/b/",
    "#study/a/portrait/b/FULL",
    "#study/a/portrait/b?answer=2",
    "#study/a/meeting/b/1",
    "#study/a/meeting/b/1/0#extra",
    "#study/a/meeting/b/1/0/1",
    "#study/a/meeting/b/1/0\n",
    ...["0", "4", "-1", "01", "1.0", "1e0", "%31", " 1", ""].map((n) => `#study/a/meeting/b/${n}/0`),
    ...["3", "-1", "00", "1.0", "+1", ""].map((n) => `#study/a/meeting/b/1/${n}`),
  ]) {
    assert.equal(parseStudyHash(hash), null, hash);
  }
});

test("unsafe identifiers and invalid indices cannot be read or written", () => {
  const place = { slug, key, moment: 1, side: 0 };
  for (const id of [
    "",
    "-a",
    "a-",
    "a--b",
    "A",
    "a b",
    "a/b",
    "a%2Fb",
    "..",
    "a#b",
    "a?b",
    "__proto__",
    "prototype",
    "constructor",
    "a".repeat(129),
  ]) {
    assert.equal(parseStudyHash(`#study/${id}/portrait/b`), null);
    assert.equal(parseStudyHash(`#study/a/portrait/${id}`), null);
    assert.equal(parseStudyHash(`#study/a/meeting/${id}/2/0`), null);
    assert.throws(() => studyHash({ slug: id, person }), TypeError);
    assert.throws(() => studyHash({ slug, person: id }), TypeError);
    assert.throws(() => studyHash({ ...place, key: id }), TypeError);
  }
  for (const n of [-1, 3, 0.5, NaN, Infinity]) {
    assert.throws(() => studyHash({ ...place, moment: n }), TypeError);
    assert.throws(() => studyHash({ ...place, side: n }), TypeError);
  }
});

test("the second look starts fresh even when shared from a completed comparison", () => {
  const place = { slug, reconsider: true } as const;
  const completed = { ...place, level: "FULL", response: { first: 1, second: 2, step: 2 } };
  const hash = "#study/film-2/reconsider";
  assert.equal(studyHash(completed), hash);
  assert.deepEqual(parseStudyHash(hash), place);
  for (const suffix of ["/", "/full", "/0/1", "?answer=2", "#2", "/reconsider"])
    assert.equal(parseStudyHash(hash + suffix), null);
});

test("a reverse angle keeps the original chair and moment but never carries consent", () => {
  for (const moment of [0, 1, 2]) {
    for (const side of [0, 1, 2]) {
      const place = { slug, key: "friend", moment, side, backstage: true } as const;
      const hash = studyHash(place);
      assert.deepEqual(parseStudyHash(hash), place);
      assert.equal(parseStudyHash(hash + "/full"), null);
      assert.equal(parseStudyHash(hash.replace("/friend/", "/power/")), null);
      assert.throws(() => studyHash({ ...place, key: "power" }));
    }
  }
});
