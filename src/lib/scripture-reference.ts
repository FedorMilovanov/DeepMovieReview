/**
 * Recognized Russian book names/abbreviations for the article's lexical clock
 * exception. This is NOT a verse-existence, translation or interpretation check.
 * New languages/aliases must be added explicitly, never inferred from prose.
 */
const BOOK_ALIASES = [
  "Бытие|Быт.", "Исход|Исх.", "Левит|Лев.", "Числа|Чис.", "Второзаконие|Втор.",
  "Иисус Навин|Иисуса Навина|Нав.", "Судьи|Суд.", "Руфь|Руф.",
  "1 Царств|1 Цар.", "2 Царств|2 Цар.", "3 Царств|3 Цар.", "4 Царств|4 Цар.",
  "1 Паралипоменон|1 Пар.", "2 Паралипоменон|2 Пар.", "Ездра|Езд.", "Неемия|Неем.", "Есфирь|Есф.",
  "Иов", "Псалом|Псалмы|Псалтирь|Пс.", "Притчи|Притч.", "Екклесиаст|Еккл.", "Песнь песней|Песн.",
  "Исаия|Ис.", "Иеремия|Иер.", "Плач Иеремии|Плач.", "Иезекииль|Иез.", "Даниил|Дан.",
  "Осия|Ос.", "Иоиль|Иоил.", "Амос|Ам.", "Авдий|Авд.", "Иона|Ион.", "Михей|Мих.",
  "Наум|Наум.", "Аввакум|Авв.", "Софония|Соф.", "Аггей|Агг.", "Захария|Зах.", "Малахия|Мал.",
  "Матфей|Матфея|Мф.", "Марк|Марка|Мк.", "Лука|Луки|Лк.", "Иоанн|Иоанна|Ин.", "Деяния|Деян.",
  "Иаков|Иакова|Иак.", "1 Петра|1 Пет.", "2 Петра|2 Пет.",
  "1 Иоанна|1 Ин.", "2 Иоанна|2 Ин.", "3 Иоанна|3 Ин.", "Иуда|Иуды|Иуд.",
  "Римлянам|Рим.", "1 Коринфянам|1 Кор.", "2 Коринфянам|2 Кор.", "Галатам|Гал.", "Ефесянам|Еф.",
  "Филиппийцам|Флп.", "Колоссянам|Кол.", "1 Фессалоникийцам|1 Фес.", "2 Фессалоникийцам|2 Фес.",
  "1 Тимофею|1 Тим.", "2 Тимофею|2 Тим.", "Титу|Тит.", "Филимону|Флм.", "Евреям|Евр.",
  "Откровение|Откр.",
].flatMap((group) => group.split("|"));
const normalizeBook = (book: string) => book.toLowerCase().replace(/ё/g, "е").replace(/ +/g, " ");
const BOOKS = new Set(BOOK_ALIASES.map(normalizeBook));

export function isScriptureReference(value: unknown): value is string {
  if (typeof value !== "string" || value !== value.trim()) return false;
  const match = /^([\p{L}\d. ]+?) ([1-9]\d{0,2}):([1-9]\d{0,2})(?:[–—-]([1-9]\d{0,2}))?$/u.exec(value);
  return Boolean(match && BOOKS.has(normalizeBook(match[1]!)) &&
    (match[4] === undefined || Number(match[4]) >= Number(match[3])));
}

/** Remove only complete declared locators, never arbitrary text or clock prefixes. */
export function maskDeclaredScriptureReferences(text: string, refs: readonly string[]): { text: string; errors: string[] } {
  let masked = text;
  const errors: string[] = [];
  for (const ref of refs) {
    if (!isScriptureReference(ref)) {
      errors.push(`declared Scripture reference "${String(ref)}" must be a supported book-and-verse locator.`);
      continue;
    }
    if (!text.includes(ref)) {
      errors.push(`declared Scripture reference "${ref}" does not appear in the text.`);
      continue;
    }
    const escaped = ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // A following colon, fraction or range is part of a longer locator. Do not
    // let a valid-looking prefix hide it; leave it for the clock detector.
    const occurrence = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}:]|[.,]\\d|[–—-]\\d)`, "gu");
    if (!occurrence.test(text)) {
      errors.push(`declared Scripture reference "${ref}" must occur as a complete standalone locator.`);
    }
    occurrence.lastIndex = 0;
    masked = masked.replace(occurrence, " ");
  }
  return { text: masked, errors };
}
