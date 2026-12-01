import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Every `/art/<file>` mention anywhere under `src`, in `.ts` and `.tsx` alike.
 *
 * The orphan check used to walk only `src/data/*.ts`, so an asset referenced from
 * a component — a `poster` attribute, a `video.src`, a static import — looked
 * unreferenced and turned the gate red for a file that was actually in use.
 * Media may not be deleted to silence a check, so a false orphan is a blocked
 * candidate with no way out.
 */
export function collectArtReferences(root = "src") {
  const referenced = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        const text = readFileSync(path, "utf8");
        for (const match of text.matchAll(/\/art\/([\w.-]+)/g)) referenced.add(match[1]);
      }
    }
  };
  walk(root);
  return referenced;
}

/** Files in the art directory that no source file mentions. */
export function orphanArtFiles(artDir = "public/art", root = "src") {
  const referenced = collectArtReferences(root);
  return readdirSync(artDir).filter((name) => !referenced.has(name));
}
