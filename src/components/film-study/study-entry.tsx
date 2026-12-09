import Link from "next/link";

/**
 * Inline entry from the reading layer into a scene study. It appears next to the
 * paragraph that argues the scene, so the invitation to investigate arrives at
 * the moment the reader is already thinking about it. Server-rendered: the link
 * works without scripting and carries the reader's own spoiler level — never a
 * higher one, because the study route's gate page is where a raise is asked for.
 *
 * The copy is honest about the price, in both directions. Below the gate it says
 * which level will be asked about and that accepting it is the reader's own
 * choice. At or above the gate it says there is no raise, and names the gate so
 * the sentence is checkable rather than reassuring. A hardcoded "significant
 * spoilers" did neither: it overstated the cost for a reader who had already
 * paid it, and it never warned the reader who had not.
 */
export function StudyEntry({
  href,
  title,
  standfirst,
  requiredLabel,
  gateLabel,
}: {
  href: string;
  title: string;
  standfirst: string;
  /** Set only when opening this study raises the reader's current spoiler level. */
  requiredLabel?: string;
  /**
   * The level the study is gated at, named in the reader's terms.
   *
   * The previous copy printed "значительные спойлеры" unconditionally, and it is
   * wrong wherever the gate is not MAJOR: the one canonical study is gated at
   * MAJOR, so a reader at MAJOR, ENDING or FULL is inside the gate and the entry
   * claimed a cost they had already paid — while a reader at NONE was told the
   * same thing with no mention that the level would rise. Measured on
   * `c54249a`: door falls `rises` at NONE/MINOR and `open` at MAJOR/ENDING/FULL,
   * and the copy said "значительные спойлеры" in all five.
   */
  gateLabel: string;
}) {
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
        <Link className="studyEntryAction" href={href}>
          Открыть двойную экспозицию
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg>
        </Link>
        <small>
          ≈ 5–8 минут ·{" "}
          {requiredLabel
            ? `откроется на уровне «${requiredLabel}» — это ваш выбор`
            : `без подъёма уровня: он у вас уже не ниже «${gateLabel}»`}{" "}
          · интерактивное исследование с опорами
        </small>
      </div>
    </aside>
  );
}
