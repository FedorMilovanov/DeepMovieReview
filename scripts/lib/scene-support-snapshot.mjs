// Read-only failure context, never an accessibility acceptance substitute.
// Self-contained so Safari's closed probe can serialize the function safely.
export function sceneSupportSnapshot(document) {
  const details = document.querySelector('#scene-truman-sc-day-10909 .filmSceneSupports');
  if (!details) return { present: false };
  const rect = element => {
    const box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  };
  const links = Array.from(details.querySelectorAll('a'));
  return {
    present: true, open: details.open, rect: rect(details),
    summary: (details.querySelector('summary')?.textContent ?? '').trim().slice(0, 160),
    linkCount: links.length,
    links: links.slice(0, 12).map(link => ({
      href: link.getAttribute('href')?.slice(0, 240) ?? null,
      name: (link.getAttribute('aria-label') ?? link.textContent ?? '').trim().slice(0, 240),
      rect: rect(link), clientRects: link.getClientRects().length,
    })),
  };
}
