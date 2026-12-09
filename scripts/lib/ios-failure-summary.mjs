// The iOS audit's fatal line is the only channel an annotation reliably carries:
// summary.json is an artifact, and a restricted reader cannot always fetch it.
// Measured on 48193475661, the whole annotation was `spawnSync xcrun ETIMEDOUT`
// plus a stack whose deepest frame is a shared helper, so it could not say which
// of the four native routes stopped the run, nor whether any attempt had
// produced a file, how large it was or whether it carried a PNG header — all of
// which were already known in-process. Keep the original error text verbatim and
// append bounded, text-free state.
export function screenshotTransportSummary(transport) {
  if (!transport || typeof transport !== "object") return "";
  const route = typeof transport.route === "string" && transport.route ? `; route ${transport.route}` : "";
  const attempts = Array.isArray(transport.perAttempt)
    ? transport.perAttempt
      .filter((entry) => entry && typeof entry === "object")
      .map((entry) => `attempt ${entry.attempt}: ${entry.outcome ?? "unknown"}` +
        `/${entry.commandError ?? "no error"}/${Number.isFinite(entry.bytes) ? entry.bytes : 0}B` +
        `/png=${entry.pngHeader === true}/${Number.isFinite(entry.elapsedMs) ? entry.elapsedMs : 0}ms` +
        // Only when there is something to say: a timeout that fired on time
        // overran nothing, and printing 0 for it would be noise.
        (Number.isFinite(entry.overranAllowanceMs) && entry.overranAllowanceMs > 0
          ? `/overran=${entry.overranAllowanceMs}ms` : ""))
      .join("; ")
    : "";
  const parts = [route.replace(/^; /, ""), attempts].filter(Boolean);
  return parts.length ? ` [screenshot transport: ${parts.join("; ")}]` : "";
}

export function iosFailureLine({ phase, transport, error }) {
  const text = error?.stack ?? error?.message ?? String(error);
  return `iOS Safari Simulator (phase: ${phase || "unknown"})${screenshotTransportSummary(transport)}: ${text}`;
}
