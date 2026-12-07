#!/usr/bin/env python3
"""Read-only exact-tree salvage inventory. Run in the repository root.

No path overlap or patch-id is treated as semantic integration approval.
Prints JSON; does not fetch, check out, modify refs, or read untracked files.
"""
import collections
import json
import subprocess

BASE = "4fc661bfb564318bee37c0df771a5e32c9069dd6"
SOURCE = "577108c2418ad8088df4cb356b8bd130f9d48e6c"
CANDIDATE = "34daf42a174e0e5bccaf9e90be41262a026207b6"
CUTOFF = "20b1cf85e4b8ab2f001e3188d40ec70d007e1e51"


def git(*args):
    return subprocess.check_output(["git", *args])


def tree(ref):
    result = {}
    for record in git("ls-tree", "-rz", "--full-tree", ref).split(b"\0"):
        if not record:
            continue
        meta, path = record.split(b"\t", 1)
        mode, kind, oid = meta.decode().split()
        result[path.decode()] = {"mode": mode, "type": kind, "oid": oid}
    return result


def main():
    base, source, candidate, cutoff = map(tree, [BASE, SOURCE, CANDIDATE, CUTOFF])
    paths = sorted(p for p in base.keys() | source.keys() if base.get(p) != source.get(p))
    records = []
    for path in paths:
        identical = source.get(path) == candidate.get(path)
        records.append({
            "path": path, "base": base.get(path), "source": source.get(path),
            "candidate": candidate.get(path),
            "decision": "already-integrated-exact-tree-entry" if identical else "unresolved-semantic-review",
            "changed_after_cutoff": cutoff.get(path) != source.get(path),
        })
    # Same blob+mode at another path is a *possible* relocation, never a rename verdict.
    candidate_blobs = collections.defaultdict(list)
    for path, entry in candidate.items():
        candidate_blobs[(entry["mode"], entry["oid"])].append(path)
    for row in records:
        if row["source"] is not None and row["source"] != row["candidate"]:
            row["same_entry_elsewhere_in_candidate"] = candidate_blobs.get(
                (row["source"]["mode"], row["source"]["oid"]), [])
    cherry = git("cherry", CANDIDATE, SOURCE).decode().splitlines()
    post = git("log", "--reverse", "--format=%H %s", f"{CUTOFF}..{SOURCE}").decode().splitlines()
    print(json.dumps({
        "schema": 1, "base": BASE, "source": SOURCE, "candidate": CANDIDATE, "cutoff": CUTOFF,
        "merge_base": git("merge-base", SOURCE, CANDIDATE).decode().strip(),
        "exclusive_commits_candidate_source": list(map(int, git("rev-list", "--left-right", "--count", f"{CANDIDATE}...{SOURCE}").split())),
        "patch_id_equivalent_source_commits": [line[2:] for line in cherry if line.startswith("- ")],
        "patch_id_non_equivalent_source_commit_count": sum(line.startswith("+ ") for line in cherry),
        "post_cutoff_commits_not_authorized_by_this_inventory": post,
        "post_cutoff_raw_rename_status": git("diff", "--name-status", "--find-renames", CUTOFF, SOURCE).decode().splitlines(),
        "candidate_source_raw_rename_status": git("diff", "--name-status", "--find-renames", CANDIDATE, SOURCE).decode().splitlines(),
        "counts": dict(collections.Counter(row["decision"] for row in records)),
        "source_changed_entries": records,
        "limits": "Exact tree equality only; unresolved is not rejected, patch-id is not runtime/visual approval. Binary object IDs preserve identity, not provenance or rights. Source deletions are inventoried, not applied."
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
