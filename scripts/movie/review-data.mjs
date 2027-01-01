// Run the same server projection for the private preview and browser assertions.
// Only the preview decides which projections to embed in its private export.
import { createRequire } from "node:module";
import { build } from "esbuild";

export async function reviewData() {
  const result = await build({
    stdin: {
      contents: `
        export { project, publication } from "./src/data/movie/project";
        export { projectPeople } from "./src/data/movie/people";
        export { chapterUrl } from "./src/lib/scripture";
      `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "cjs",
    platform: "node",
    write: false,
  });
  const ref = { exports: {} };
  new Function("module", "require", result.outputFiles[0].text)(ref, createRequire(import.meta.url));
  return ref.exports;
}
