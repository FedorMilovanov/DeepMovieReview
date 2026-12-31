import { build } from "esbuild";
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
// All still alternatives come from the same scene code as interactive poses.
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  for (const [name, fn] of [
    ["sirius", "mountLamp"],
    ["rain", "mountRain"],
    ["globe", "mountGlobe"],
    ["television", "mountTelevision"],
    ["projector", "mountProjector"],
    ["theatre", "mountTheatre"],
    ["kitchen", "mountKitchen"],
    ["seat", "mountSeat"],
    ["vessel", "mountVessel"],
    ["mirror", "mountMirror"],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue;
    const bundle = await build({
      entryPoints: ["src/components/movie/scene/" + (name === "sirius" ? "sirius-stage" : name) + ".ts"],
      bundle: true,
      write: false,
      platform: "browser",
      format: "iife",
      globalName: "stage",
    });
    const p = await browser.newPage({ viewport: { width: 896, height: 590 }, reducedMotion: "reduce" });
    await p.setContent("<style>body{margin:0}canvas{width:896px;height:590px}</style><canvas></canvas>");
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    const images = await p.evaluate(async (fn) => {
      const c = document.querySelector("canvas");
      const model = window.stage[fn](c, () => {
        throw Error("GPU unavailable");
      });
      const result = [];
      for (let i = 0; i < 3; i++) {
        if (fn === "mountLamp") model.pose([58, 90, 12][i], i === 1, true);
        else model.focus(i);
        if (fn === "mountGlobe") await new Promise((r) => requestAnimationFrame(r));
        result.push(c.toDataURL("image/webp", 0.89));
      }
      model.dispose();
      return result;
    }, fn);
    if (new Set(images).size !== 3) throw Error("Pose unchanged: " + name);
    for (const [i, img] of images.entries()) {
      if (!img.startsWith("data:image/webp;base64,") || img.length < 5000) throw Error("Missing " + name);
      await writeFile(
        "public/movie/objects/" + name + (i || "") + ".webp",
        Buffer.from(img.split(",")[1], "base64"),
      );
    }
    console.log(
      name,
      images.map((i) => i.length),
    );
    await p.close();
  }
} finally {
  await browser.close();
}
