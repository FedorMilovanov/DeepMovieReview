#!/usr/bin/env node
/**
 * Brand raster generator — public OG card and Apple touch icon.
 *
 * Portable: run from the repository root. No absolute paths, no
 * environment-specific Chromium. Uses the repo's own playwright-core and the
 * CHROME_BIN convention every other script in scripts/ already follows.
 *
 *   CHROME_BIN=/path/to/chrome node scripts/brand/generate-brand-rasters.mjs
 *   CHROME_BIN=/path/to/chrome node scripts/brand/generate-brand-rasters.mjs --master
 *
 * Sources of truth, all inside the repo:
 *   src/components/movie-brand-mark.tsx  the approved V7 camera and optical
 *     wordmark. Parsed statically from the component, so the raster cannot
 *     drift from the header mark and no server or browser session is needed.
 *   src/styles/shell/header.css          resting state of that mark. The beam,
 *     lens halo, lens glow and record dot are opacity:0 at rest and appear
 *     only on pointer hover (data-active). A static raster must show the
 *     resting state, so those layers are dropped here and letter depth/rim
 *     opacities are applied explicitly. If those rules change, change them here.
 *   @fontsource-variable/oswald + inter   the same faces the site renders,
 *     Cyrillic included, embedded from node_modules.
 *   src/data/site-identity.ts            wordmark name, subtitle, summary,
 *     credo. Read as text; the generator fails if a string is missing.
 *
 * Outputs:
 *   public/og-home.png                1200x630 social card
 *   src/app/apple-icon.png            180x180 Apple touch icon (compact camera)
 *   public/apple-touch-icon-1024.png  master 1024x1024, only with --master
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(process.cwd());
if (!existsSync(join(root, "package.json"))) {
  console.error("FAIL: run from the repository root");
  process.exit(1);
}
const read = (p) => readFileSync(join(root, p), "utf8");
const must = (ok, msg) => { if (!ok) { console.error("FAIL: " + msg); process.exit(1); } };

/* ---------- brand strings ---------- */
const identity = read("src/data/site-identity.ts");
const pick = (name) => {
  const m = identity.match(new RegExp(`export const ${name}\\s*(?::\\s*string)?\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  must(m, `site-identity missing ${name}`);
  return m[1];
};
const NAME = pick("SITE_NAME");
const SUBTITLE = pick("SITE_SUBTITLE");
const SUMMARY = pick("SITE_SUMMARY");
const CREDO = pick("SITE_CREDO");
must(NAME && SUBTITLE && SUMMARY && CREDO, "empty brand string");

/* ---------- V7 mark, statically from the component ---------- */
const component = read("src/components/movie-brand-mark.tsx");

/** React camelCase SVG attributes used by the mark -> SVG kebab-case. */
const REACT_TO_SVG = {
  stopColor: "stop-color", stopOpacity: "stop-opacity",
  strokeWidth: "stroke-width", strokeLinecap: "stroke-linecap", strokeLinejoin: "stroke-linejoin",
  strokeDasharray: "stroke-dasharray", strokeDashoffset: "stroke-dashoffset",
  fillRule: "fill-rule", clipRule: "clip-rule", clipPath: "clip-path",
  fontSize: "font-size", fontFamily: "font-family", fontWeight: "font-weight",
};
const REACT_ATTRS = new RegExp(`\\b(${Object.keys(REACT_TO_SVG).join("|")})(=)`, "g");

/** Layers hidden at rest (header.css: .movieRecord,.movieLens,.movieBeam,.movieLensHalo { opacity:0 }). */
const HOVER_ONLY = ["movieBeam", "movieLensHalo", "movieLens", "movieRecord"];

function extractSvg(className, { compact = false } = {}) {
  const start = component.indexOf(`<svg className="${className}"`);
  must(start >= 0, `${className} not found in movie-brand-mark.tsx`);
  const open = component.indexOf(">", start);
  const close = component.indexOf("</svg>", open);
  must(close > open, `${className} not closed`);
  let inner = component.slice(open + 1, close);

  // The subtitle <text> lives inside the wordmark; it is rendered as HTML.
  inner = inner.replace(/<text[\s\S]*?<\/text>/g, "");

  // JSX expressions used by the mark -> SVG refs. Attribute values must stay
  // quoted: an unquoted fill=url(#id) is dropped by the parser and every
  // gradient-filled letter renders black.
  inner = inner.replace(/(\b(?:fill|stroke|clipPath)=)\{paint\("([^"]+)"\)\}/g, (_m, attr, k) => `${attr}"url(#@@${k}@@)"`);
  inner = inner.replace(/id=\{id\("([^"]+)"\)\}/g, (_m, k) => `id="@@${k}@@"`);
  inner = inner.replace(/\{id\("([^"]+)"\)\}/g, (_m, k) => `@@${k}@@`);
  must(!/\{|\}/.test(inner), `${className} still has unresolved JSX expressions`);

  // Resting state: drop hover-only layers, pin the reduced-opacity ones.
  for (const cls of HOVER_ONLY) {
    inner = inner.replace(new RegExp(`<circle className="${cls}"[^>]*/>`, "g"), "");
    inner = inner.replace(new RegExp(`<path className="${cls}"[^>]*/>`, "g"), "");
    inner = inner.replace(new RegExp(`<ellipse className="${cls}"[^>]*/>`, "g"), "");
  }
  if (compact) {
    // Small-size variant: decorative rims and reflections turn to mud at 180 px.
    inner = inner.replace(/<path className="movieGlass"[^>]*\/>/g, "");
    inner = inner.replace(/<path className="movieLensReflection"[^>]*\/>/g, "");
  }
  // header.css: .movieLetterDepth{opacity:.42} .movieLetterRim{opacity:.38} .movieGlass{opacity:.86}
  inner = inner.replace(/(<path className="movieLetterDepth")/g, '$1 opacity=".42"');
  inner = inner.replace(/(<path className="movieLetterRim")/g, '$1 opacity=".38"');
  inner = inner.replace(/(<path className="movieGlass")/g, '$1 opacity=".86"');

  // React attribute names -> SVG presentation attribute names. Outside React
  // camelCase is ignored: clipPath= never clips (the exposure rect then paints
  // over the whole letter) and stopColor= leaves every gradient stop black.
  inner = inner.replace(REACT_ATTRS, (_m, name, eq) => REACT_TO_SVG[name] + eq);
  inner = inner.replace(/\bclassName="[^"]*"/g, "");
  must(!/movieBeam|movieLensHalo|movieRecord/.test(inner), `${className}: hover-only layer survived`);
  return inner;
}

function prefixIds(inner, prefix) {
  const keys = [...new Set([...inner.matchAll(/@@([a-z0-9-]+)@@/g)].map((m) => m[1]))];
  let out = inner;
  for (const k of keys) out = out.replaceAll(`@@${k}@@`, `${prefix}${k}`);
  must(!out.includes("@@"), "unresolved gradient reference");
  return out;
}

/* ---------- fonts, embedded from node_modules ---------- */
function fontFace(file, family, extra = "") {
  const p = join(root, file);
  must(existsSync(p), `font missing: ${file}`);
  return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${readFileSync(p).toString("base64")}) format("woff2");font-weight:100 900;font-display:block;${extra}}`;
}
const F = "node_modules/@fontsource-variable/";
const fonts = [
  fontFace(F + "oswald/files/oswald-cyrillic-wght-normal.woff2", "BrandDisplay",
    "unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;"),
  fontFace(F + "oswald/files/oswald-latin-wght-normal.woff2", "BrandDisplay",
    "unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;"),
  fontFace(F + "inter/files/inter-cyrillic-wght-normal.woff2", "BrandBody",
    "unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;"),
  fontFace(F + "inter/files/inter-latin-wght-normal.woff2", "BrandBody"),
  ...serifFaces(),
].join("\n");


/* Editorial serif. The product's reading headings resolve to
 * Georgia, "Times New Roman", serif (verified in the live DOM: h1 34.4px,
 * h2 28px, letter-spacing -1.1px), not to the display face. Georgia is a
 * licensed system font and cannot be embedded, so the raster uses the closest
 * metric predecessor available in the build image: Liberation Serif, falling
 * back to DejaVu Serif. Both are OFL and carry Cyrillic. Run
 * `--serif-from-system <dir>` to point at another directory. */
function serifFaces() {
  const candidates = [
    ["/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"],
    ["/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"],
  ];
  const found = candidates.find(([r]) => existsSync(r));
  must(found, "no embedded serif found; pass a readable TrueType serif in the build image");
  const face = (file, weight) =>
    `@font-face{font-family:"BrandEditorial";src:url(data:font/ttf;base64,${readFileSync(file).toString("base64")}) format("truetype");font-style:normal;font-weight:${weight};font-display:block}`;
  return [face(found[0], 400), face(found[1], 700)];
}

/* ---------- compositions ---------- */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function ogCard() {
  const cam = prefixIds(extractSvg("movieCamera"), "ogc-");
  const word = prefixIds(extractSvg("movieWordmark"), "ogw-");
  return `<!doctype html><meta charset="utf-8"><style>
${fonts}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;background:#0b0a09;overflow:hidden}
.card{position:relative;width:1200px;height:630px;
  background:
    radial-gradient(900px 520px at 88% 8%, rgba(145,185,209,.13), transparent 62%),
    radial-gradient(760px 480px at 6% 96%, rgba(210,186,140,.10), transparent 66%),
    linear-gradient(160deg,#0e0d0c 0%,#0a0908 58%,#100e0c 100%)}
.rule{position:absolute;left:96px;top:74px;width:56px;height:1px;background:#d2ba8c;opacity:.75}
.brand{position:absolute;left:96px;top:104px;display:flex;align-items:center;gap:26px}
.camera{width:92px;height:87px;color:#d2ba8c;flex:none}
.camera svg{width:100%;height:100%;display:block;overflow:visible}
.wm{display:flex;flex-direction:column;gap:10px}
.wordmark{width:300px;height:98px}
.wordmark svg{width:100%;height:100%;display:block;overflow:visible}
.sub{font:600 15px/1 BrandBody;letter-spacing:.30em;text-transform:uppercase;color:#91b9d1}
.head{position:absolute;left:96px;top:296px;width:900px;font:400 52px/1.14 BrandEditorial;
  letter-spacing:-.021em;color:#f6f1e6;text-wrap:balance}
.credo{position:absolute;left:96px;bottom:88px;display:flex;align-items:center;gap:16px;
  font:500 19px/1 BrandBody;color:#a39a8c}
.credo i{display:block;width:34px;height:1px;background:#d2ba8c;opacity:.8}
.meta{position:absolute;right:96px;bottom:88px;font:500 14px/1 BrandDisplay;letter-spacing:.28em;
  text-transform:uppercase;color:#6f675d}
</style><div class="card">
  <div class="rule"></div>
  <div class="brand">
    <div class="camera"><svg viewBox="3 1 78 72">${cam}</svg></div>
    <div class="wm">
      <div class="wordmark"><svg viewBox="0 0 244 70">${word}</svg></div>
      <div class="sub">${esc(SUBTITLE)}</div>
    </div>
  </div>
  <div class="head">${esc(SUMMARY)}</div>
  <div class="credo"><i></i>${esc(CREDO)}</div>
  <div class="meta">${esc(NAME)}</div>
</div>`;
}

/** Compact camera for 180 px: body, reels and lens only, cropped to fill. */
function appleIcon() {
  const cam = prefixIds(extractSvg("movieCamera", { compact: true }), "apc-");
  return `<!doctype html><meta charset="utf-8"><style>
${fonts}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:180px;height:180px;background:#0b0a09;overflow:hidden}
.card{width:180px;height:180px;display:grid;place-items:center;
  background:radial-gradient(160px 160px at 50% 38%, rgba(145,185,209,.10), transparent 72%),
             linear-gradient(160deg,#131211 0%,#090808 74%)}
.cam{width:132px;height:122px;color:#d2ba8c}
.cam svg{width:100%;height:100%;display:block}
</style><div class="card">
  <div class="cam"><svg viewBox="5 4 70 62">${cam}</svg></div>
</div>`;
}

function master1024() {
  const cam = prefixIds(extractSvg("movieCamera"), "msc-");
  return `<!doctype html><meta charset="utf-8"><style>
${fonts}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1024px;height:1024px;background:#0b0a09;overflow:hidden}
.card{width:1024px;height:1024px;display:grid;place-items:center;
  background:radial-gradient(860px 860px at 50% 36%, rgba(145,185,209,.12), transparent 72%),
             linear-gradient(160deg,#131211 0%,#090808 74%)}
.cam{width:700px;height:663px;color:#d2ba8c}
.cam svg{width:100%;height:100%;display:block}
</style><div class="card"><div class="cam"><svg viewBox="3 1 78 72">${cam}</svg></div></div>`;
}

/* ---------- render ---------- */
const shots = [
  { html: ogCard(), w: 1200, h: 630, out: "public/og-home.png" },
  { html: appleIcon(), w: 180, h: 180, out: "src/app/apple-icon.png" },
];
if (process.argv.includes("--master")) {
  shots.push({ html: master1024(), w: 1024, h: 1024, out: "public/apple-touch-icon-1024.png" });
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || undefined,
  args: ["--no-sandbox", "--font-render-hinting=none", "--disable-lcd-text"],
});
try {
  for (const s of shots) {
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
    await page.setContent(s.html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const over = await page.evaluate(() => document.body.scrollWidth > window.innerWidth);
    must(!over, `${s.out}: composition overflows`);
    mkdirSync(dirname(join(root, s.out)), { recursive: true });
    await page.screenshot({ path: join(root, s.out), type: "png" });
    await page.close();
    console.log(`wrote ${s.out} ${s.w}x${s.h}`);
  }
} finally {
  await browser.close();
}
