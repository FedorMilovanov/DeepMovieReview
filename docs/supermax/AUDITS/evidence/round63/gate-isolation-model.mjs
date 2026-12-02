/**
 * R63 / W21 — модель последовательности шагов, НЕ прогон CI.
 *
 * Вопрос: приводит ли провал одного гейта к тому, что остальные не получают
 * результата? Прежняя структура держала все гейты в одном шаге с `set -e`, поэтому
 * первый провал обрывал остальные. Новая структура даёт каждому гейту свой шаг с
 * `if: always() && steps.browser_server.outcome == 'success'`.
 *
 * Здесь тела гейтов заменены заглушками (настоящие аудиты требуют сервера и минут),
 * а планировщик шагов воспроизведён по условиям из самого ci.yml. Проверяется
 * именно порядок и видимость результатов, а не содержание аудитов. Настоящий
 * прогон CI не выполнялся: повторный dispatch запрещён, пока CI в очереди.
 */
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const out = process.env.DMR_PROBE_DIR ?? mkdtempSync(join(tmpdir(), "dmr-r63-gates-"));
const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const lines = workflow.split("\n");

/** Steps of the gate block, with their id and condition, read from the file. */
function gateSteps() {
  const start = lines.findIndex((l) => /^      - name: Start .*production server/i.test(l));
  const stop = lines.findIndex((l) => /^      - name: Stop .*production server/i.test(l));
  const steps = [];
  for (let i = start; i <= stop + 10 && i < lines.length; i += 1) {
    if (!/^      - name: /.test(lines[i])) continue;
    const name = lines[i].replace("      - name: ", "");
    const window = lines.slice(i, i + 5).join("\n");
    const id = /id: (\S+)/.exec(window)?.[1] ?? null;
    const condition = /if: (.+)/.exec(window)?.[1] ?? "success()";
    steps.push({ name, id: id ?? name, condition, hasId: !!id });
  }
  return steps;
}

/** The scheduler's rule for the two condition forms this workflow uses. */
function runs(condition, outcomes, jobFailed) {
  const always = condition.includes("always()");
  if (!always && jobFailed) return false;
  const guard = /steps\.(\w+)\.outcome == 'success'/.exec(condition);
  if (guard) return outcomes[guard[1]] === "success";
  const notSkipped = /steps\.(\w+)\.outcome != 'skipped'/.exec(condition);
  if (notSkipped) return outcomes[notSkipped[1]] !== "skipped";
  return true;
}

/** Run the sequence with one gate forced to fail; bodies are stubs. */
function model(steps, failingId) {
  const outcomes = {};
  const executed = [];
  let jobFailed = false;
  for (const step of steps) {
    if (!runs(step.condition, outcomes, jobFailed)) { outcomes[step.id ?? step.name] = "skipped"; continue; }
    const body = step.id === failingId ? "exit 1" : "exit 0";
    let status = 0;
    try { execFileSync("bash", ["-c", `set -euo pipefail\n${body}`], { stdio: "ignore" }); }
    catch (error) { status = error.status ?? 1; }
    outcomes[step.id] = status === 0 ? "success" : "failure";
    executed.push(step.id);
    if (status !== 0) jobFailed = true;
  }
  return { failingId, executed, outcomes, jobFailed };
}

/** The retired structure: one step, set -e, gates in sequence. */
function retiredModel(gateIds, failingId) {
  const script = ["set -euo pipefail", ...gateIds.map((id) => (id === failingId ? "exit 1" : `echo ${id}`))].join("\n");
  let output = "";
  let status = 0;
  try { output = execFileSync("bash", ["-c", script], { encoding: "utf8" }); }
  catch (error) { status = error.status ?? 1; output = error.stdout ?? ""; }
  return { executed: output.split("\n").filter(Boolean), exit: status };
}

const steps = gateSteps();
const gateIds = steps.filter((s) => !/browser_server|production server/i.test(s.id)).map((s) => s.id);
const report = { note: "модель последовательности шагов по условиям из ci.yml; тела гейтов — заглушки; настоящий CI не запускался", gateCount: gateIds.length, scenarios: [] };

const failingIds = ["browser_audit", "Deep-link landing audit", "Route stability audit"];
for (const failingId of failingIds.filter((id) => gateIds.includes(id))) {
  const split = model(steps, failingId);
  const retired = retiredModel(gateIds, failingId);
  const reportedAfterFailure = split.executed.filter((id) => id !== failingId && gateIds.indexOf(id) > gateIds.indexOf(failingId));
  const retiredAfterFailure = retired.executed.filter((id) => gateIds.indexOf(id) > gateIds.indexOf(failingId));
  const row = {
    failingId,
    splitStepsExecuted: split.executed.length,
    splitJobFailed: split.jobFailed,
    splitGatesReportedAfterFailure: reportedAfterFailure.length,
    retiredGatesReportedAfterFailure: retiredAfterFailure.length,
    retiredExit: retired.exit,
    splitStillFailsTheJob: split.jobFailed === true,
  };
  report.scenarios.push(row);
  console.log(`fail ${failingId}: split executed ${row.splitStepsExecuted}/${steps.length}, gates after failure ${row.splitGatesReportedAfterFailure}, job failed=${row.splitJobFailed} | retired gates after failure ${row.retiredGatesReportedAfterFailure}`);
}
report.verdict = report.scenarios.every((s) => s.splitGatesReportedAfterFailure > 0 && s.retiredGatesReportedAfterFailure === 0 && s.splitStillFailsTheJob)
  ? "изоляция подтверждена: после провала гейта остальные отрабатывают, задание всё равно падает"
  : "изоляция НЕ подтверждена";
console.log(report.verdict);
writeFileSync(join(out, "gate-isolation-model.json"), JSON.stringify(report, null, 2) + "\n");
