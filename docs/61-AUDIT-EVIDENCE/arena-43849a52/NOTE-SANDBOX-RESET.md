# Sandbox reset — recovery record (2026-12-07)

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Branch
`arena/43849a52-deepmoviereview`.

## What happened

The sandbox reset between turns (documented class: IRIS `INTEGRATION-CANDIDATE.md`
§3.4.1/§3.15 — the same one that struck that line twice). Symptoms at detection:

- local git rewound to `4fc661bf` with the branch content dumped into the
  working tree as 126 modified + 130 untracked paths;
- local branch ref and remote-tracking refs gone (`origin/*` unknown);
- `.audit/` gone (candidate worktree, study-evidence PNGs, the Drive zip
  `study-evidence-9c63e19.zip`), `/tmp` gone (browser, libs, logs), node24 and
  `/home/user/bin` (ffmpeg/ffprobe) gone — system node back to 22.22.3.

## What survived

**Every delivery** — remote HEAD `a804aa9d1ab8a7e95db1fddd416d96653ea1f78d`
was readback-verified after each block push, and `git fetch` restored the full
history and refs from origin.

## Recovery (preserving, no reset/restore/clean/force-push)

1. Inventory: `git rev-parse`, `git status --porcelain`, `git stash list`,
   `git ls-remote origin` — nothing deleted or modified first.
2. `git fetch origin '+refs/heads/*:refs/remotes/origin/*'` — refs restored;
   `origin/arena/43849a52-deepmoviereview` = `a804aa9d`.
3. Content verification before touching anything: all 198 untracked files
   byte-identical to their `a804aa9d` versions (sha256 per file; 0 differ, 0
   extra), and `git diff a804aa9d` showed exactly ONE content delta:
   `.gitignore` +3 lines (my own uncommitted `.audit/` convention line,
   recorded verbatim in this file's commit message and re-applied after).
4. The 198 sha-verified identical duplicates were removed (content lives in
   `a804aa9d`; zero information loss) because `git merge --ff-only` refuses on
   untracked collisions.
5. The 126 tracked-modified files (content == `a804aa9d`, proven by the empty
   diff) blocked both `merge --ff-only` and `checkout` (git refuses dirty
   files even when the dirty content equals the target). Preserved them with
   `git stash push -m "sandbox-reset recovery: tree == a804aa9d content,
   sha-verified 2026-12-07"` — the stash is the lossless archive of the
   snapshot state.
6. `git merge --ff-only a804aa9d` — clean fast-forward; HEAD = `a804aa9d`,
   `git status` empty. `stash@{0}` kept as belt-and-braces evidence (its
   content equals HEAD; safe to drop once the owner confirms).
7. The `.audit/` ignore line re-applied and committed.

## Lost and how to rebuild

| Lost | Rebuild |
|---|---|
| `.audit/candidate/study-evidence/` PNG battery (3 MB) | `node scripts/study-evidence.mjs` against a fresh build; the check results (30/0 ×2) are committed in `study-evidence-manifest.json` |
| `.audit/study-evidence-9c63e19.zip` (sha256 `ac68420c…` in NOTE-DRIVE) | `zip -qr ../study-evidence-9c63e19.zip study-evidence` after re-running the battery |
| `/tmp` logs (b2/b3 battery logs) | re-runnable; summaries committed in BLOCK2/NOTE files |
| node24, browser stack, ffmpeg/ffprobe | environment recipes below + NOTE-DRIVE/§3.15 recipes |

Environment rebuild (registry.npmjs.org is the only needed host):
`npm install --prefix /home/user/node24 node@24` for the engine; browser via
`@sparticuz/chromium` ESM `executablePath()` + `bin/al2023.tar.brotli` libs
under `LD_LIBRARY_PATH`; ffmpeg via `imageio-ffmpeg` (venv) and ffprobe via
`@ffprobe-installer`, symlinked into `/home/user/bin`.

## Сброс №2 (2026-12-07, в течение хода) и восстановление

Симптомы: `/home/user/node24`, `/home/user/bin`, `/tmp/*`, `node_modules`
утеряны; `git` ref'ы отмотаны на `4fc661b` (branch base), доставленный контент
выгружен немодифицированным WIP'ом (256 путей в статусе).

Сверка: все **695/695** файлов `93b6a6d2` байт-идентичны рабочему дереву
(0 расхождений, 0 потерь); единственный новый файл — кандидат
`fingerprint-candidate-1.json.gz` (текущий ход).

Восстановление (протокол №1): удалены 214 sha-verified дубликатов →
`git stash push` (архив WIP = `stash@{0}`) → `git merge --ff-only 93b6a6d2` →
HEAD `93b6a6d2`, дерево чисто. Потери: прежний `stash@{0}` (архив эпохи
`a804aa9d`) утерян сбросом — был избыточен (содержимое == `a804aa9d`,
предку HEAD). Окружение пересобрано повторно: node@24.23.0, `npm ci`
(0 vulnerabilities), Chromium 158.0.8127.0 + al2023-библиотеки.

## Сброс №3 (2026-12-07, начало хода) и восстановление

Тот же профиль: env стёрт, refs отмотаны на `4fc661b`, контент — WIP-дамп.
Сверка: **696/696** файлов `9c53a478` байт-идентичны (0 расхождений, 0 новых).
Протокол №1: удалены дубликаты → `stash push` → `git merge --ff-only 9c53a478`
→ чисто. Окружение пересобрано (node@24.23.0, npm ci 0 vuln, ffmpeg n9.0.2 +
ffprobe N-66595, Chromium 158.0.8127.0). Примечание: восстановление env теперь
обязательная часть каждого хода — `bundle-tools` гейт падает без ffmpeg на PATH
(ENOENT), что легко спутать с дефектом продукта.

## Сбросы №4–№5 (2026-12-07/08, начало хода) и восстановление

Тот же профиль каждый раз: env стёрт, refs отмотаны на `4fc661b`, контент —
WIP-дамп опубликованного HEAD. Сверки: 696/696 `b429ca47` (№4) и 696/696
`c92f48d5` (№5) байт-идентичны, 0 новых/потерянных. Оба раза протокол №1
(удаление sha-verified дубликатов → `stash push` → `git merge --ff-only`)
восстанавливал HEAD без потерь. Env пересобирается каждый ход; стоимость —
около 3 минут, порядок фиксирован: node@24 → npm ci → ffmpeg/ffprobe →
Chromium (sparticuz + al2023). Стэки: `stash@{0}` каждого восстановления —
архив WIP == опубликованному HEAD (избыточен, но безобиден).
