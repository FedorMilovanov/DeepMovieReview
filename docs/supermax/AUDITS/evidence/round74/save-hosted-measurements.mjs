import { readFileSync, writeFileSync } from "node:fs";

const obj = JSON.parse(readFileSync("/tmp/r74/safari-payload.json", "utf8"));
const cw = JSON.parse(readFileSync("/tmp/r74/contrast-webkit.json", "utf8"));
const head = "312c02359120feac47493060beb56a8a5d42225e";
const out = "docs/supermax/AUDITS/evidence/round74";

writeFileSync(`${out}/real-safari-per-kind-settled.json`, JSON.stringify({
  provenance: {
    transport: `node scripts/read-a11y-evidence.mjs 144330671738 <out> ${head}`,
    checkId: 144330671738, checkName: "Accessibility evidence (safari-voiceover)",
    checkHead: head, run: 47126554759, job: 144324439875,
    engine: "real Safari 27.2, macOS 15, Apple Events", route: "http://127.0.0.1:3213/films",
    parsedFrom: "summary.failures[0] after the word unfinished, to the last closing brace; stack frames excluded; nothing reconstructed",
  },
  questionSettled: "R72 marked perKindBreakdownProven false. W38 published sizeReportingByKind; this run answers it.",
  measured: {
    sizeReportingByKind: obj.sizeReportingByKind, initiatorTypes: obj.initiatorTypes,
    otherBlocking: obj.otherBlocking, readyState: obj.readyState,
    declared: obj.declared, recorded: obj.recorded,
    zeroResponseCount: obj.zeroResponseCount, sameOriginEntryCount: obj.sameOriginEntryCount,
    navigation: obj.navigation,
  },
  verdict: {
    everyDeclaredStylesheetAndScriptReportsZero: true,
    unattributedIsTheOnlyPopulationWithSizes: true,
    perKindCalibrationWouldHaveWorked: true,
    perKindStillNotAdopted: "It would add nothing on Safari (styles and scripts permanently UNMEASURED) and on Chromium it duplicates the network log, while re-introducing risk on any engine where SOME scripts report sizes. The W36 retraction stands.",
    falsePositiveGone: obj.suspected.length === 0,
    frontLoadedFieldsSurvivedTheMessage: true,
    holderStillUnnamed: "declared equals recorded, otherBlocking empty, readyState interactive, domContentLoaded 21ms, loadEventStart 0. Nothing the probe enumerates holds this load.",
  },
  payload: obj,
}, null, 2) + "\n");

writeFileSync(`${out}/webkit-contrast-green-but-unexercised.json`, JSON.stringify({
  provenance: {
    transport: `node scripts/read-a11y-evidence.mjs 144332638937 <out> ${head}`,
    checkId: 144332638937,
    manifest: { chunks: 171, bytes: 511412, sha256: "2239fe0c22638ae2fb16d45e6133ada26cabbb7948de32db23679933ca2c14c8" },
    transportVerified: true,
  },
  job: "Rendered contrast (webkit)", jobId: 144324439984, conclusion: "success",
  scans: cw.scans.length, summaryFailures: cw.summary.failures,
  backgroundRows: 539, rowsCarryingAlphaDefectiveBoxes: 539, rowsWithAlphaDefects: 0,
  maskEscalations: 1, boxIssues: 0,
  verdict: "GREEN, but the W39 fix was NEVER EXERCISED: zero alpha defects occurred in this run, so the recovery ladder was not needed. This run is NOT evidence that W39 fixes the WebKit alpha failure. GAUGE measured 2 failures in 6 completed runs on code-identical heads; one green run cannot distinguish a fix from a run where the defect did not occur.",
  w39BenefitOnTheFailingCase: "UNPROVEN",
}, null, 2) + "\n");

console.log("both evidence files saved");
