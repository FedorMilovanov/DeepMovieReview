/**
 * The publication's name, written once.
 *
 * The name used to live in twenty-four literals across fifteen files, and it had
 * already drifted: the header said «Deep Waters», the metadata said «Глубокие
 * воды», and a share card carried a third rendering in a monogram. A rename that
 * has to be found by search is a rename that will be half-done.
 *
 * Three levels, and they are not interchangeable:
 *
 *   1. `SITE_NAME` is the masthead. Latin, never inflected, never transliterated.
 *      Cyrillic «Каустика» is not a variant of this name; it is a different word
 *      that collides with caustic soda.
 *   2. `SITE_TAGLINE` translates the mark's own promise rather than describing a
 *      mood. It is a Russian line, so it carries no Latin and makes no claim the
 *      product cannot keep.
 *   3. `SITE_CREDO` is the method, not the name. It is allowed everywhere.
 *
 * The proverb the old name came from (Притчи 20:5: «Помыслы в сердце человека —
 * глубокие воды, но человек разумный вычерпывает их») is *not* a name and does
 * not return as one. It is an epigraph, and it lives on the methodology page,
 * where it explains why a reading is possible at all: the depth belongs to the
 * film and to the person, and the work is the drawing-out.
 */
export const SITE_NAME = "CAUSTICS";

/**
 * «Beyond the frame», said in Russian.
 *
 * The owner's choice, and it is the better one: «увиденное» is the reader's
 * state, not the editors' claim. A person who has watched the film already owns
 * a «seen» — the surface. Going past it is the work that Proverbs 20:5 names:
 * the depth is there, and the reasonable person draws it out. «Кадра» would have
 * described the apparatus; «увиденного» describes the reader.
 *
 * The one risk is the Russian habit of reading «за гранью…» as the paranormal
 * («За гранью возможного»). What closes it is the dash and the two words after
 * it: «анализ кино» grounds the phrase before the eye can wander. Never write
 * the tagline without them, and never in Title Case — that is English typography
 * transplanted into Russian, where it reads as a poster, not a masthead.
 */
export const SITE_TAGLINE = "За гранью увиденного";

/** The tagline and what grounds it, as one line: title, share card, footer. */
export const SITE_TITLE_LINE = `${SITE_TAGLINE} — Анализ кино`;

/** The mark's Latin subtitle. Fixed by the logo; not a sentence to translate. */
export const SITE_SUBTITLE = "Beyond the frame";

export const SITE_CREDO = "Сначала фильм. Доказательства — потом вердикт.";

/** What the publication is, for share cards and the footer's second line. */
export const SITE_SUMMARY =
  "Кино и библейская картина мира: история, люди, форма, моральная структура и синтез.";

/**
 * The title `template` appends this to every page title. It is a budget line:
 * « · CAUSTICS» costs 11 characters where « · Глубокие воды» cost 16, and that
 * five-character difference is five more characters of the film's own headline
 * before a search result truncates it.
 */
export const SITE_TITLE_SUFFIX = ` · ${SITE_NAME}`;

/** Names the publication in a sentence without inflecting it. */
export const SITE_NAME_GENITIVE = `${SITE_NAME}`;
