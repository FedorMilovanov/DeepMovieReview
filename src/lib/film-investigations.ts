import type { FilmModule, FilmModuleKind } from "@/lib/film-package";
import { projectFilmModules } from "@/lib/film-module-projection";
import type { SpoilerLevel } from "@/lib/spoilers";

export type FilmInvestigation = {
  id: string;
  title: string;
  question: string;
  targetId: string;
  targetLabel: string;
  steps: readonly [string, string, string];
};

type InvestigationTemplate = Omit<FilmInvestigation, "targetId" | "targetLabel"> & {
  kind: FilmModuleKind;
};

// These are reading methods, not new film-specific editorial conclusions.
const templates: readonly InvestigationTemplate[] = [
  {
    id: "people",
    kind: "characters",
    title: "За пределами поступка",
    question: "Понимать героя — значит оправдывать его?",
    steps: [
      "Выберите одного героя. Разделите его желание и страх: что он пытается получить, а что — не потерять?",
      "Найдите в разборе опору для этой интерпретации. Что наблюдается в фильме, а что уже является объяснением редакции?",
      "Предложите другое объяснение того же поступка. Какой дополнительный эпизод помог бы выбрать между версиями?",
    ],
  },
  {
    id: "form",
    kind: "craft",
    title: "Кто направляет ваш взгляд",
    question: "Почему мы сочувствуем именно так?",
    steps: [
      "Выберите одно наблюдение о форме. Сначала опишите только видимое или слышимое — без вывода о намерении автора.",
      "Сопоставьте наблюдение с описанным эффектом. За счёт какого приёма возникает близость, дистанция или напряжение?",
      "Мысленно измените этот приём. Изменится ли ваше отношение к поступку? Помните: сочувствие ещё не означает одобрения.",
    ],
  },
  {
    id: "choice",
    kind: "decision",
    title: "Внутри трудного выбора",
    question: "Можно ли судить героя, зная больше него?",
    steps: [
      "Выпишите только то, что герой знает в момент решения. Не используйте сведения, раскрытые зрителю позднее.",
      "Сравните доступные варианты, давление и затронутые блага. Отделите реальную возможность от воображаемой альтернативы.",
      "Сформулируйте свой вывод и сильнейшее возражение ему. Какие неизвестные обстоятельства могли бы изменить оценку?",
    ],
  },
];

/** Reuses canonical spoiler projection; never serializes raw modules to a client. */
export function projectFilmInvestigations(modules: FilmModule[], level: SpoilerLevel): FilmInvestigation[] {
  const visible = projectFilmModules(modules, level);
  return templates.flatMap(({ kind, ...template }) => {
    const target = visible.find((module) => module.kind === kind);
    if (!target) return [];
    return [{ ...template, targetId: target.id, targetLabel: target.heading }];
  });
}
