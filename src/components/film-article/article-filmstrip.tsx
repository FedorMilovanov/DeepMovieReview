type FilmstripStillItem = {
  id: string;
  timecode: string;
  title: string;
  stillIndex: number;
};

type ArticleFilmstripProps = {
  items: FilmstripStillItem[];
};

/**
 * Compact contact-sheet filmstrip rendered as a sibling above timeline blocks
 * that carry 3 or more verified film stills (#161 P3).
 *
 * Rendered outside `<ol className="articleTimeline">` so browser scroll
 * anchoring continues to anchor individual timeline items and paragraphs.
 */
export function ArticleFilmstrip({ items }: ArticleFilmstripProps) {
  if (items.length < 3) {
    return null;
  }

  const firstIndex = items[0]?.stillIndex ?? 0;

  return (
    <div
      className="articleFilmstrip"
      role="group"
      aria-label={`Кинолента раздела (${items.length} кадра)`}
    >
      <div className="articleFilmstripHead">
        <span className="articleFilmstripKicker">
          Кинолента · {items.length} кадра
        </span>
        <button
          type="button"
          className="articleFilmstripCount"
          data-still-open={firstIndex}
        >
          Контактный лист ⤢
        </button>
      </div>
      <div className="articleFilmstripRail">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className="articleFilmstripBtn"
            data-still-open={item.stillIndex}
            aria-label={`Открыть кадр ${idx + 1} из ${items.length}: ${item.timecode} — ${item.title}`}
          >
            {item.timecode}
          </button>
        ))}
      </div>
    </div>
  );
}
