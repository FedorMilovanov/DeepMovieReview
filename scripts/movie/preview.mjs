// Private review copy only. Do not serve its embedded drafts or spoiler editions.
import { mkdirSync } from "node:fs";
import { readFileSync as file, writeFileSync as write } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { readStylesheet } from "../lib/style-sources.mjs";
const destination = ".audit-build/movie";
mkdirSync(destination, { recursive: true });
const req = createRequire(resolve("package.json")),
  { build } = req("esbuild");
const read = (f) => file(f, "utf8");
const res = await build({
  stdin: {
    contents:
      'export { project, publication } from "./src/data/movie/project";export {projectPeople} from "./src/data/movie/people"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "cjs",
  platform: "node",
  write: false,
});
const ref = { exports: {} };
new Function("module", "require", res.outputFiles[0].text)(ref, req);
const { project, publication, projectPeople } = ref.exports;
const book = { ...publication(), catalog: "#films" };
const data = (mime, path) => "data:" + mime + ";base64," + file(path).toString("base64");
const lookup = {};
const shots = ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"].map((l) => {
  const edition = project(l);
  for (const [k, image] of Object.entries(edition.images)) {
    const src = image.src;
    const mime = src.endsWith(".jpg") ? "image/jpeg" : src.endsWith(".webp") ? "image/webp" : "image/avif";
    lookup[k] ??= data(mime, (src.startsWith("/film-stills/") ? "assets" : "public") + src);
    image.src = k;
  }
  return edition;
});
const coverBundle = await build({
  stdin: {
    contents: 'export { getCoverReel, getDraftCoverReelEntries } from "./src/data/cover-reel";export {getObservatoryArtwork} from "./src/data/observatory-artwork";export {relationshipMasterAsset} from "./src/data/visual-assets"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "cjs",
  platform: "node",
  write: false,
});
const home = { exports: {} };
new Function("module", "require", coverBundle.outputFiles[0].text)(home, req);
const films = home.exports.getCoverReel(),
  drafts = home.exports.getDraftCoverReelEntries();
const booth = {};
for (const name of ["camera", "lamp", "slate", "dial"])
  for (const mode of ["", "-detail"]) {
    const url = "/movie/booth/" + name + mode + ".webp";
    booth[url] = data("image/webp", "public" + url);
  }
function supply(p) {
  const path = p.split("?")[0];
  return data(
    path.endsWith("mp4") ? "video/mp4" : path.endsWith(".jpg") ? "image/jpeg" : "image/webp",
    "public" + path,
  );
}
const opening = home.exports.getObservatoryArtwork();
const workshop = home.exports.relationshipMasterAsset;
const artwork = {
  original: opening.original,
  src: supply(opening.src),
  mobile: opening.mobile && supply(opening.mobile.split(" ")[0]),
  video: opening.video && { ...opening.video, src: supply(opening.video.src) },
};
for (const film of [...films, ...drafts]) {
  film.poster = supply(film.poster);
  film.video = supply(film.video);
  if (film.parallel) {
    film.parallel.illustration = supply(film.parallel.illustration);
    film.parallel.loyaltyArt = film.parallel.loyaltyArt.map(supply);
  }
}
// Keep binary payloads out of the UTF-16 editorial JSON. Decode by asset
// and reuse each blob URL across the picker, cover reel and comparison.
const blocks = [];
const emit = (_, value) => {
  if (typeof value !== "string" || !value.startsWith("data:")) return value;
  const id = "media-" + blocks.length;
  const comma = value.indexOf(",");
  blocks.push(
    '<script type="application/octet-stream" id="' +
      id +
      '" data-mime="' +
      value.slice(5, value.indexOf(";")) +
      '">' +
      value.slice(comma + 1) +
      "</script>",
  );
  return "@" + id;
};
const cast = [...films, ...drafts]
  .flatMap((f) =>
    ["NONE", "MINOR", "MAJOR", "ENDING", "FULL"].map((level) => projectPeople(f.slug, level, true)),
  )
  .filter(Boolean);
for (const study of cast) {
  function bind(still, id) {
    if (!still) return;
    if (!lookup[id]) throw Error("Missing frame for " + id);
    still.src = id;
  }
  for (const meeting of study.encounters)
    for (const trace of [...(meeting.traces ?? []), ...(meeting.pair ?? [])]) bind(trace.still, trace.id);
  for (const { lens } of study.moments ?? []) bind(lens?.still, lens?.source);
}
const reverseShots = Object.fromEntries(["monitor", "radio"].map(prop => [
  prop, [0, 1, 2].map(i => data("image/webp", "public/movie/objects/" + prop + "-" + i + ".webp")),
]));
const countershots = ["", "1", "2"].map((n) =>
  data("image/webp", "public/movie/objects/countershot" + n + ".webp"),
);
const decisions = Object.fromEntries([...new Set([
  ...cast.flatMap(c => c.secondLook?.details.map(d => d.image) ?? []),
  ...[...films, ...drafts].flatMap(f => f.parallel ? [f.parallel.care.image, f.parallel.sympathy.image] : []),
])].map((name) => [name, supply("/movie/decisions/" + name + ".webp")]));
const archive = JSON.stringify(
  { book, shots, lookup, drafts, films, workshop: {src: supply(workshop.variants[0].src), alt: workshop.alt}, artwork, booth, cast, countershots, reverseShots, decisions },
  emit,
).replaceAll("<", "\\u003c");
const loader = `
const root=document.querySelector("#archive");
const storage=JSON.parse(root.textContent, (_, value) => {
  if (typeof value !== "string" || !value.startsWith("@media-")) return value;
  const el=document.getElementById(value.slice(1));
  const bytes=Uint8Array.fromBase64 ? Uint8Array.fromBase64(el.textContent) : decode(el.textContent);
  const url=URL.createObjectURL(new Blob([bytes],{type:el.dataset.mime}));
  el.remove();
  return url;
});
root.remove();
function decode(text){
 const bin=atob(text);
 const buffer=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)buffer[i]=bin.charCodeAt(i);
 return buffer;
}
export const archive=storage;
export async function loadEdition(_,n){
 const ed=storage.shots[n];
 for(const [k,item] of Object.entries(ed.images)) item.src=storage.lookup[k];
 return ed;
}
export const book=storage.book;
`;
const main = read("scripts/movie/preview.jsx");
const buildResult = await build({
  jsx: "automatic",
  stdin: { contents: main, loader: "tsx", resolveDir: process.cwd() },
  bundle: true,
  format: "iife",
  platform: "browser",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  legalComments: "inline",
  plugins: [
    {
      name: "offline",
      setup(b) {
        b.onResolve({ filter: /^next\/(link|image|navigation)$/ }, (args) => ({
          path: args.path,
          namespace: "offline-ui",
        }));
        b.onLoad({ filter: /.*/, namespace: "offline-ui" }, (args) => ({
          loader: "tsx",
          resolveDir: process.cwd(),
          contents:
            args.path === "next/navigation"
              ? 'export const usePathname=()=>"/"'
              : args.path === "next/image"
                ? 'export default function Pic({fill,priority,sizes,unoptimized,placeholder,style,...rest}){return <img style={fill?{position:"absolute",inset:"0",width:"100%",height:"100%",...style}:style} {...rest}/>;}'
                : 'import {book} from "@/components/movie/load-edition"; export default function LocalLink({prefetch,href,...rest}){const target=href==="/"? "#home":href==="/#films"?"#films":href==="/methodology"?"#method":href.includes("/watch")?(href.includes("#")?"#"+href.split("#")[1]:"#scene-1-1"):href==="/films/"+book.slug?"#read":href;return <a href={target} {...rest}>{href==="/methodology" && rest.className==="methodChainLink" ? "Как мы смотрим кино ↑" : rest.children}</a>;}',
        }));
        b.onLoad({ filter: /load-edition\.ts$/ }, () => ({ contents: loader }));
        b.onLoad({ filter: /load-people\.ts$/ }, () => ({
          contents:
            'import {archive} from "@/components/movie/load-edition"; export const decisionArt=name=>archive.decisions[name]; export const reversePrint=(prop,i)=>archive.reverseShots[prop][i]; export const countershotPrint=i=>archive.countershots[i]; export async function loadPeople(slug,level){const study=archive.cast.find(c=>c.slug===slug&&c.level===level);if(!study)throw Error("Unavailable film");for(const m of study.encounters)for(const trace of [...(m.traces??[]),...(m.pair??[])])if(trace.still)trace.still.src=archive.lookup[trace.id];for(const {lens} of study.moments??[])if(lens?.still)lens.still.src=archive.lookup[lens.source];return study;}',
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
let css = "@layer theme,base,components,utilities;";
for (const [family, slug] of [
  ["Inter", "inter"],
  ["JetBrains Mono", "jetbrains-mono"],
  ["Oswald", "oswald"],
]) {
  for (const set of ["latin", "cyrillic"]) {
    css +=
      '@font-face{font-family:"' +
      family +
      ' Variable";font-style:normal;font-weight:100 900;font-display:swap;src:url(' +
      data(
        "font/woff2",
        "node_modules/@fontsource-variable/" + slug + "/files/" + slug + "-" + set + "-wght-normal.woff2",
      ) +
      ') format("woff2");unicode-range:' +
      (set === "latin" ? "U+0000-00FF,U+2000-206F" : "U+0400-052F,U+2116") +
      "}";
  }
}
for (const name of [
  "tokens",
  "shell/base",
  "shell/header",
  "shell/shared",
  "shell/footer",
  "shell/catalog",
  "shell/responsive",
  "primitives",
  "homepage",
  "homepage-optics",
  "tilt",
  "movie/conversation",
  "movie",
])
  css += readStylesheet("src/styles/" + name + ".css");
css = css.replace(
  /url\("(\/movie\/fonts\/[^"]+)"\)/g,
  (_, p) => "url(" + data("font/woff2", "public" + p) + ")",
);
const note = [
  "public/movie/fonts/OFL.txt",
  "node_modules/@fontsource-variable/inter/LICENSE",
  "node_modules/@fontsource-variable/oswald/LICENSE",
  "node_modules/@fontsource-variable/jetbrains-mono/LICENSE",
  "node_modules/three/LICENSE",
  "node_modules/react/LICENSE",
  "node_modules/react-dom/LICENSE",
]
  .map(read)
  .join("\n");
const intro = shots[0].stops[0],
  safe = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const backup =
  '<article class="plain"><p>MOVIE　 /　 ' +
  safe(book.title) +
  "</p><h1>" +
  safe(intro.title.join(" ")) +
  "</h1><p>" +
  safe(intro.cues[0].words) +
  "</p><p>Для смены ракурсов откройте файл в браузере с JavaScript.</p>" +
  intro.manuscript.map((b) => "<p>" + safe(b.text) + "</p>").join("") +
  "</article>";
const html =
  '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#080e11"><title>MOVIE · За пределами кадра</title><style>' +
  css +
  '</style></head><body><div id="movie">' +
  backup +
  "</div>" +
  blocks.join("") +
  '<script type="application/json" id="archive">' +
  archive +
  "</script><script>" +
  buildResult.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
  "</script><!-- Suva location rounded from GeoNames 2198148 (CC BY 4.0), https://www.geonames.org/2198148/suva.html. Shoreline data credits in bundle. --><template>" +
  safe(note) +
  "</template></body></html>";
write(destination + "/MOVIE-Parallel.html", html);
console.log(Object.keys(lookup).length, Buffer.byteLength(html));
