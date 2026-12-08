// Copy to isolated checkout root, bundle with esbuild --platform=node --format=cjs
// --packages=external, execute with EXPECT=base|patch|inverted. Synthetic rows.
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleCorrectionTable } from "./src/components/film-article/article-correction-table";
const block = { id: "synthetic", kind: "corrections", caption: "Synthetic", contentSpoilerLevel: "NONE", rows: [
  { id: "absence-row", commonClaim: "A is present", onScreen: "A is absent", contentSpoilerLevel: "NONE", absentFromMaster: true, absenceOf: "sound", absenceBasis: "running-time" },
  { id: "cited-row", commonClaim: "B is absent", onScreen: "B is present", contentSpoilerLevel: "NONE", evidenceId: "ev-b" },
] } as const;
const evidence = new Map([["ev-b", { id: "ev-b", label: "Recorded observation", spoilerLevel: "NONE" }]]);
const html = renderToStaticMarkup(<ArticleCorrectionTable block={block as never} filmSlug="synthetic"
  spoilerLevel="FULL" evidenceById={evidence as never} describeMeasurement={() => undefined}/>);
const row = (id: string) => {const m=html.match(new RegExp(`<tr id="${id}">([\\s\\S]*?)<\\/tr>`));assert.ok(m, `missing ${id}`);return m[1];};
const a=row("absence-row"), b=row("cited-row");
const notice=(s: string)=>s.includes('data-absence-claim="true"');
assert.ok(a.includes("A is absent")&&b.includes("Recorded observation"));
const result={mode:process.env.EXPECT,absenceMarked:notice(a),citedMarked:notice(b),absenceNotice:a.includes("Заявлено, но не проверено"),citedEvidenceLink:b.includes("#evidence-ev-b")};
if(result.mode==='base')assert.deepEqual([result.absenceMarked,result.citedMarked],[false,false]);
else if(result.mode==='patch')assert.deepEqual([result.absenceMarked,result.citedMarked],[true,false]);
else if(result.mode==='inverted')assert.deepEqual([result.absenceMarked,result.citedMarked],[false,true]);
else throw new Error('EXPECT=base|patch|inverted required');
console.log(JSON.stringify(result));
