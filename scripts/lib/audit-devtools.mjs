import assert from "node:assert/strict";

// Chrome writes this into our fresh, per-process profile when port=0.
export function parseDevToolsActivePort(text) {
  const [portText, browserPath, ...rest] = text.trim().split(/\r?\n/);
  assert.match(portText, /^[1-9]\d{0,4}$/, "Invalid owned Chrome debugging port");
  const port = Number(portText);
  assert.ok(port <= 65535, "Invalid owned Chrome debugging port");
  assert.match(browserPath ?? "", /^\/devtools\/browser\/[a-z0-9-]+$/i, "Invalid owned Chrome browser path");
  assert.equal(rest.length, 0, "Unexpected owned Chrome endpoint data");
  return { base: `http://127.0.0.1:${port}`, browserPath };
}

export function assertOwnedDevToolsVersion(version, endpoint) {
  const websocket = new URL(version.webSocketDebuggerUrl);
  assert.equal(websocket.protocol, "ws:", "Unexpected Chrome debugger protocol");
  assert.equal(websocket.host, new URL(endpoint.base).host, "Chrome debugger endpoint belongs to another listener");
  assert.equal(websocket.pathname, endpoint.browserPath, "Chrome debugger identity differs from our profile");
}
