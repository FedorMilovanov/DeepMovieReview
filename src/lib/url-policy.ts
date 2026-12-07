/**
 * Authoring URLs must mean the same thing to our guards and to the browser.
 * WHATWG parsing removes tabs/newlines and treats backslashes as separators;
 * never trim, repair or decode an input before deciding whether it is local.
 * Percent-encoded path data is left encoded (no double decoding).
 */
function hasUnsafeCharacters(value: string): boolean {
  return /[\s\\]/u.test(value) || Array.from(value).some((character) => {
    const code = character.codePointAt(0)!;
    return code < 0x20 || code === 0x7f;
  });
}

const APP_ORIGIN = "https://app.invalid";

export function isAppRootPath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || hasUnsafeCharacters(value)) return false;
  try {
    return new URL(value, APP_ORIGIN).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

export function isAbsoluteHttpUrl(value: string, httpsOnly = false): boolean {
  if (!/^https?:\/\//i.test(value) || hasUnsafeCharacters(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || (!httpsOnly && url.protocol === "http:")) &&
      Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isSafeSourceHref(value: string): boolean {
  return isAppRootPath(value) || isAbsoluteHttpUrl(value);
}
