// LUMEN e47e0341 — word counts in the served HTML of one build: the body without <script>, and the RSC payload
// inside <script>. Stems are counted case-insensitively (a naive lower-case grep misses a capitalised name);
// bytes are the length of the response body, characters are JavaScript string length (Cyrillic is two bytes each).
//
//   BASE=http://127.0.0.1:3219 LABEL=unpatched node lumen-served-words.mjs
// ROUTES overrides the list (comma-separated, no spaces).
// Read-only: fetches pages.
const BASE = process.env.BASE ?? "http://127.0.0.1:3219";
const LABEL = process.env.LABEL ?? "";
const ROUTES = (process.env.ROUTES ?? "/films/the-truman-show,/films/the-truman-show?spoilers=minor,/films/the-truman-show/dive,/films/the-truman-show/making,/films/the-truman-show/session").split(",");
const STEMS = ["дожд", "марлон", "шторм", "лодк", "харбор", "паром", "пиво", "фиджи", "отц"];
const NAMES = ["Водобоязнь", "Chef's Pal", "Chef’s Pal", "Мечта о Фиджи", "Память об отце"];
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

for (const route of ROUTES) {
  const res = await fetch(BASE + route, { headers: { "accept-encoding": "identity" }, redirect: "follow" });
  const buf = Buffer.from(await res.arrayBuffer());
  const html = buf.toString("utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n");
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const count = (s, re) => (s.match(re) ?? []).length;
  const both = re => `${count(body, re)}/${count(scripts, re)}`;
  console.log(`\n[${LABEL}] ${route} → ${res.status} ${res.url.replace(BASE, "")}; ${buf.length} bytes, ${html.length} characters`);
  console.log(`  stems, case-insensitive, body/RSC: ${STEMS.map(w => `${w} ${both(new RegExp(w, "gi"))}`).join("; ")}`);
  console.log(`  scene names, body/RSC: ${NAMES.map(w => `«${w}» ${both(new RegExp(escapeRe(w), "g"))}`).join("; ")}`);
  console.log(`  «Сцена NN» body/RSC: ${both(/Сцена \d\d/g)}; «Название откроется» ${both(/Название откроется/g)}; «откроется позже» ${both(/откроется позже/g)}`);
}
