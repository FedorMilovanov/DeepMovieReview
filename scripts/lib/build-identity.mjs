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
export async function verifyServedBuild(base, expected, fetchImpl = globalThis.fetch) {
  if (typeof expected !== "string" || expected.length === 0) {
    return { expected: null, status: null, matches: null, reason: "no local build id: UNMEASURED" };
  }
  if (typeof fetchImpl !== "function") {
    return { expected, status: null, matches: null, reason: "no fetch available: UNMEASURED" };
  }
  const url = `${String(base).replace(/\/$/, "")}/_next/static/${expected}/_buildManifest.js`;
  try {
    const response = await fetchImpl(url, { method: "GET" });
    const status = Number(response?.status);
    if (status === 200) return { expected, status, matches: true, reason: "served build matches the working tree" };
    if (status === 404) return { expected, status, matches: false, reason: "FOREIGN BUILD: the server does not serve this working tree's build id" };
    return { expected, status: Number.isFinite(status) ? status : null, matches: null, reason: `unexpected status ${status}: UNMEASURED` };
  } catch (error) {
    return { expected, status: null, matches: null, reason: `request failed: ${String((error && error.message) || error)}: UNMEASURED` };
  }
}
