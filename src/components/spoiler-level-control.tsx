import { SPOILER_LEVELS, type SpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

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
// for a heavier one says what it costs. `spoilerLevelName` is the same map the gate
// names the level with; a second wording here would be a second promise.
const WARNINGS: Record<SpoilerLevel, string | undefined> = {
  NONE: undefined,
  MINOR: "откроет ранние повороты",
  MAJOR: "откроет середину фильма",
  ENDING: "раскроет финал",
  FULL: "раскроет весь разбор",
};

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
            title={level === current ? undefined : WARNINGS[level]}
          >
            <span className="spoilerDepth" aria-hidden="true">
              {SPOILER_LEVELS.slice(1).map((mark, markIndex) => <i key={mark} data-filled={markIndex < index}/>)}
            </span>
            <span className="spoilerOptionText">
              <span>{LABELS[level]}</span>
              {level !== current && WARNINGS[level] ? (
                <span className="spoilerOptionWarning">{WARNINGS[level]}</span>
              ) : null}
            </span>
            <svg className="spoilerSelectedMark" data-selected={level === current} viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg>
          </a>
        ))}
      </div>
    </nav>
  );
}
