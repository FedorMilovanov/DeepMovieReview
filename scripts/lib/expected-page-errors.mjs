// Which page errors are the one known, bounded shape the reading audit may excuse.
//
// Next answers an RSC prefetch carrying an unknown cache key with a 307 to the
// canonical one; when the reader navigates before that redirect resolves, WebKit
// reports the discarded speculative fetch as "Fetch API cannot load <url> due to
// access control checks" — same origin, no data the reader asked for, and the link
// itself still works through a normal navigation. It is recorded, not hidden, and
// only this shape is excused: anything else stays a page error.
//
// The predicate used to be `message.includes(new URL(base).host)`, which forgives a
// foreign origin that merely mentions our host anywhere in the message — in its
// path, its query or its userinfo (`https://evil.example/127.0.0.1:3212/?_rsc=…`,
// `http://127.0.0.1:3212@evil.example/?_rsc=…`). The comment said "same origin";
// the code checked a substring. The origin of every RSC URL in the message is now
// parsed and compared, and no test covered the predicate before this one.
export function isExpectedRscPrefetchError(message, base) {
  if (!/due to access control checks/i.test(message)) return false;
  let origin;
  try {
    origin = new URL(base).origin;
  } catch {
    return false;
  }
  const candidates = message.match(/https?:\/\/[^\s'"<>)]+/g) ?? [];
  const rscUrls = candidates.filter(candidate => candidate.includes("_rsc="));
  if (!rscUrls.length) return false;
  return rscUrls.every(candidate => {
    try {
      return new URL(candidate).origin === origin;
    } catch {
      return false;
    }
  });
}
