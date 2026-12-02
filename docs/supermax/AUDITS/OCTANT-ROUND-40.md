# OCTANT — ROUND 40: the first hosted run, and two of its three failures were mine

Date: 2026-12-01. Tree: `827907b` (R39) + this round's fixes.
Run **46760005406** on PR #162, SHA `827907b`, **1h25m33s**, conclusion **failure**.
Evidence: `evidence/round40-*`.

## 1. What passed — and why it matters

`Actual AT (macos-15)`, `Actual AT (windows-2022)`, `Rendered contrast` on
**chromium, firefox and webkit**, `Full CodeQL (python)`, `Full CodeQL (actions)`,
`Swift CodeQL`.

Real screen readers on two operating systems and rendered contrast on all three
engines passed on hosted runners. Locally Firefox and WebKit are
`BLOCKED_WITH_EVIDENCE`, so **this is the first native-engine evidence this tree
has ever had**.

## 2. Failure 1 — `app-shell`, and it was a product defect

Failed step: **Audit all locked dependencies** (`npm audit --audit-level=info`).
Reproduced locally: **minimatch 11.0.3**, pinned by an upstream override from
PR #134, sits inside three new advisories — GHSA-cf2h-pxjq-68xw,
GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75, affected range **7.4.0–11.0.7**.
Dev-only (eslint, typescript-eslint, eslint-plugin-jsx-a11y-x); the production
audit reported **0**.

**Fix:** override `11.0.3` → **11.0.10**, lock regenerated, `npm ci` 313 packages.
`npm audit --audit-level=info` **0**, `--omit=dev` **0**, typecheck **0**,
regression **186/186/0**, lint **0/0**, build **0**.

**Lock hazard handled:** `npm install --package-lock-only` stripped all **8**
`libc` entries from `@oxlint/binding-linux-*`. Restored byte-for-byte in the
original key order and verified equal to the backup.

**Consequence that must not be glossed over:** this step runs **before** the
browser audits, so the three reader-stability gates added in R38 **never ran**.
Their hosted status is still `UNKNOWN`.

## 3. Failure 2 — `Full CodeQL (javascript)`, and it was my own artifacts

**22 findings of `js/insecure-temporary-file`, every one in my committed probes**
(`docs/supermax/AUDITS/evidence/round20..28-probe-*.mjs/.cjs`), which wrote reports
to predictable `/tmp` paths.

**How the evidence was recovered:** raw runner logs live on a host this sandbox
cannot reach. The SARIF was recovered from the project's **own published evidence
check run** — 67 gzip+base64 annotation chunks, reassembled to sha256
`933fa60e…`, **matching the published digest exactly**.

**Fix:** 21 write sites rewritten to a per-run `mkdtempSync` directory, plus one
template-literal site my first regex missed. **22 of 22 closed.** `node --check`
on every probe: 0 syntax failures. `executablePath` and read-source `/tmp` paths
left untouched.

**Deliberately not done:** I did **not** add `paths-ignore` to CodeQL. Excluding
the directory would have been faster, but it blinds a security scanner and lets
future code hide there. The probes were fixed instead.

## 4. Failure 3 — `Native iOS Safari`, and it was not mine

XCUITest failed or timed out, **code 65**, at
`scripts/lib/ios-xctest-gesture.mjs:288`.

**Attribution by measurement, not assumption:** the same job fails at the same
step on an **independent branch** `arena/79915da1` at `b73c8f60` (run
`46759860482`), whose `app-shell` fails at a *different* step. State
`BLOCKED_WITH_EVIDENCE` — not weakened, not skipped, handed to the owner of the
native harness.

## 5. Honest status

Two of the three failures were mine and are fixed locally; the third is shared
and reproduced on another tree. **The three new CI gates have still never executed
on a hosted runner.** Local reproduction is not a hosted run: the next push
re-queues CI, and until that run reaches the browser step, deep-link,
route-stability and reader-handover remain `UNKNOWN` in CI.

## 6. Handover

- **Owner / #146**: the minimatch override is a one-line security bump; the 8
  `libc` entries must survive any future lock regeneration.
- **Native harness owner**: iOS Simulator XCUITest code 65 reproduces across
  branches — infrastructure, not a product regression.
- **Next measurable step**: read the run on the new SHA and confirm the browser
  step is actually reached, then record the three gates' hosted results.

## 7. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`58a5e41`** (`827907b..58a5e41`), 33 файла, +683 / −36 |
| Продукт | `package.json` (override minimatch 11.0.10), `package-lock.json` (8 `libc` сохранены) |
| Артефакты | 22 зонда переведены на приватный временный каталог |
| Комментарий PR #162 | `issuecomment-7330297126` |
| Реестры | DISPOSITION **§14 / D40–D42** + строка блокера iOS, DELEGATION **§19 / A55–A59** |
| Доказательства | `round40-evidence.json`, `round40-codeql-findings.json`, `round40-codeql-annotations.json`, `round40-lock-delta.txt`, `round40-audit-after.json`, `round40-regression.txt` |

Прочитанный прогон: **46760005406** на `827907b`. Новый прогон ставится в очередь на
`58a5e41`; его чтение — следующий измеримый шаг. Дерево чистое.
