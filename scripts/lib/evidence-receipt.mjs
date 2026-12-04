/**
 * R82 / W57. Прибор для чтения улик, опубликованных через Checks API.
 *
 * Зачем: манифест объявляет число фрагментов, а сами фрагменты разложены по
 * НЕСКОЛЬКИМ check-run (по 1000 на каждый) и читаются постранично по 100.
 * Дважды подряд ручной разбор обманывался: сначала обрезкой аннотации, затем
 * первой страницей из пяти. Молча неполный приёмник — это FALSE_GREEN чтения.
 *
 * Поэтому чтение падает закрыто: недостающий фрагмент, разрыв нумерации,
 * несовпадение SHA-256 или несжатый поток — ошибка, а не частичный результат.
 * Порядок берётся из ЗАГОЛОВКА фрагмента (chunk-0001), а не из порядка выдачи.
 */
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

/** Разбирает манифест из output.summary. null, если это не улика. */
export function parseManifest(summary) {
  if (typeof summary !== "string" || summary.trim().length === 0) return null;
  let document;
  try { document = JSON.parse(summary); } catch { return null; }
  if (!document || typeof document !== "object") return null;
  if (document.encoding !== "gzip+base64") return null;
  if (!Number.isInteger(document.chunks) || document.chunks <= 0) return null;
  if (typeof document.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(document.sha256)) return null;
  return document;
}

/** Собирает фрагменты по заголовкам и проверяет полноту до распаковки. */
export function assembleChunks(annotations, manifest) {
  const found = new Map();
  for (const row of annotations ?? []) {
    const title = typeof row?.title === "string" ? row.title : "";
    const match = /^chunk-(\d+)$/.exec(title);
    if (!match) continue;
    const index = Number(match[1]);
    if (found.has(index)) throw new Error(`Duplicate evidence chunk ${title}`);
    found.set(index, String(row.message ?? ""));
  }
  const missing = [];
  for (let index = 1; index <= manifest.chunks; index++) if (!found.has(index)) missing.push(index);
  if (missing.length > 0) {
    throw new Error(`Incomplete evidence: ${missing.length} of ${manifest.chunks} chunks missing (first: ${missing.slice(0, 5).join(", ")})`);
  }
  const ordered = [];
  for (let index = 1; index <= manifest.chunks; index++) ordered.push(found.get(index));
  return ordered.join("");
}

/**
 * Проверяет и распаковывает улику.
 * @returns {{manifest: object, payload: unknown, bytes: number, sha256: string}}
 */
export function decodeReceipt({ manifest, annotations }) {
  if (!manifest) throw new Error("No evidence manifest: UNMEASURED");
  const base64 = assembleChunks(annotations, manifest);
  const bytes = Buffer.from(base64, "base64");
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== manifest.sha256) {
    throw new Error(`Evidence sha256 mismatch: manifest ${manifest.sha256}, read ${sha256}`);
  }
  if (Number.isInteger(manifest.bytes) && bytes.length !== manifest.bytes) {
    throw new Error(`Evidence byte count mismatch: manifest ${manifest.bytes}, read ${bytes.length}`);
  }
  let raw;
  try { raw = gunzipSync(bytes); } catch (error) {
    throw new Error(`Evidence is not a complete gzip stream: ${String(error.message)}`);
  }
  return { manifest, payload: JSON.parse(raw.toString("utf8")), bytes: bytes.length, sha256 };
}

/**
 * Какие check-run надо прочитать, чтобы получить все фрагменты.
 *
 * Идентификаторы частей приходят из УДАЛЁННОГО манифеста, а дальше попадают в
 * аргумент команды. Поэтому каждый обязан быть целым положительным числом:
 * строка вроде "--help" или "1; rm" не должна доехать до запуска процесса.
 * Негодный манифест — ошибка, а не частичное чтение.
 */
export function receiptCheckRunIds(manifest, primaryId) {
  const parts = Array.isArray(manifest?.parts) ? manifest.parts : [];
  const ids = parts.length === 0 ? [primaryId] : parts.map(part => part?.id);
  for (const id of ids) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error(`Invalid evidence check-run id in manifest: ${JSON.stringify(id)}`);
    }
  }
  return ids;
}
