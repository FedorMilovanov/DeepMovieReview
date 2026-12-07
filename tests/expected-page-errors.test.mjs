import test from "node:test";
import assert from "node:assert/strict";
import { isExpectedRscPrefetchError } from "../scripts/lib/expected-page-errors.mjs";

// The reading audit excuses exactly one page-error shape: WebKit's discarded
// speculative RSC prefetch to the audited origin. The previous predicate compared
// the host as a substring, so a foreign origin that merely mentioned the host was
// forgiven too — and no test saw it (the 265 domain tests and the 172 Node tests
// pass on the old predicate). Each foreign case below was forgiven by it.
const base = "http://127.0.0.1:3212";
const shape = url => `Fetch API cannot load ${url} due to access control checks.`;

test("the discarded same-origin RSC prefetch is the only excused page error", () => {
  assert.equal(isExpectedRscPrefetchError(
    shape("http://127.0.0.1:3212/films/the-truman-show?_rsc=1a2b3"), base), true);
  assert.equal(isExpectedRscPrefetchError(
    shape("http://127.0.0.1:3212/?_rsc=1a2b3"), "http://127.0.0.1:3212/films"), true);
  // A different port or scheme is a different origin.
  assert.equal(isExpectedRscPrefetchError(shape("http://127.0.0.1:3213/?_rsc=1a2b3"), base), false);
  assert.equal(isExpectedRscPrefetchError(shape("https://127.0.0.1:3212/?_rsc=1a2b3"), base), false);
});

test("a foreign origin that merely mentions the audited host is not excused", () => {
  for (const url of [
    "https://evil.example/127.0.0.1:3212/?_rsc=1a2b3",        // host in the path
    "https://evil.example/collect?next=http://127.0.0.1:3212&_rsc=1a2b3", // host in the query
    "http://127.0.0.1:3212@evil.example/?_rsc=1a2b3",          // host as userinfo
    "http://127.0.0.1:3212.evil.example/?_rsc=1a2b3",          // host as a subdomain label
    "https://evil.example/?_rsc=http://127.0.0.1:3212",        // host inside the RSC key
  ]) {
    assert.equal(isExpectedRscPrefetchError(shape(url), base), false, url);
  }
});

test("the other conditions of the shape stay required", () => {
  // Not an access-control failure.
  assert.equal(isExpectedRscPrefetchError("TypeError: Failed to fetch http://127.0.0.1:3212/?_rsc=1a2b3", base), false);
  // No RSC key at all.
  assert.equal(isExpectedRscPrefetchError(shape("http://127.0.0.1:3212/films/the-truman-show"), base), false);
  // Our RSC URL beside a foreign RSC URL: the message is not about our fetch alone.
  assert.equal(isExpectedRscPrefetchError(
    `${shape("http://127.0.0.1:3212/?_rsc=1a2b3")} Also: ${shape("https://evil.example/?_rsc=9")}`, base), false);
  // An unusable base excuses nothing.
  assert.equal(isExpectedRscPrefetchError(shape("http://127.0.0.1:3212/?_rsc=1a2b3"), "not a url"), false);
});
