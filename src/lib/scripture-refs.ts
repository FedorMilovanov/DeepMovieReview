function isBlank(value: string | undefined): boolean {
  return !value?.trim();
}

/**
 * Scripture references are declared in full ("2 Коринфянам 6:17") and read in
 * short form ("2 Кор 6:17", "Иоанн 7:24"). Comparing the two strings literally
 * would either pass everything or fail everything, so the comparison happens on
 * (book, chapter, verse) — the part a reader can check by opening the page.
 */

// Short forms used in Russian prose. Numerals ("1", "2") are handled separately.
const BOOK_ALIASES: Record<string, string[]> = {
  "Бытие": ["Быт"],
  "Исход": ["Исх"],
  "Левит": ["Лев"],
  "Числа": ["Чис"],
  "Второзаконие": ["Втор"],
  "Иисус Навин": ["Нав"],
  "Судей": ["Суд"],
  "Псалом": ["Пс"],
  "Притчи": ["Притч"],
  "Екклесиаст": ["Еккл"],
  "Исаия": ["Ис"],
  "Иеремия": ["Иер"],
  "Иезекииль": ["Иез"],
  "Даниил": ["Дан"],
  "Матфея": ["Мф"],
  "Марк": ["Мк"],
  "Лука": ["Лк"],
  "Иоанна": ["Ин"],
  "Деяния": ["Деян"],
  "Иакова": ["Иак"],
  "Петра": ["Пет"],
  "1 Иоанна": ["1 Ин"],
  "Римлянам": ["Рим"],
  "Коринфянам": ["Кор"],
  "Галатам": ["Гал"],
  "Ефесянам": ["Еф"],
  "Филиппийцам": ["Флп"],
  "Колоссянам": ["Кол"],
  "Фессалоникийцам": ["Фес"],
  "Тимофею": ["Тим"],
  "Титу": ["Тит"],
  "Филимону": ["Флм"],
  "Евреям": ["Евр"],
  "Откровение": ["Откр"],
  "Иов": ["Иов"],
  "Руфь": ["Руф"],
  "Царств": ["Цар"],
};

export type ParsedScriptureReference = {
  numeral: string;
  book: string;
  chapter: number;
  verses: [number, number] | null;
};

export function parseScriptureReference(reference: string): ParsedScriptureReference | null {
  // "2 Коринфянам 6:17", "Псалом 138:1–12", "Исход 20:3-4", "Бытие 1:26–27"
  const match = /^(?:(\d)\s*)?(.+?)\s+(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[–—-]\s*(\d+))?)?$/.exec(reference.trim());
  if (!match) return null;
  const chapter = Number(match[3]);
  const from = match[4] ? Number(match[4]) : null;
  const to = match[5] ? Number(match[5]) : from;
  if (!Number.isFinite(chapter) || (from !== null && !Number.isFinite(from))) return null;
  return {
    numeral: match[1] ?? "",
    book: match[2].trim().replace(/^\d\s*/, ""),
    chapter,
    verses: from === null ? null : [from, Math.max(from, to ?? from)],
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Full names are declined ("Бытие" / "Бытия", "Иоанна" / "Иоанн"), so the alias
 * matches its own prefix plus up to three letters of case ending. */
function aliasPattern(alias: string): string {
  let stem = alias.replace(/^\d\s*/, "");
  // "Иоанна" is read as "Иоанн", "Деяния" as "Деян": trim the case ending but
  // keep enough of the word that it cannot match an unrelated book.
  while (stem.length > 4 && /[аяыиюейь]$/.test(stem)) stem = stem.slice(0, -1);
  return `${escapeRegExp(stem)}[А-Яа-яЁё]{0,4}`;
}

/**
 * True when the prose actually reads the reference: the same book (full name or
 * short form), the same chapter, and — when the reference names verses — a verse
 * inside the named range. A chapter cited without a verse covers any range in it.
 */
export function scriptureReferenceAppears(prose: string, reference: string): boolean {
  if (isBlank(prose) || isBlank(reference)) return false;
  const parsed = parseScriptureReference(reference);
  if (!parsed) return false;

  const aliases = new Set<string>([parsed.book, ...(BOOK_ALIASES[parsed.book] ?? [])]);
  for (const [book, short] of Object.entries(BOOK_ALIASES)) {
    if (book !== parsed.book && short.some((alias) => alias.replace(/^\d\s*/, "") === parsed.book)) {
      aliases.add(book);
    }
  }

  const numeral = parsed.numeral ? `(?:${parsed.numeral}\\s*)?` : "(?:\\d\\s*)?";

  for (const alias of aliases) {
    const pattern = new RegExp(
      `(?:^|[^А-Яа-яЁёA-Za-z])${numeral}${aliasPattern(alias)}\\.?\\s+${parsed.chapter}(?![\\d])(?:\\s*[:.]\\s*(\\d+)(?:\\s*[–—-]\\s*(\\d+))?)?`,
      "g",
    );
    for (const match of prose.matchAll(pattern)) {
      if (!parsed.verses) return true;
      const from = match[1] ? Number(match[1]) : null;
      if (from === null) return true; // chapter cited without verse
      const to = match[2] ? Number(match[2]) : from;
      if (from <= parsed.verses[1] && to >= parsed.verses[0]) return true;
    }
  }
  return false;
}
