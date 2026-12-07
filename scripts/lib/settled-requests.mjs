// Which requests still count as "in flight" when a page must go quiet.
//
// A script or stylesheet the browser already received is not pending, even if
// Playwright never delivered its `requestfinished` event: on a cold runner the
// chunk arrives and the event is lost (02ae285 failed a docs-only commit whose
// code was identical to a green head). The same asset WITHOUT a response stays
// pending, and so does every other resource type — only a delivered
// script/stylesheet is excused, so a genuinely stuck fetch still fails.
export const DELIVERED_STATIC_TYPES = new Set(["script", "stylesheet"]);

// `responded` holds the Request objects Playwright reported a response for
// (`response.request()` is the same object the "request" event emitted). Keying
// by address instead would excuse a request that never got a response whenever
// any other request to the same URL had one.
export function isDeliveredStatic(request, responded) {
  return DELIVERED_STATIC_TYPES.has(request.resourceType()) && responded.has(request);
}
