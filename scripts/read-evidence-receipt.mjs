#!/usr/bin/env node
/**
 * R82 / W57. Читает улику, опубликованную через Checks API, целиком и с проверкой.
 *
 * Использование:
 *   node scripts/read-evidence-receipt.mjs <checkRunId> [outfile.json]
 *
 * Читает манифест, затем ВСЕ объявленные части и ВСЕ страницы аннотаций,
 * собирает фрагменты по заголовкам, сверяет SHA-256 и только потом распаковывает.
 * Неполный приёмник — ошибка, а не частичный результат.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseManifest, decodeReceipt, receiptCheckRunIds } from "./lib/evidence-receipt.mjs";

/**
 * Владелец/имя репозитория попадает в аргумент команды, поэтому проверяется
 * строгим образцом: ведущее тире превратило бы значение в флаг, а перевод
 * строки или пробел разорвали бы аргумент. Негодное значение — ошибка.
 */
export function safeRepository(value) {
  const slug = typeof value === "string" ? value : "";
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(slug) ? slug : null;
}

const repository = safeRepository(process.env.GITHUB_REPOSITORY ?? "FedorMilovanov/DeepMovieReview");
assert.ok(repository, "GITHUB_REPOSITORY must be a plain owner/name slug");

/** Путь API собирается только из целых идентификаторов и постоянных сегментов. */
export function safeApiPath(path) {
  return /^\/check-runs\/\d+(?:\/annotations\?per_page=100&page=\d+)?$/.test(String(path)) ? String(path) : null;
}

function api(path) {
  assert.ok(safeApiPath(path), `Unexpected API path: ${path}`);
  const text = execFileSync("gh", ["api", `repos/${repository}${path}`], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return JSON.parse(text);
}

/** Постраничное чтение до пустой страницы: первой страницы никогда не хватает. */
export function readAllAnnotations(id, fetchPage = page => api(`/check-runs/${id}/annotations?per_page=100&page=${page}`)) {
  assert.ok(Number.isSafeInteger(id) && id > 0, `Invalid check-run id: ${JSON.stringify(id)}`);
  const all = [];
  for (let page = 1; page <= 50; page++) {
    const rows = fetchPage(page);
    assert.ok(Array.isArray(rows), `Invalid annotation response for check ${id}`);
    if (rows.length === 0) return all;
    all.push(...rows);
  }
  throw new Error(`Annotation pagination did not terminate for check ${id}`);
}

async function main() {
  const [idText, outfile] = process.argv.slice(2);
  assert.ok(idText && /^\d+$/.test(idText), "Usage: node scripts/read-evidence-receipt.mjs <checkRunId> [outfile.json]");
  const primaryId = Number(idText);
  const check = api(`/check-runs/${primaryId}`);
  const manifest = parseManifest(check.output?.summary);
  assert.ok(manifest, `Check ${primaryId} carries no evidence manifest`);
  const ids = receiptCheckRunIds(manifest, primaryId);
  const annotations = [];
  for (const id of ids) annotations.push(...readAllAnnotations(id));
  const receipt = decodeReceipt({ manifest, annotations });
  console.log(JSON.stringify({
    checkRun: primaryId, parts: ids, annotationsRead: annotations.length,
    chunks: manifest.chunks, bytes: receipt.bytes, sha256Verified: receipt.sha256 === manifest.sha256,
    revision: manifest.revision, measured: manifest.measured ?? null,
  }, null, 2));
  if (outfile) {
    writeFileSync(outfile, `${JSON.stringify(receipt.payload, null, 2)}\n`);
    console.log(`payload written to ${outfile}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => { console.error(String(error.message ?? error)); process.exitCode = 1; });
}
