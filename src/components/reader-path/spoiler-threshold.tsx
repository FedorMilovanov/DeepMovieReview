/**
 * SpoilerThreshold — изолированный прототип «порога спойлеров» внутри статьи.
 *
 * Назначение: показывает нейтральные метки скрытых секций с их уровнями спойлеров,
 * предлагает кнопку «Читать всё, включая финал». Не меняет спойлер-модель —
 * кнопка просто переводит URL на ?spoilers=full, серверная фильтрация остаётся.
 *
 * Не конфликтует с существующим кодом: новый файл, Props-only,
 * не требует изменений в article-view.tsx.
 *
 * Версия: omega-w01 / Reader Path prototype
 */

export interface SpoilerSection {
  id: string;
  levelLabel: string;
  spoilerLevel: "NONE" | "MINOR" | "MAJOR" | "ENDING" | "FULL";
}

export const SPOILER_LABELS: Record<string, string> = {
  NONE: "без спойлеров",
  MINOR: "небольшие спойлеры",
  MAJOR: "значительные спойлеры",
  ENDING: "спойлеры к финалу",
  FULL: "полный разбор",
};

export interface SpoilerThresholdProps {
  hiddenSections: SpoilerSection[];
  nextHiddenLevel: string;
  onRevealAll: () => void;
  currentLevel?: string;
}

export function SpoilerThreshold({
  hiddenSections,
  nextHiddenLevel,
  onRevealAll,
}: SpoilerThresholdProps) {
  const hasHidden = hiddenSections.length > 0;

  if (!hasHidden) {
    return null;
  }

  return (
    <section
      className="spoilerThreshold"
      aria-label="Порог спойлеров"
    >
      <div className="spoilerThreshold__inner">
        <p className="spoilerThreshold__intro">
          Скрыто разделов: <span className="spoilerThreshold__count">
            {hiddenSections.length}
          </span>
        </p>
        <ul className="spoilerThreshold__list">
          {hiddenSections.map((section, index) => (
            <li key={section.id} className="spoilerThreshold__item">
              <span className="spoilerThreshold__heading">
                Раздел {index + 1}
              </span>
              <span className="spoilerThreshold__level">
                {SPOILER_LABELS[section.spoilerLevel] || section.spoilerLevel}
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="spoilerThreshold__button"
          onClick={onRevealAll}
        >
          Читать всё, включая финал
        </button>
        <p className="spoilerThreshold__note">
          Следующий уровень:{nextHiddenLevel ? ` ${nextHiddenLevel}` : " нет"}
        </p>
      </div>
    </section>
  );
}
