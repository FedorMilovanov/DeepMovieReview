#!/usr/bin/env node
// Optional forensic helper for an already-saved capture PNG. This reports
// alpha distribution only; it is not the rendered-contrast product gate.
import { randomUUID } from "node:crypto";
import { closeSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";

const usage = "Usage: node scripts/inspect-anomaly-frame.mjs <frame.png> [--rect x,y,width,height] [--json report.json]";

function parseArgs(args) {
  let inputPath = null;
  let rectText = null;
  let jsonPath = null;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--rect" || arg === "--json") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      if (arg === "--rect") {
        if (rectText !== null) throw new Error("--rect may be specified only once");
        rectText = value;
      } else {
        if (jsonPath !== null) throw new Error("--json may be specified only once");
        jsonPath = value;
      }
      index++;
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (inputPath === null) inputPath = arg;
    else throw new Error(`Unexpected positional argument: ${arg}`);
  }
  if (!inputPath) throw new Error("A PNG input path is required");
  return { inputPath, rectText, jsonPath };
}

function safeReportPath(inputPath, jsonPath) {
  const inputAbsolute = resolve(inputPath);
  const reportAbsolute = resolve(jsonPath);
  const inputRealPath = realpathSync(inputAbsolute);
  const inputStat = statSync(inputAbsolute);
  const reportDirectory = realpathSync(dirname(reportAbsolute));
  const reportPath = join(reportDirectory, basename(reportAbsolute));
  if (reportPath === inputRealPath) throw new Error("JSON report path must not overwrite the input PNG");
  let reportLstat;
  try { reportLstat = lstatSync(reportPath); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (reportLstat?.isSymbolicLink()) throw new Error("JSON report path must not be a symbolic link");
  if (reportLstat && !reportLstat.isFile()) throw new Error("JSON report path must be a regular file");
  if (reportLstat) {
    const reportStat = statSync(reportPath);
    if (inputStat.dev === reportStat.dev && inputStat.ino === reportStat.ino) {
      throw new Error("JSON report path must not alias the input PNG");
    }
  }
  return reportPath;
}

function writeJsonAtomically(reportPath, report) {
  const contents = `${JSON.stringify(report, null, 2)}\n`;
  const temporaryPath = join(dirname(reportPath), `.${basename(reportPath)}.${randomUUID()}.tmp`);
  let descriptor;
  try {
    descriptor = openSync(temporaryPath, "wx", 0o600);
    writeFileSync(descriptor, contents, "utf8");
    fsyncSync(descriptor);
    const completeDescriptor = descriptor;
    descriptor = undefined;
    closeSync(completeDescriptor);
    // rename replaces the destination entry atomically; it never follows a
    // symlink/hardlink created there after the preflight check.
    renameSync(temporaryPath, reportPath);
  } catch (error) {
    if (descriptor !== undefined) closeSync(descriptor);
    try { unlinkSync(temporaryPath); } catch {}
    throw error;
  }
}

function parseRect(text, width, height) {
  const parts = text.split(",");
  if (parts.length !== 4 || parts.some(part => !/^(0|[1-9]\d*)$/.test(part))) {
    throw new Error("--rect must be four non-negative integer coordinates: x,y,width,height");
  }
  const [x, y, rectWidth, rectHeight] = parts.map(Number);
  if (![x, y, rectWidth, rectHeight].every(Number.isSafeInteger) || rectWidth < 1 || rectHeight < 1) {
    throw new Error("--rect coordinates must be safe integers with positive width and height");
  }
  const right = x + rectWidth, bottom = y + rectHeight;
  if (!Number.isSafeInteger(right) || !Number.isSafeInteger(bottom) || right > width || bottom > height) {
    throw new Error(`--rect ${text} lies outside the ${width}x${height} PNG`);
  }
  return { x, y, width: rectWidth, height: rectHeight };
}

function profileFrame(inputPath, bytes, rectText) {
  let png;
  try { png = PNG.sync.read(bytes); }
  catch (error) { throw new Error(`Cannot decode PNG ${inputPath}: ${error.message}`, { cause: error }); }
  const rect = rectText === null
    ? { x: 0, y: 0, width: png.width, height: png.height }
    : parseRect(rectText, png.width, png.height);
  const alphaCounts = new Map();
  const rows = new Map();
  const columns = new Map();
  const firstPixels = [];
  let defective = 0;
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      const offset = (y * png.width + x) * 4;
      const alpha = png.data[offset + 3];
      if (alpha === 255) continue;
      defective++;
      alphaCounts.set(alpha, (alphaCounts.get(alpha) ?? 0) + 1);
      rows.set(y, (rows.get(y) ?? 0) + 1);
      columns.set(x, (columns.get(x) ?? 0) + 1);
      if (firstPixels.length < 8) firstPixels.push({ x, y, alpha,
        rgb: [png.data[offset], png.data[offset + 1], png.data[offset + 2]] });
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  }
  const sampled = rect.width * rect.height;
  const hottest = map => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 5).map(([coordinate, count]) => ({ coordinate, count }));
  return {
    schema: "dmr-anomaly-frame-profile/v1",
    file: basename(inputPath),
    dimensions: { width: png.width, height: png.height },
    sampleRect: rect,
    sampled,
    defective,
    share: defective / sampled,
    alphaHistogram: [...alphaCounts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .map(([alpha, count]) => ({ alpha, count })),
    firstPixels,
    defectBounds: defective ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } : null,
    hottestRows: hottest(rows).map(({ coordinate: y, count }) => ({ y, count })),
    hottestColumns: hottest(columns).map(({ coordinate: x, count }) => ({ x, count })),
    verdicts: {
      sampledOpaque: defective === 0,
      strictAlpha255: defective === 0 ? "pass" : `fail: ${defective} non-opaque pixel(s) of ${sampled}`,
      leakVote: "not-assessed-by-this-profiler",
    },
    limitation: "PNG alpha profile only; this does not establish the sampled contrast box, capture cause, or a WCAG verdict.",
  };
}

async function main() {
  let options;
  try { options = parseArgs(process.argv.slice(2)); }
  catch (error) {
    console.error(`${error.message}\n${usage}`);
    process.exitCode = 2;
    return;
  }
  let reportPath = null;
  if (options.jsonPath) {
    try { reportPath = safeReportPath(options.inputPath, options.jsonPath); }
    catch (error) {
      console.error(`Unsafe JSON report path ${options.jsonPath}: ${error.message}`);
      process.exitCode = 2;
      return;
    }
  }
  let report;
  try { report = profileFrame(options.inputPath, readFileSync(options.inputPath), options.rectText); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  if (reportPath) {
    try { writeJsonAtomically(reportPath, report); }
    catch (error) {
      console.error(`Cannot write JSON report ${reportPath}: ${error.message}`);
      process.exitCode = 2;
      return;
    }
  }
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.defective === 0 ? 0 : 1;
}

await main();
