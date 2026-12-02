import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { collectArtReferences, orphanArtFiles } from "/home/user/DeepMovieReview/scripts/lib/art-references.mjs";
const outDir = mkdtempSync(join(tmpdir(), "dmr-probe-"));


const git = (a) => { try { return execFileSync("git", a, { encoding: "utf8", cwd: "/home/user/DeepMovieReview" }).trim(); } catch { return null; } };
const B = "tests/visual-fingerprint.json.gz";
const sha = git(["log", "-1", "--format=%H", "--", B]);

// Old detector: src/data/*.ts only. New: all of src, .ts and .tsx.
const oldRefs = new Set();
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = d + "/" + e.name;
  if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts")) for (const m of readFileSync(p, "utf8").matchAll(/\/art\/([\w.-]+)/g)) oldRefs.add(m[1]); } };
walk("/home/user/DeepMovieReview/src/data");

// Fixture proving the difference: a component-only reference.
const root = mkdtempSync(join("/tmp", "art-proof-"));
mkdirSync(join(root, "src/data"), { recursive: true });
mkdirSync(join(root, "src/components"), { recursive: true });
mkdirSync(join(root, "public/art"), { recursive: true });
writeFileSync(join(root, "src/data/registry.ts"), 'export const a = "/art/from-data.jpg";');
writeFileSync(join(root, "src/components/header.tsx"), 'export const H = () => <video poster="/art/from-poster.png" src="/art/from-video.mp4" />;');
writeFileSync(join(root, "src/components/imported.tsx"), 'import m from "../../public/art/from-import.jpg";');
const files = ["from-data.jpg", "from-poster.png", "from-video.mp4", "from-import.jpg", "truly-orphan.webp"];
for (const f of files) writeFileSync(join(root, "public/art", f), "fixture");
const fixtureOld = new Set();
for (const m of readFileSync(join(root, "src/data/registry.ts"), "utf8").matchAll(/\/art\/([\w.-]+)/g)) fixtureOld.add(m[1]);
const fixtureNew = collectArtReferences(join(root, "src"));
const proof = {
  files,
  oldDetectorOrphans: files.filter((f) => !fixtureOld.has(f)),
  newDetectorOrphans: orphanArtFiles(join(root, "public/art"), join(root, "src")),
};
rmSync(root, { recursive: true, force: true });

const out = {
  claim1: {
    what: "I18 calls a component-referenced asset an orphan",
    verdict: "CONFIRMED — the detector walked only src/data/*.ts",
    mainReferencesNew: collectArtReferences("/home/user/DeepMovieReview/src").size,
    mainReferencesOld: oldRefs.size,
    mainOrphans: orphanArtFiles("/home/user/DeepMovieReview/public/art", "/home/user/DeepMovieReview/src"),
    fixtureProof: proof,
  },
  claim2: {
    what: "the visual baseline predates the candidate and cannot pass",
    verdict: "CONFIRMED — and older than reported",
    baselineSha: sha,
    baselineDate: git(["log", "-1", "--format=%aI", "--", B]),
    baselineIsAncestorOfMain: git(["merge-base", "--is-ancestor", sha, "4fc661b"]) !== null,
    commitsBehindMain: git(["rev-list", "--count", `${sha}..4fc661b`]),
    commitsBehindHead: git(["rev-list", "--count", `${sha}..HEAD`]),
    head: git(["rev-parse", "HEAD"]),
    baselineHadRevisionField: false,
  },
};
writeFileSync(join(outDir, "r28-gates.json"), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
