import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import { test } from "node:test";
import { brief, charter, readWork, roadmap } from "../scripts/movie/brief.mjs";

const read = (file) => readFileSync(file, "utf8");
const guide = "docs/README.md";
const intent = "scripts/movie/INTENT.md";
const entry = ["README.md", "AGENTS.md", "scripts/movie/README.md",
  "docs/60-AGENT-REVIEW-PROMPT.md", "docs/62-POST-MERGE-AGENT-PROMPT.md"];
const localLinks = (source) =>
  [...source.matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)/g)].map((m) => m[1].split(/[?#]/)[0])
    .filter((link) => link && !/^[a-z]+:/i.test(link));
const links = (file) => localLinks(read(file)).map((path) => posix.join(posix.dirname(file), path));
const catalogue = read(guide).split(/^## Реестр\s*$/m)[1];
const working = catalogue.split(/^### /m)[1];
const history = new Set(localLinks(catalogue.split(/^### История продукта и проверок/m)[1]).map((path) => posix.join("docs", path)));
const active = localLinks(working).map((path) => posix.join("docs", path));

test("the project index distinguishes active guidance from historical reports, exactly once", () => {
  const files = readdirSync("docs", { recursive: true }).map((p) => p.replaceAll("\\", "/"))
    .filter((p) => p.endsWith(".md") && p !== "README.md");
  assert.deepEqual(localLinks(catalogue).sort(), files.sort());
  for (const key of [charter, roadmap, "docs/MOVIE-EDITORIAL.md", "docs/09-AGENT-BUILD-RULES.md",
    "docs/11-HOMEPAGE-ARCHITECTURE.md", ...entry.filter((path) => path.startsWith("docs/"))]) {
    assert(active.includes(key), key + " must remain discoverable as current guidance");
  }
  for (const path of active) assert.doesNotMatch(read(path), /^> \*\*Архив MOVIE/m, path);
});

test("current guidance and its illustrations resolve from their own directories", () => {
  const broken = [];
  for (const file of new Set([guide, intent, ...entry, ...active])) {
    for (const link of links(file)) {
      if (link.startsWith("../") || !existsSync(link)) broken.push(file + " → " + link);
    }
  }
  assert.deepEqual(broken, []);
});

function checkEntry(file, source) {
  assert.match(source, /npm run movie:brief/, file);
  const local = localLinks(source).map((p) => posix.join(posix.dirname(file), p));
  assert(local.includes(roadmap), file + " must point to the working queue");
  for (const path of local.filter((p) => p.startsWith("docs/") && p.endsWith(".md"))) {
    assert(!history.has(path) && !read(path).startsWith("> **Архив MOVIE"),
      file + " sends readers to an obsolete instruction: " + path);
  }
  assert.doesNotMatch(source, /PR\s*(?:#|№)\s*128\b|14-HOMEPAGE-LAUNCH-CUT-V1|Current role allocation|Phase 1 — Film 001/i, file);
}

test("all entry points lead to the same queue, including after a handoff", () => {
  for (const file of entry) checkEntry(file, read(file));
  for (const bad of ["PR #128", "[начни здесь](docs/14-HOMEPAGE-LAUNCH-CUT-V1.md)",
    "[передача](docs/READER-VERTICAL-HANDOFF.md)"]) {
    assert.throws(() => checkEntry("AGENTS.md", read("AGENTS.md") + "\n" + bad));
  }
});

test("the Russian topic map and the original 62 questions keep their shared numbers", () => {
  const original = [...read("docs/06-EXPERIENCE-BLUEPRINT.md").matchAll(/^#### (\d+)\. .+/gm)].map((m) => m[1]);
  const mapped = [...read(intent).matchAll(/^\| (\d+) \| [^|\n]+ \| [^|\n]+ \|/gm)].map((m) => m[1]);
  assert.deepEqual(original.slice(0, 62), Array.from({length: 62}, (_, i) => String(i + 1).padStart(2, "0")));
  assert.deepEqual(mapped, original);
});

test("the brief comes from the live charter and roadmap, without a second copy of the task", () => {
  const source = read(roadmap);
  const vision = read(charter);
  const tasks = readWork(source);
  const summary = brief(vision, source);
  assert.match(summary, /Герои и поступки/);
  assert.match(summary, /Разбор по сценам/);
  for (const id of ["M01", "M02", "M03", "M04"]) assert(tasks.some((task) => task.id === id));
  const next = tasks.find((task) => task.state === "Открыто");
  if (next) assert(summary.includes("Продолжить с " + next.id + "\n"));
  else assert.match(summary, /Все задачи в этой очереди приняты/);
});

test("closing a task advances the brief only with a checkable result", () => {
  const vision = read(charter);
  const task = "## M01 · Открыто · Первый шаг\n\nПроверить кадр.\n\n**Приёмка.** Вернуться к кадру.";
  const next = task.replace("M01", "M02").replace("Первый шаг", "Второй шаг");
  const done = task.replace("Открыто", "Принято");
  const receipt = "\n\nПодтверждение — 1234567 После возврата тот же кадр.";
  assert.throws(() => brief("", task));
  assert.throws(() => readWork(task + "\n" + task));
  assert.throws(() => readWork(task.replace("Открыто", "Готово")));
  assert.throws(() => readWork(task.split("**")[0]));
  for (const bad of [done, done + "\nПодтверждение — готово", done + "\nПодтверждение — 1234567"]) {
    assert.throws(() => readWork(bad));
  }
  assert.match(brief(vision, done + receipt + "\n" + next), /Продолжить с M02/);
  assert.doesNotMatch(brief(vision, done + receipt), /Продолжить с M01/);
});

test("the ending cannot be signed off while the rejected viewer confessions are still in the script", () => {
  // Specific regression witnesses, not a ban on a passage or a general prose checker.
  function checkEnding(state, script) {
    if (state === "Принято") {
      assert.doesNotMatch(script, /Чем заплатил за моё место в зале|ему понадобятся ночлег и работа|Я осуждал зрителей за любопытство/iu);
    }
  }
  assert.throws(() => checkEnding("Принято", "Я осуждал зрителей за любопытство."));
  checkEnding("Принято", "Кто мог спросить у Трумана согласия на съёмку?");
  const task = readWork(read(roadmap)).find((item) => item.id === "M01");
  checkEnding(task.state, read("src/data/movie/score.ts"));
});
