import { SPOILER_LEVELS, SPOILER_LEVEL_NAMES, type SpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

type SpoilerLevelControlProps = {
  pathname: string;
  current: SpoilerLevel;
  ariaLabel?: string;
};

const LABELS: Record<SpoilerLevel, string> = {
  NONE: "Без спойлеров",
  MINOR: "Небольшие",
  MAJOR: "Значительные",
  ENDING: "Финал",
  FULL: "Полный разбор",
};

// A level is a promise about what the next page may reveal, so the link that asks
// for a heavier one says what it costs. The wording comes from SPOILER_LEVEL_NAMES,
// the same map the gate and the article name levels with: PR #179 wrote a second
// copy here ("развязка и финал" where the map says "финал"), which is exactly the
// two-promises defect tests/spoiler-level-names-single-source guards against.
function warningFor(level: SpoilerLevel, current: SpoilerLevel): string | undefined {
  if (level === current || level === "NONE") return undefined;
  const warning = SPOILER_LEVEL_NAMES[level];
  // Measured on the rendered panel: ENDING printed "Финал" and beneath it "финал".
  // A second line that repeats the label tells the reader nothing and costs a line
  // of the control, so it is not printed. Other levels keep it: "Значительные /
  // середина фильма" names the band, the label names the degree.
  if (warning.toLowerCase() === LABELS[level].toLowerCase()) return undefined;
  return warning;
}

// Use ordinary document navigation for a spoiler boundary: the next view is the
// independently projected response, even before hydration or when scripts fail.
export function SpoilerLevelControl({ pathname, current, ariaLabel = "Уровень спойлеров" }: SpoilerLevelControlProps) {
  return (
    <nav className="spoilerControl" aria-label={ariaLabel}>
      <span className="microLabel">Спойлеры</span>
      <div className="spoilerOptions">
        {SPOILER_LEVELS.map((level, index) => (
          <a
            key={level}
            href={withSpoilerQuery(pathname, level)}
            className={level === current ? "spoilerOption spoilerOptionActive" : "spoilerOption"}
            aria-current={level === current ? "true" : undefined}
            title={warningFor(level, current)}
          >
            <span className="spoilerDepth" aria-hidden="true">
              {SPOILER_LEVELS.slice(1).map((mark, markIndex) => <i key={mark} data-filled={markIndex < index}/>)}
            </span>
            <span className="spoilerOptionText">
              <span>{LABELS[level]}</span>
              {warningFor(level, current) ? (
                <span className="spoilerOptionWarning">{warningFor(level, current)}</span>
              ) : null}
            </span>
            <svg className="spoilerSelectedMark" data-selected={level === current} viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg>
          </a>
        ))}
      </div>
    </nav>
  );
}
