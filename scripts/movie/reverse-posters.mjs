/** The same six reverse views for reduced motion, Lite and lost contexts. */
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const bundle = await build({
  entryPoints: ["src/components/movie/scene/countershot.ts"],
  bundle: true, write: false, platform: "browser", format: "iife", globalName: "stage",
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 896, height: 480 } });
  await page.setContent("<style>body{margin:0}canvas{width:896px;height:480px}</style>");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const prop of ["monitor", "radio"]) {
    const images = await page.evaluate(kind => {
      const canvas = document.body.appendChild(document.createElement("canvas"));
      const model = window.stage.mountCountershot(canvas, () => { throw Error("No 3D"); }, kind);
      const prints = [3, 4, 5].map(index => {
        model.focus(index, true);
        return canvas.toDataURL("image/webp", .91);
      });
      canvas.remove();
      model.dispose();
      return prints;
    }, prop);
    assert.equal(new Set(images).size, 3);
    for (const [i, image] of images.entries()) {
      assert(image.startsWith("data:image/webp;base64,"));
      const bytes = Buffer.from(image.split(",")[1], "base64");
      assert(bytes.length > 8000);
      await writeFile("public/movie/objects/" + prop + "-" + i + ".webp", bytes);
    }
  }
} finally {
  await browser.close();
}
