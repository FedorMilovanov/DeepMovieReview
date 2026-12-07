# Drive archive — exact publish blocker (403 quota) reproduced and recorded

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Date 2026-12-07.
Branch `arena/43849a52-deepmoviereview`.

## What was attempted

Delivery of the study-evidence battery (7 captures + `manifest.json`, 3.0 MB,
30/0 checks from the public build of tree `a3778fe6…`, generatedAt
2026-12-07T10:50:06.963Z) to the designated Google Drive archive
`DeepMovieReview — GM-02 archive` (folder id `1DSHtdvcR967NLOP6ckPDdRn0pnVuCk90`,
shared drive `0AL754uQ3lkWPUk9PVA`), alongside the existing
`9c63e19 — MANIFEST.md` (file id `16dg83fa7VfC5Yhi5FIxF_hfiymfSp48K`).

Preparation (local, verified):
- zip `study-evidence-9c63e19.zip`, 3 036 997 bytes,
  sha256 `ac68420cac9454b252d77b7a919ab5c71cadd5b44f3981425a87490018d29a23`;
- per-file sha256 inventory (in the prepared manifest text, see below).

## Exact refusal (verbatim, both calls)

Two write calls — `update_file_content` (fill the 0-byte manifest) and
`upload_file` (upload the zip) — were denied identically:

```
Google Drive API error 403: The user's Drive storage quota has been exceeded.
The account's Drive storage is full. Free up space or increase the quota.
The connected account does not have permission for this.
```

Read-only calls (validate_credential, search_files, list_files, get_file,
read_file_text) all succeed — the credential is valid and the archive folder is
reachable; ONLY writes are blocked. This confirms the earlier 2026-12-05
"403 quota" observation as an ACCOUNT-LEVEL storage-full condition, not a
permissions or tooling problem. The 0-byte `9c63e19 — MANIFEST.md`
(created 2026-12-05T02:24:05Z) is the residue of that earlier failed attempt:
the file entry landed, the content never did.

## Status per the delivery rule

Genuine publish blocker. Patch and evidence preserved; exact refusal reason
reported. NOT retried (a repeat of the same call cannot succeed while the
quota is full).

## Preserved payload and recovery path

- Payload: `.audit/study-evidence-9c63e19.zip` (workspace, untracked;
  sha256 above). Rebuildable at any time:
  `cd .audit/candidate && zip -qr ../study-evidence-9c63e19.zip study-evidence`.
- The checks themselves are reproducible without the screenshots:
  `node scripts/study-evidence.mjs BASE_URL=… REEL_FLAVOR=public` → 30/0;
  `REEL_FLAVOR=preview` → 30/0. Check results live in git
  (`docs/61-AUDIT-EVIDENCE/arena-43849a52/study-evidence-manifest.json`).
- Recovery when the owner frees space or raises the quota:
  1. `upload_file` the zip to folder `1DSHtdvcR967NLOP6ckPDdRn0pnVuCk90` as
     `9c63e19 — study-evidence.zip`;
  2. `update_file_content` on `16dg83fa7VfC5Yhi5FIxF_hfiymfSp48K` with the
     prepared manifest text (inventory + provenance + caveats; it was drafted
     in the connector call of this session and is reproduced in the study
     manifest committed to git).

## Scope note

Nothing was deleted or trashed in the connected Drive to make room — that
would be a destructive change to the owner's storage and is not mine to make.
