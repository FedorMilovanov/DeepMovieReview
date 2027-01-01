/** Print the working brief from the same Markdown an editor reads on GitHub.
 * No generated snapshot, install, credentials or network access required. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const charter = "docs/00-PROJECT-CHARTER.md";
export const roadmap = "docs/07-ROADMAP.md";

export function readWork(text) {
  const tasks = [];
  for (const section of text.split(/^## /m).slice(1)) {
    const [heading, ...lines] = section.trim().split(/\r?\n/);
    if (!/^M\d/.test(heading)) continue;
    const match = /^(M\d{2,}) · (Открыто|Принято) · (.+)$/.exec(heading);
    if (!match) throw Error("Проверь заголовок задачи " + heading);
    const [, id, state, title] = match;
    if (tasks.some((t) => t.id === id)) throw Error("Номер задачи повторяется " + id);
    const body = lines.join("\n").trim();
    if (!body.length) throw Error("Пустая задача " + id);
    if (!/^\*\*Приёмка\.\*\*\s+\S/m.test(body)) throw Error("Нужен способ проверки " + id);
    if (state === "Принято" &&
        !/^Подтверждение — (?=.*(?:\b[a-f0-9]{7,40}\b|https:\/\/\S+))(?=.*[а-яё]{3,}).+$/imu.test(body)) {
      throw Error("Нужны ревизия или ссылка и описание результата для " + id);
    }
    tasks.push({ id, state, title, body });
  }
  if (!tasks.length) throw Error("В " + roadmap + " не найдены задачи MOVIE");
  return tasks;
}

export function brief(visionText, workText) {
  const blocks = [...visionText.matchAll(/<!-- movie:vision -->([\s\S]*?)<!-- \/movie:vision -->/g)];
  const vision = blocks[0]?.[1].trim();
  if (!vision || blocks.length !== 1) throw Error("Нужен единый замысел в " + charter);
  const tasks = readWork(workText);
  const next = tasks.find((task) => task.state === "Открыто");
  const queue = tasks.map(({ id, state, title }) => [id, state, title].join(" · ")).join("\n");
  const content = next
    ? "Продолжить с " + next.id + "\n" + next.body
        .replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g, "$1 ($2)")
        .replace(/\[([^\]]+)\]\(([^)]+\.md)\)/g, "$1 (docs/$2)")
    : "Все задачи в этой очереди приняты. Проверь состояние выпуска и актуальное поручение.";
  return [vision, queue, content, "Правила — AGENTS.md · Продолжение — " + roadmap].join("\n\n");
}

function revision() {
  try {
    const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const [branch, ...changes] = git("status", "--short", "--branch").split("\n");
    return branch.slice(3) + " · " + git("rev-parse", "--short=12", "HEAD") +
      (changes.length ? " · есть незакоммиченные изменения" : " · чистое рабочее дерево");
  } catch {
    return "Нет сведений Git. Проверь происхождение этой копии перед изменениями.";
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  process.chdir(resolve(import.meta.dirname, "../.."));
  console.log("MOVIE · " + revision() + "\n");
  console.log(brief(readFileSync(charter, "utf8"), readFileSync(roadmap, "utf8")));
}
