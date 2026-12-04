/**
 * R79 / W52. Живой контроль обязан доказывать, КАКУЮ сборку он мерил.
 *
 * Замерено: порт 3919 обслуживался чужой рабочей копией (/tmp/wt-iris, коммит
 * 9bd677f), а не этой веткой. Маршрут /article?spoilers=major там отвечал 308,
 * а здесь 200; сама страница статьи отличается на 126 строк. Все живые
 * контроли R75–R78 измеряли чужой продукт и молчали об этом.
 *
 * Прямая проверка: Next отдаёт /_next/static/<BUILD_ID>/_buildManifest.js из
 * своей сборки. 200 — та же сборка, 404 — чужая, всё прочее — UNMEASURED.
 * Отсутствие показания никогда не выдаётся за совпадение.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

/** Идентификатор сборки, лежащей в рабочем дереве. null, если сборки нет. */
export function localBuildId(root = process.cwd()) {
  try {
    const value = readFileSync(`${root}/.next/BUILD_ID`, "utf8").trim();
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Сверяет обслуживаемую сборку с ожидаемой.
 * @returns {{expected: string|null, status: number|null, matches: boolean|null, reason: string}}
 */
export async function verifyServedBuild(base, expected, fetchImpl = globalThis.fetch, root = process.cwd()) {
  if (typeof expected !== "string" || expected.length === 0) {
    return { expected: null, status: null, matches: null, reason: "no local build id: UNMEASURED" };
  }
  if (typeof fetchImpl !== "function") {
    return { expected, status: null, matches: null, reason: "no fetch available: UNMEASURED" };
  }
  const relative = `/_next/static/${expected}/_buildManifest.js`;
  const url = `${String(base).replace(/\/$/, "")}${relative}`;
  // R80 / W53. Одного кода 200 недостаточно: посторонний сервер, отвечающий 200
  // на любой адрес, обманул прошлую версию этой проверки (замерено живьём).
  // Сравнивается СОДЕРЖИМОЕ манифеста с файлом рабочего дерева.
  // На диске префикса _next нет: .next/static/<id>/_buildManifest.js.
  let localSha = null;
  try { localSha = createHash("sha256").update(readFileSync(`${root}/.next/static/${expected}/_buildManifest.js`)).digest("hex"); }
  catch { return { expected, status: null, matches: null, reason: "local build manifest unreadable: UNMEASURED" }; }
  try {
    const response = await fetchImpl(url, { method: "GET" });
    const status = Number(response?.status);
    if (status === 404) return { expected, status, matches: false, reason: "FOREIGN BUILD: the server does not serve this working tree's build id" };
    if (status !== 200) return { expected, status: Number.isFinite(status) ? status : null, matches: null, reason: `unexpected status ${status}: UNMEASURED` };
    const body = typeof response?.text === "function" ? await response.text() : null;
    if (typeof body !== "string") return { expected, status, matches: null, reason: "served manifest unreadable: UNMEASURED" };
    const servedSha = createHash("sha256").update(Buffer.from(body, "utf8")).digest("hex");
    if (servedSha === localSha) return { expected, status, matches: true, reason: "served build manifest is byte-identical to the working tree" };
    return { expected, status, matches: false, reason: "FOREIGN BUILD: a 200 was returned but the manifest content differs from the working tree" };
  } catch (error) {
    return { expected, status: null, matches: null, reason: `request failed: ${String((error && error.message) || error)}: UNMEASURED` };
  }
}

/**
 * R80 / W53. Готовность сервера — это не «кто-то ответил 200».
 *
 * Замерено живьём: посторонний сервер, занявший порт, отвечал на первой же
 * попытке (54 мс), раньше чем наш next start узнавал про EADDRINUSE, и прежний
 * цикл готовности принимал его за свой. Порт-ретрай в Next включается только
 * в dev, поэтому «next ушёл на другой порт» здесь ни при чём — это гонка.
 *
 * Функция требует совпадения сборки и падает закрыто: чужая сборка — ошибка
 * сразу, несовпадение показаний к концу бюджета — UNMEASURED, а не проход.
 */
export async function waitForVerifiedServer(base, {
  server, expected, root = process.cwd(), attempts = 80, delayMs = 250,
  fetchImpl = globalThis.fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  let last = { expected: expected ?? null, status: null, matches: null, reason: "no attempt completed" };
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (server?.error) throw server.error;
    if (server && server.exitCode !== null && server.exitCode !== undefined) {
      throw new Error(`Preview server exited with code ${server.exitCode} before serving a verified build`);
    }
    try {
      const response = await fetchImpl(base, { signal: AbortSignal.timeout(2000) });
      if (response?.ok) {
        last = await verifyServedBuild(base, expected, fetchImpl, root);
        if (last.matches === true) return last;
        if (last.matches === false) throw new Error(`${last.reason} (base ${base})`);
      }
    } catch (error) {
      if (error instanceof Error && /FOREIGN BUILD/.test(error.message)) throw error;
      /* ограниченное ожидание старта, не результат аудита */
    }
    await sleep(delayMs);
  }
  throw new Error(`Preview server never served a verified build: ${last.reason} (base ${base})`);
}
