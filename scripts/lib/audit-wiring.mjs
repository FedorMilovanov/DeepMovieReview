/**
 * R52 / D61 — a declared gate that nothing runs is not a gate.
 *
 * `audit:premium` exits 1 on the current build (PE01: the article is over its
 * declared UTF-16 budget) and appears in no workflow, in `npm test`, or in
 * AGENTS.md. The same is true of audits that happen to be green, which is how a
 * red one stays invisible: nothing in the repository's own machinery looks at it.
 *
 * This module answers one question from the repository's own text: which audit
 * entrypoints are reachable from `npm test` or from a workflow `run:` block?
 *
 * Limit, stated on purpose: reachability is textual. A script that spawns another
 * script at runtime is not followed. "Not reachable" therefore means "no declared
 * invocation found", which is exactly the claim the ledger makes.
 */

const AUDIT_ALIAS = /^(audit:|test:a11y$)/;

/** Every `scripts/*.mjs|cjs|py` entrypoint named in a shell command. */
export function nodeEntrypoints(command) {
  if (typeof command !== "string") return [];
  return [...new Set([...command.matchAll(/scripts\/[A-Za-z0-9._/-]+\.(?:mjs|cjs|py)/g)].map((match) => match[0]))];
}

/** Expand `npm run <alias>` references transitively; cycles terminate. */
export function resolveEntrypoints(scripts, alias, seen = new Set()) {
  if (!scripts || typeof scripts[alias] !== "string" || seen.has(alias)) return [];
  seen.add(alias);
  const command = scripts[alias];
  const direct = nodeEntrypoints(command);
  const nested = [...command.matchAll(/npm run ([A-Za-z0-9:_-]+)/g)]
    .flatMap((match) => resolveEntrypoints(scripts, match[1], seen));
  return [...new Set([...direct, ...nested])];
}

/**
 * @param {{scripts: Record<string,string>, workflows: {name: string, text: string}[]}} input
 * @returns {{alias: string, entrypoints: string[], via: string[], wired: boolean}[]}
 */
export function wiringInventory({ scripts, workflows }) {
  if (!scripts || typeof scripts !== "object") throw new TypeError("package.json scripts are required");
  if (!Array.isArray(workflows)) throw new TypeError("The workflow list is required");
  const testReachable = new Set(resolveEntrypoints(scripts, "test"));
  return Object.keys(scripts)
    .filter((alias) => AUDIT_ALIAS.test(alias))
    .sort()
    .map((alias) => {
      const entrypoints = resolveEntrypoints(scripts, alias);
      const via = [];
      if (entrypoints.some((entrypoint) => testReachable.has(entrypoint))) via.push("npm test");
      for (const { name, text } of workflows) {
        // A workflow may name the script path or the alias (`npm run test:a11y`);
        // both are declared invocations and both count.
        const namesAlias = new RegExp(`npm run ${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$|[|&;)])`).test(text);
        if (namesAlias || entrypoints.some((entrypoint) => text.includes(entrypoint))) via.push(name);
      }
      // An alias with no entrypoint at all cannot be claimed as wired.
      return { alias, entrypoints, via, wired: entrypoints.length > 0 && via.length > 0 };
    });
}
