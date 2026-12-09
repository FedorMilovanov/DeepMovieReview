// The six analytical lenses of the CAUSTICS method. Canonical lens set ported
// from GM-05's six-lenses lab (branch arena/a74e6946,
// src/components/labs/six-lenses-lab.tsx) and rendered in Russian for the
// homepage method block, as mandated by the owner's production standard
// resolution (issue #152, comment 7282149724 §1: the six lenses — «День 10 909»
// — are the essence of the method and belong below the film reel).
export type SixLens = {
  number: string;
  code: string;
  title: string;
  question: string;
  summary: string;
};

export const sixLenses: readonly SixLens[] = [
  {
    number: "01",
    code: "STORY",
    title: "История",
    question: "Что здесь меняется — и почему поворот важен?",
    summary: "Повороты причин и следствий разбираются до того, как к ним прикрепляется любой моральный вывод.",
  },
  {
    number: "02",
    code: "PEOPLE",
    title: "Люди",
    question: "Чего эти люди хотят, чего боятся и что скрывают от себя?",
    summary: "Желание, страх и противоречие — вместо простых ярлыков «герой» и «злодей».",
  },
  {
    number: "03",
    code: "RELATIONSHIPS",
    title: "Отношения",
    question: "Что происходит между ними, а не только внутри каждого?",
    summary: "Доверие, правда, власть, границы и возможное восстановление — всё это движется в одной сцене.",
  },
  {
    number: "04",
    code: "IDEAS",
    title: "Идеи",
    question: "Какой вопрос о жизни история проверяет этим конфликтом?",
    summary: "Идеи доказываются событиями и их ценой, а не выдёргиваются из одной реплики.",
  },
  {
    number: "05",
    code: "MORAL WORLD",
    title: "Нравственный мир",
    question: "Что повествование оспаривает, оставляет открытым, нормализует или вознаграждает?",
    summary: "Показанное — не значит одобренное: спрашиваем, как поступок трактуется самой историей.",
  },
  {
    number: "06",
    code: "CRAFT",
    title: "Форма",
    question: "Как форма настраивает сочувствие прежде, чем зритель вынесет суждение?",
    summary: "Камера, свет, мизансцена, игра и звук усложняют или усиливают чтение на уровне истории.",
  },
];
