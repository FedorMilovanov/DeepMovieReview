/**
 * Serialize JSON for the raw-text body of an HTML script element (JSON-LD).
 * JSON.stringify escapes JSON syntax, not HTML: a string containing </script>
 * otherwise ends the element even with type="application/ld+json". Escape HTML
 * delimiters as JSON Unicode escapes so JSON.parse recovers the original data.
 * This is not an encoder for HTML attributes, inline handlers or arbitrary JS.
 */
export function serializeJsonForHtml(value: unknown): string {
  const json = JSON.stringify(value);
  if (json === undefined) throw new TypeError("Structured data must have a JSON representation.");
  return json.replace(/[<>&\u2028\u2029]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
