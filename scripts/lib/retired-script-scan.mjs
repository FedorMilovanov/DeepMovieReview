/**
 * R68 / W28. The R63 reference scanner, reproduced without a tag-filter regex.
 *
 * R63 replaced a regular expression with the string walker in `html-scan.mjs`
 * and kept the old expression alive inside a test and a probe so the two
 * intentional divergences stayed pinned. Full CodeQL then failed on exactly
 * those two copies: `js/bad-tag-filter`, "This regular expression does not match
 * script end tags like </script\t\n bar>" (CI run 47011653915 at 5ddfbe2).
 *
 * The finding is correct about the expression — that is the very defect R63
 * measured — so the answer is not to suppress it. This module reproduces the
 * retired expression's behaviour character for character while containing no
 * tag-filter pattern at all. `retired-regex-differential.txt` in
 * docs/supermax/AUDITS/evidence/round68 holds the harness that compared this
 * walker against the real expression; the harness is archived as text so the
 * retired expression does not re-enter the scanned source set.
 *
 * Reference expression, for the record only:
 *   /<script\b[^>]*>([\s\S]*?)<\/script\s *>/gi   (written without the space)
 *
 * Case folding is ASCII-only on purpose. Without the `u` flag the expression's
 * Canonicalize never maps a non-ASCII character onto an ASCII one, so `ſ` and
 * the Kelvin sign must NOT match `s`/`k`. A whole-string toLowerCase would break
 * that and would also shift indices for characters whose lowercase is longer.
 */

const OPEN = "<script";
const CLOSE = "</script";
const WORD = /\w/;
const SPACE = /\s/;

/** ASCII-only case fold, matching a non-unicode case-insensitive expression. */
function fold(code) {
  return code >= 65 && code <= 90 ? code + 32 : code;
}

/** Index of `token` at or after `from`, folded the way the /i flag folds. */
function findToken(html, token, from) {
  const codes = Array.from(token, ch => ch.charCodeAt(0));
  outer: for (let i = from; i <= html.length - codes.length; i++) {
    for (let j = 0; j < codes.length; j++) {
      if (fold(html.charCodeAt(i + j)) !== codes[j]) continue outer;
    }
    return i;
  }
  return -1;
}

/**
 * Exactly what the retired expression returned: every whole `<script …>…</script>`
 * match, in order, including the two behaviours the walker in html-scan.mjs
 * deliberately changed (an unterminated tail is dropped; `</script foo>` is not
 * accepted as a closing tag).
 */
export function retiredScriptScan(html) {
  const out = [];
  let from = 0;
  while (from <= html.length - OPEN.length) {
    const start = findToken(html, OPEN, from);
    if (start < 0) break;
    const afterWord = start + OPEN.length;
    // \b after a word character: the next character must be a non-word one.
    const next = html[afterWord];
    if (next !== undefined && WORD.test(next)) { from = start + 1; continue; }
    // [^>]*> stops at the first '>' — it cannot contain one.
    const openEnd = html.indexOf(">", afterWord);
    if (openEnd < 0) break;
    // [\s\S]*? is lazy: take the first closing token that \s*> can complete.
    let cursor = openEnd + 1;
    let closeEnd = -1;
    for (;;) {
      const close = findToken(html, CLOSE, cursor);
      if (close < 0) break;
      let k = close + CLOSE.length;
      while (k < html.length && SPACE.test(html[k])) k++;
      if (html[k] === ">") { closeEnd = k + 1; break; }
      cursor = close + 1;
    }
    if (closeEnd < 0) { from = start + 1; continue; }
    out.push(html.slice(start, closeEnd));
    from = closeEnd;
  }
  return out;
}
