/**
 * One resolver for "where is the browser?" across the gate toolchain.
 *
 * History left three env names in play, and a run that exported only one of
 * them silently fell back to Playwright's bundled shell (which may not be
 * installed) on the scripts that read a different name:
 *   - CHROME_BIN       — most audit scripts and the CI browser jobs
 *   - CHROMIUM_PATH    — evidence captures (study-evidence, session-evidence)
 *   - DMR_CHROMIUM_BIN — the iOS observer smoke
 *
 * Every launcher now resolves through here. Precedence is fixed and
 * documented: CHROME_BIN > CHROMIUM_PATH > DMR_CHROMIUM_BIN. Exporting any
 * one of them configures all of them; scripts keep working unchanged when
 * none is set (Playwright picks its own managed browser, as in CI).
 *
 * Usage:
 *   import { chromiumExecutable } from "./lib/chromium-exe.mjs";
 *   chromium.launch({ executablePath: chromiumExecutable(), ... });
 *
 * Pass `preferred` to keep a script's historical name first (same effective
 * behaviour for existing setups), and `fallback` for a caller that owns a
 * hard default.
 */
export function chromiumExecutable({ preferred, fallback } = {}) {
  const names = ["CHROME_BIN", "CHROMIUM_PATH", "DMR_CHROMIUM_BIN"];
  const ordered = preferred && names.includes(preferred)
    ? [preferred, ...names.filter((name) => name !== preferred)]
    : names;
  for (const name of ordered) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return fallback;
}
