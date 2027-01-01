/** Keep the edition locator and file identity in the research record.
 * The reader needs to know what was watched or where to read further. */
export function readerSource(
  source: { id: string; label: string; kind: string },
  film: { title: string; year: number },
): string {
  if (source.kind === "film-edition") return "Фильм «" + film.title + "» (" + film.year + ")";
  switch (source.id) {
    case "ff-src-wiki": return "«Форсаж» в английской Википедии";
    case "ff-src-ebert": return "Рецензия Роджера Эберта на английском";
    default: return source.label;
  }
}
