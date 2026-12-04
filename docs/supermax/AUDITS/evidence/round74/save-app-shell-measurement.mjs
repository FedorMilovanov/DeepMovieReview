import { readFileSync, writeFileSync } from "node:fs";

const raw = readFileSync("/tmp/r74/app-prefix.txt", "utf8");
// The annotation escapes quotes; unescape only that, then cut at the last
// complete field. Nothing past the cut is reconstructed.
const unescaped = raw.replace(/\\"/g, '"');
// The cut lands inside the zeroResponse array. Take everything before that
// array — every field ahead of it is complete — and close the outer object.
const cutAt = unescaped.indexOf(',"zeroResponse":[');
const parseable = cutAt > 0 ? `${unescaped.slice(0, cutAt)}}` : null;
let payload = null;
let parseNote = "parsed the visible prefix up to the zeroResponse array, which the annotation cut mid-element; that array is excluded, not reconstructed";
try { payload = parseable ? JSON.parse(parseable) : null; } catch (error) { parseNote = `prefix not parseable: ${error.message}`; }

const out = "docs/supermax/AUDITS/evidence/round74";
writeFileSync(`${out}/app-shell-webkit-per-kind-refutes-per-kind.json`, JSON.stringify({
  provenance: {
    source: "app-shell check-run 144324439691 annotations, run 47126554759",
    checkHead: "312c02359120feac47493060beb56a8a5d42225e",
    engine: "Playwright WebKit (mobile-path-audit), NOT the Apple Events transport",
    route: "/films/the-truman-show/article?spoilers=major",
    parseNote,
    truncated: true,
    nothingReconstructedPastTheCut: true,
  },
  measured: payload ? {
    loadFired: payload.loadFired, suspected: payload.suspected,
    countSuspected: payload.countSuspected, sizeSignal: payload.sizeSignal,
    sizeReporting: payload.sizeReporting, sizeReportingByKind: payload.sizeReportingByKind,
    zeroResponseCount: payload.zeroResponseCount, sameOriginEntryCount: payload.sameOriginEntryCount,
    readyState: payload.readyState, initiatorTypes: payload.initiatorTypes,
    otherBlocking: payload.otherBlocking, declared: payload.declared, recorded: payload.recorded,
    navigation: payload.navigation, network: payload.network,
  } : null,
  verdict: {
    w36ConfirmedOnSecondTransport: "suspected is [] while zeroResponseCount is 13 and network is empty — the fabricated holders are gone here too.",
    w37Confirmed: "every discriminating field is inside the visible prefix; before the reorder sizeReporting sat past the cut.",
    perKindCalibrationREFUTED: "scripts report {entries 13, nonZero 3, zero 10}. A per-kind calibrator would see nonZero > 0 for scripts, trust the ten zeros and name holders again. The false positive would have SURVIVED per-kind calibration on this transport.",
    twoWebKitTransportsDiffer: "Apple Events Safari 27.2 reported scripts nonZero 0; Playwright WebKit reports scripts nonZero 3. Same engine family, different size reporting — so even a per-engine assumption is unsafe.",
    correctsMyOwnR74Claim: "The first draft of OCTANT-ROUND-74 said per-kind calibration would have worked. That was based on the Apple Events payload alone and is WRONG for this transport. Corrected in the report and ledger.",
    productNotFixed: "app-shell still fails: loadFired false, declared == recorded, otherBlocking empty. Better diagnostics is not a product fix.",
  },
  visiblePrefix: raw,
}, null, 2) + "\n");
console.log(JSON.stringify({ parsed: payload !== null, parseNote,
  scripts: payload?.sizeReportingByKind?.scripts, suspected: payload?.suspected }, null, 2));
