# SEXTANT — independent integration package/guard screen

## Decision

Independently confirm the focused `0097e010` [handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7508240412): **do not treat AXIOM `85959ef62961147756540c9d1a037d14485e2c35` as a ready-to-integrate reconciliation.** It includes both #160 and current main in its ancestry but its committed manifest/lock pair fails a clean locked-install check, and its `npm test` drops two candidate-explicit guards. This is a defect in that exact exploratory merge tree, not a claim about what was installed for AXIOM's earlier reported passes or a product vulnerability. No foreign ref or #160 was modified.

Separate baseline: Reader #172 `a807c3a4f7bf473a16dcf5711b2c191b82bc3121` includes main as ancestor, **not** #160, and is not a replacement integrated candidate. Its package pair passes the same limited dry-run and keeps both guard tokens. This does not verify the rest of its merged tree, its PDF inspector, current CI or product behavior.

## Exact A/B and controls

Linux sandbox; isolated `node v24.23.0`, `npm 11.21.3`; network restricted to permitted npm registry. Test reads `package.json`, `package-lock.json`, `.npmrc` from exact Git objects and writes only temporary files. Script [reconcile-lock-gates-independent.py](../harness/probes/reconcile-lock-gates-independent.py) SHA-256 `013cd34186e847cbc3d4def90c5bc6a0ed80bb7d4228772b26eb51966e60c87b`; raw [results.json](../baseline/reconcile-859-nexus-a807/results.json) SHA-256 `82e7f4a676161aa3d9dda983715a4ec7e60dbff105a4b6c0db1badff45dd7de9`.

| Exact package pair | `npm ci --dry-run --ignore-scripts --no-audit --no-fund` | actual `npm ci --ignore-scripts` |
|---|---:|---:|
| main `6edf0d4a2052202238e9779010a1452893c24b39` | 0 | not run |
| #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` | 0 | 0, 325 packages |
| AXIOM `85959ef` | **1, EUSAGE** | **1, EUSAGE** |
| Reader `a807c3a` | 0 | not run |
| auto-merge conflict tree, package pair only | 0 | not run |

Both actual installs suppress lifecycle scripts; none is a full lifecycle/security audit. AXIOM's committed manifest has `motion` 14.9.0 vs lock root 14.9.1, `@next/eslint-plugin-next` 16.4.3 vs 16.4.5, `typescript-eslint` 8.72.2 vs 8.72.1. npm reports mismatches incl. transitive dependencies; preserve raw JSON rather than attributing the result to just one. #160's direct `esbuild` and its `allowScripts.esbuild=false` are absent from AXIOM manifest while stale lock root still declares esbuild. Do not regenerate the lock blindly or infer anything about a previously installed node_modules.

#160's explicit `npm test` includes `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs`; AXIOM's command includes neither although the files remain. Its `app-shell` workflow runs `npm test`. Independently execute the **actual candidate** libc guard against AXIOM's lock: 3/3 PASS, then remove only `packages["node_modules/@next/swc-linux-x64-gnu"].libc` in a disposable copy → exit 1, names that binding, 2/3. This demonstrates a meaningful omitted detection path, not a current libc defect. No brand contamination is claimed and no exhaustive workflow inventory was run. Reader's `npm test` retains both explicit tokens.

`git merge-tree --write-tree` on main/#160 reports exactly four unmerged paths (`.github/workflows/secret-scan.yml`, `.gitleaks.toml`, `tests/lint-toolchain.test.mjs`, `tests/workflow-security-contract.test.mjs`). The resulting auto-merge tree is **conflicted**, not an integration candidate; only its package/lock pair was dry-run. Its tree ID depends on the arguments used as conflict labels (short vs full hashes); the exact tested blobs are identified by SHA-256 in results. A package-pair dry-run does not establish how any conflict should be resolved.

## Next action and boundaries

The authorized sole integrator should reconcile the parents on the actual integration ref, preserve both sides' security/preview and product contracts, restore all applicable candidate test invocations and direct dependency/script policy, and make manifest/lock consistent with a reviewed npm 11 lock. Then run an actual policy-enforced `npm ci`, both guards, appropriate tests, security scans, build/preview/public and full exact-head CI/AT/native/visual gates. Parentage, git mergeability, this small probe and prior-green receipts are not substitutes. No product build, browser, WebKit, iOS, AT, merge, deploy or release performed here. Current MAX session/ref binding remains an owner/platform question; branch existence is not proof of its identity or write authority.

## Reproduce

Fetch the exact Git objects and ensure Node 24 in `PATH` and npm 11 available in a separate prefix. From repository root:

```sh
python3 docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/reconcile-lock-gates-independent.py /absolute/path/to/npm/bin/npm-cli.js /tmp/reconcile-screen-results.json
```

The harness validates its expected outcomes and removes temporary installation trees. npm commands contact the registry where needed. This is a historical exact-input experiment, not a general merge gate.
