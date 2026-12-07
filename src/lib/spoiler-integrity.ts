import { isSpoilerLevel } from "./spoilers";

/**
 * Validate declared metadata, not query input: silently repairing an authored
 * level can change an editorial boundary. Walk all nested records so optional
 * character/source/visual levels follow the same contract as module levels.
 *
 * This is not a general schema validator: absent fields are the owning schema's
 * responsibility. Undefined optional levels retain their documented fallback.
 */
export function validateDeclaredSpoilerLevels(value: unknown, path = ""): string[] {
  const errors: string[] = [];
  const seen = new WeakSet<object>();
  const keys = new Set(["spoilerLevel", "profileSpoilerLevel", "interpretiveSpoilerLevel"]);

  function visit(candidate: unknown, location: string): void {
    if (!candidate || typeof candidate !== "object" || seen.has(candidate)) return;
    seen.add(candidate);
    for (const [key, child] of Object.entries(candidate)) {
      const childPath = location ? `${location}/${key}` : key;
      if (keys.has(key) && child !== undefined && !isSpoilerLevel(child)) {
        errors.push(`${childPath}: canonical spoiler level is required (NONE, MINOR, MAJOR, ENDING or FULL).`);
      }
      visit(child, childPath);
    }
  }

  visit(value, path);
  return errors;
}
