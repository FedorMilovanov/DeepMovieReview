/** These are passages the editors have actually read, not a keyword matcher.
 * The chapter numbers follow the Russian Synodal Bible, including the Psalms. */
export const chapters = {
  "Бытие 1": "1/1",
  "Псалом 138": "19/138",
  "Матфея 7": "40/7",
  "Марк 10": "41/10",
  "Лука 10": "42/10",
  "Иоанн 8": "43/8",
  "Иакова 1": "45/1",
  "Иаков 2": "45/2",
  "Римлянам 12": "52/12",
  "Римлянам 13": "52/13",
  "Ефесянам 4": "56/4",
} as const;

export type Passage = {
  ref: `${keyof typeof chapters}:${string}`;
  context: string;
  contextRefs?: readonly Passage["ref"][];
  application: string;
};

export function chapterUrl(reference: string) {
  const chapter = reference.split(":")[0];
  if (!Object.hasOwn(chapters, chapter)) return undefined;
  return "https://bible.by/syn/" + chapters[chapter as keyof typeof chapters] + "/";
}
