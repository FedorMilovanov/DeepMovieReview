/**
 * R66 / W25 — проверка замечания MAX к патчу R65 и подбор настоящих негативных
 * случаев. Предикат R65 сравнивал последние 8 байт (тип IEND + CRC), но полный
 * чанк IEND занимает 12 байт: 4 байта нулевой длины + тип + CRC. Здесь показано,
 * что суффикс принимает недекодируемые файлы, и подобраны мутации настоящего PNG.
 */
import { PNG } from "pngjs";
const p = new PNG({ width: 2, height: 2 });
for (let i = 0; i < p.data.length; i += 4) { p.data[i]=17; p.data[i+1]=17; p.data[i+2]=15; p.data[i+3]=255; }
const real = PNG.sync.write(p);
const IEND_TYPE = Buffer.from("IEND");
const idx = real.lastIndexOf(IEND_TYPE);
const cases = {
  genuine: real,
  missingIEND: real.subarray(0, idx - 4),
  malformedIENDLength: (() => { const b = Buffer.from(real); b.writeUInt32BE(1, idx - 4); return b; })(),
  badIENDCrc: (() => { const b = Buffer.from(real); b[b.length - 1] ^= 0xff; return b; })(),
  truncatedIDAT: real.subarray(0, idx - 8),
  badIHDRcCrc: (() => { const b = Buffer.from(real); b[28] ^= 0xff; return b; })(),
  headerOnly: Buffer.concat([real.subarray(0, 8), Buffer.alloc(64, 0x41)]),
};
const rows = [];
for (const [name, buf] of Object.entries(cases)) {
  let decodes = false, detail = "";
  try { const d = PNG.sync.read(buf); decodes = d.width > 0 && d.height > 0; detail = `${d.width}x${d.height}`; }
  catch (e) { detail = e.message.slice(0, 60); }
  const oldSuffix = buf.length > 16 && buf.subarray(-8).equals(Buffer.from([0x49,0x45,0x4e,0x44,0xae,0x42,0x60,0x82]));
  rows.push({ case: name, bytes: buf.length, decodes, detail, acceptedByR65Suffix: oldSuffix });
  console.log(`${name.padEnd(20)} bytes=${String(buf.length).padStart(3)} decodes=${String(decodes).padEnd(5)} R65suffix=${String(oldSuffix).padEnd(5)} ${detail}`);
}
const { writeFileSync } = await import("node:fs");
writeFileSync("/home/user/DeepMovieReview/docs/supermax/AUDITS/evidence/round66/png-integrity-cases.json",
  JSON.stringify({ pngjs: "7.0.0", genuineFixtureBase64: real.toString("base64"), rows }, null, 2) + "\n");
