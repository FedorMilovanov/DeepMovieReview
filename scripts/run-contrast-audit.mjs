// Own the short-lived preview server for the dedicated rendered-contrast job.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { localBuildId, waitForVerifiedServer } from "./lib/build-identity.mjs";

const base = "http://127.0.0.1:3214";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3214"], { stdio: "inherit" });
let serverError;
server.on("error", error => { serverError = error; });
try {
  // R80 / W53. Прежняя проверка «любой 200 на порту» принимала посторонний
  // сервер за свой (замерено: 54 мс, первая попытка). Готовность теперь
  // требует совпадения манифеста сборки с рабочим деревом.
  const identity = await waitForVerifiedServer(base, {
    server: { get error() { return serverError; }, get exitCode() { return server.exitCode; } },
    expected: localBuildId(),
  });
  assert.equal(identity.matches, true, "Rendered-contrast preview must serve this working tree's build");
  const audit = spawn(process.execPath, ["scripts/accessibility-audit.mjs"], {
    stdio: "inherit", env: { ...process.env, BASE_URL: base, A11Y_RENDERED_CONTRAST: "true" },
  });
  const [code] = await once(audit, "exit");
  process.exitCode = code === 0 ? 0 : 1;
} finally { server.kill(); }
