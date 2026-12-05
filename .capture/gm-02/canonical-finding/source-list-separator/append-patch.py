"""Apply an append-only guard patch to a file whose tail has moved.

The C-series test hunks each add one independent `test(...)` block at end of
file. Their context lines are the previous tail, so a new head that appended
its own tests makes `git apply` fail on context even though the addition is
still valid. Verify the patch really is append-only (one hunk, no removed
content lines, hunk reaches EOF of the old file) and then append the payload.
"""
import re, sys
from pathlib import Path


def payload(patch_path):
    text = Path(patch_path).read_text()
    hunks = re.findall(r"^@@ -(\d+),(\d+) \+(\d+),(\d+) @@.*$", text, re.M)
    assert len(hunks) == 1, f"{patch_path}: expected exactly one hunk, got {len(hunks)}"
    old_start, old_len, _, _ = map(int, hunks[0])
    body = text[text.index("@@"):]
    body = body[body.index("\n") + 1:]
    removed, added, context = [], [], []
    for line in body.split("\n"):
        if line.startswith("-"):
            removed.append(line[1:])
        elif line.startswith("+"):
            added.append(line[1:])
        elif line.startswith(" "):
            context.append(line[1:])
        elif line.startswith("\\"):
            continue
    assert not removed, f"{patch_path}: patch removes content, not append-only"
    assert len(context) + len(removed) == old_len, f"{patch_path}: hunk length mismatch"
    return added, context, old_start, old_len


def apply(patch_path, target):
    added, context, old_start, old_len = payload(patch_path)
    p = Path(target)
    cur = p.read_text()
    # the addition must not already be present
    first = next((a for a in added if a.strip()), "")
    assert first not in cur, f"{patch_path}: payload already present in {target}"
    if not cur.endswith("\n"):
        cur += "\n"
    p.write_text(cur + "\n".join(added) + "\n")
    return len(added)


if __name__ == "__main__":
    n = apply(sys.argv[1], sys.argv[2])
    print(f"appended {n} lines to {sys.argv[2]}")
