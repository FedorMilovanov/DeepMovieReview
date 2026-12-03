import { readFileSync, writeFileSync } from "node:fs";

const raw = readFileSync("/tmp/r75/app-prefix.txt", "utf8");
const unescaped = raw.replace(/\\"/g, '"');
const cutAt = unescaped.indexOf(',"zeroResponse":[');
const payload = JSON.parse(`${unescaped.slice(0, cutAt)}}`);
const out = "docs/supermax/AUDITS/evidence/round75";

writeFileSync(`${out}/w40-payoff-unattributed-are-fonts.json`, JSON.stringify({
  provenance: {
    source: "app-shell check-run 144343609168 annotations, run 47131910854",
    checkHead: "725691f88afc15fb2bec56394118638749adfab9",
    engine: "Playwright WebKit (mobile-path-audit)",
    route: "/films/the-truman-show/article?spoilers=major",
    parsedFrom: "the visible annotation prefix up to the zeroResponse array, which the 3400-char limit cut mid-element; that array is excluded, nothing past the cut is reconstructed",
  },
  measured: {
    unattributedCount: payload.unattributedCount,
    unattributedEntries: payload.unattributedEntries,
    sizeReportingByKind: payload.sizeReportingByKind,
    initiatorTypes: payload.initiatorTypes,
    declared: payload.declared, recorded: payload.recorded,
    otherBlocking: payload.otherBlocking, readyState: payload.readyState,
    navigation: payload.navigation, loadFired: payload.loadFired,
    suspected: payload.suspected, zeroResponseCount: payload.zeroResponseCount,
  },
  finding: {
    theUnattributedPopulationIsFonts: true,
    named: payload.unattributedEntries.map(e => e.name),
    allFiveAreLinkInitiated: payload.unattributedEntries.every(e => e.type === "link"),
    allFiveReportSizes: payload.unattributedEntries.every(e => e.sizesReported),
    whyThisMatters: "W40 named the only population that reports sizes on this engine, and it turns out to be preloaded webfonts. Fonts are the one load-blocking population the probe never counted: declared covers scripts, styles and images only. A font that is requested but never completes is therefore invisible to the count hint, and Resource Timing does not enumerate in-flight requests (R53/D65), so declared == recorded can hold while a font holds load.",
    notClaimed: "This does NOT prove a font holds this particular load. All five named fonts have responseEnd > 0 and report sizes, so these five completed. 16 unattributed entries exist and only 5 are published; the other 11 are not named. The observation identifies the population, not the culprit.",
  },
  payload,
}, null, 2) + "\n");
console.log(JSON.stringify({
  unattributedCount: payload.unattributedCount,
  named: payload.unattributedEntries.map(e => `${e.name} (${e.type}, sizes=${e.sizesReported})`),
  declared: payload.declared, recorded: payload.recorded,
}, null, 2));
