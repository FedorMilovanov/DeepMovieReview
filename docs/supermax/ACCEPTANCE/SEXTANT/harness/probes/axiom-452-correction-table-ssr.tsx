// Copy into exact checkout root and bundle with its esbuild/tsconfig (Node CJS,
// external packages), then execute there. Synthetic content only; expected
// output deliberately demonstrates missing reader-facing qualification.
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleCorrectionTable } from "./src/components/film-article/article-correction-table";

const block = {
  id: "synth", kind: "corrections", caption: "Synthetic", contentSpoilerLevel: "NONE",
  rows: [{ id: "synth-row", commonClaim: "Synthetic beat exists", onScreen: "Synthetic beat is absent",
    contentSpoilerLevel: "NONE", absentFromMaster: true, absenceOf: "sound", absenceBasis: "running-time" }],
} as const;
const html = renderToStaticMarkup(<ArticleCorrectionTable block={block as never} filmSlug="synthetic"
  spoilerLevel="FULL" evidenceById={new Map()} describeMeasurement={() => undefined} />);
assert.ok(html.includes("Что удалось проверить") && html.includes("Synthetic beat is absent"));
assert.ok(!html.includes("running-time") && !html.includes("не проверено") && !html.includes("заявлен"));
console.log(html);
