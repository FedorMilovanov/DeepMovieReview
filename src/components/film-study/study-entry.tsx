import Link from "next/link";

/**
 * Inline entry from the reading layer into a scene study. It appears next to the
 * paragraph that argues the scene, so the invitation to investigate arrives at
 * the moment the reader is already thinking about it. Server-rendered: the link
 * works without scripting and carries the reader's current spoiler level.
 */
export function StudyEntry({ href, title, standfirst }: { href: string; title: string; standfirst: string }) {
  return (
    <aside className="studyEntry" aria-labelledby="study-entry-title">
      <div className="studyEntryOrb" aria-hidden="true">
        <svg viewBox="0 0 160 160" fill="none">
          <g stroke="currentColor" strokeWidth="1.15">
            <circle cx="62" cy="80" r="40" opacity="0.55" />
            <circle cx="98" cy="80" r="40" />
            <path d="M80 44v72" opacity="0.5" strokeDasharray="3 5" />
            <path d="M62 52a40 40 0 0 1 0 56M98 52a40 40 0 0 0 0 56" opacity="0.7" />
            <circle cx="62" cy="80" r="4" fill="currentColor" stroke="none" />
            <circle cx="98" cy="80" r="4" fill="currentColor" stroke="none" />
          </g>
        </svg>
      </div>
      <div className="studyEntryCopy">
        <p className="studyEyebrow"><span lang="en">SCENE STUDY</span> / Исследование сцены</p>
        <h3 id="study-entry-title">{title}</h3>
        <p>{standfirst}</p>
        <Link className="studyEntryAction" href={href} prefetch={false}>
          Открыть двойную экспозицию
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg>
        </Link>
        <small>≈ 5–8 минут · значительные спойлеры · интерактивное исследование с опорами</small>
      </div>
    </aside>
  );
}
