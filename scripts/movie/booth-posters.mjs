/** Re-render after changing a model, lens, light or the selected edition. */
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const bundle = async (entry, platform, format, globalName) =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      platform,
      format,
      globalName,
    })
  ).outputFiles[0].text;
const mod = { exports: {} };
new Function("module", "require", await bundle("src/data/movie/project.ts", "node", "cjs"))(
  mod,
  createRequire(import.meta.url),
);
const { title, director, year } = mod.exports.publication();
const stage = await bundle("src/components/home/booth/stage.ts", "browser", "iife", "studio");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 820 } });
  await page.setContent("<style>body{margin:0}canvas{width:1100px;height:820px}</style><canvas></canvas>");
  await page.addScriptTag({ content: stage });
  const images = await page.evaluate(
    (film) => {
      const canvas = document.querySelector("canvas");
      const bench = window.studio.mountBooth(canvas, film, () => {
        throw Error("3D unavailable");
      });
      const result = {};
      for (const id of ["camera", "lamp", "slate"]) {
        for (const close of [false, true]) {
          bench.pose(id, close, 0, true);
          result[id + (close ? "-detail" : "")] = canvas.toDataURL("image/webp", 0.9);
        }
      }
      bench.dispose();
      return result;
    },
    { title, director, year },
  );
  assert.equal(new Set(Object.values(images)).size, 6);
  await mkdir("public/movie/booth", { recursive: true });
  for (const [name, url] of Object.entries(images)) {
    assert(url.startsWith("data:image/webp;base64,") && url.length > 5000);
    const file = Buffer.from(url.split(",")[1], "base64");
    console.log(name, file.length);
    await writeFile("public/movie/booth/" + name + ".webp", file);
  }
} finally {
  await browser.close();
}
