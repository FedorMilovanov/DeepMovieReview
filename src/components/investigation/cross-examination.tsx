"use client";

import { useState } from "react";
import type { InvestigationCard, SupportKind } from "@/lib/truman-investigation";

const BINS: Array<{ id: SupportKind; title: string; hint: string }> = [
  { id: "observation", title: "Наблюдение", hint: "видно: кадр, титр, реплика" },
  { id: "message", title: "Сообщение", hint: "сказано: текст, объявление" },
  { id: "inference", title: "Вывод", hint: "достроено: паттерн, умозаключение" },
];

const DECISIVE = [
  { id: "a", text: "Может ли осветительный прибор падать с неба?", verdict: "Одно событие не решает дело: в обеих версиях мира такое падение — «бывает». Этот вопрос не различает версии." },
  { id: "b", text: "Почему это утро повторяется по расписанию?", verdict: "Верно. Случай не удерживает ритм. Это единственный вопрос этой сцены, который версия «простого совпадения» не выдерживает." },
  { id: "c", text: "Кто именно произносит слова про самолёт?", verdict: "Важный вопрос для проверки текста — но не для различения версий дня: объявление есть в обеих." },
] as const;

type DecisiveId = (typeof DECISIVE)[number]["id"];

/**
 * Движение II — «Допрос на свету».
 * The reader re-sorts the six records by the kind of support they have, then
 * meets the one question the scene itself raises.
 */
export function CrossExamination({ cards, onDecisive }: { cards: InvestigationCard[]; onDecisive: (answer: DecisiveId | null, correct: boolean) => void }) {
  const [answers, setAnswers] = useState<Record<string, SupportKind>>({});
  const [decisive, setDecisive] = useState<DecisiveId | null>(null);

  const answered = Object.keys(answers).length;
  const allAnswered = answered === cards.length;
  const correctCount = cards.filter((card) => answers[card.id] === card.support).length;
  const decisiveIsCorrect = decisive === "b";

  function choose(cardId: string, kind: SupportKind) {
    setAnswers((previous) => ({ ...previous, [cardId]: kind }));
  }

  function chooseDecisive(id: DecisiveId) {
    setDecisive(id);
    onDecisive(id, id === "b");
  }

  return (
    <div className="invExam">
      <div className="invExamHead">
        <p>Шесть записей этого утра. Для каждой решите, чем она является по своему качеству — что по ней установимо само по себе.</p>
        <p className="invExamCount" aria-live="polite">Разобрано: {answered} / {cards.length}{allAnswered ? ` · верно ${correctCount} из ${cards.length}` : ""}</p>
      </div>

      <div className="invExamGrid">
        {cards.map((card, index) => {
          const answer = answers[card.id];
          const resolved = answer !== undefined;
          const right = resolved && answer === card.support;
          return (
            <fieldset key={card.id} className="invExamCard" data-state={!resolved ? "open" : right ? "right" : "wrong"}>
              <legend className="invExamLegend">
                <span className="invExamNumber" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span>{card.beat}</span>
                <span className="invExamTime">{card.time}</span>
              </legend>
              <div className="invExamBins">
                {BINS.map((bin) => (
                  <button
                    key={bin.id}
                    type="button"
                    className="invBin"
                    aria-pressed={answer === bin.id}
                    onClick={() => choose(card.id, bin.id)}
                  >
                    <strong>{bin.title}</strong>
                    <small>{bin.hint}</small>
                  </button>
                ))}
              </div>
              {resolved ? (
                <p className="invExamFeedback" role="status">
                  <strong>{right ? "Точно." : "Не совсем."}</strong> {card.supportWhy}
                </p>
              ) : null}
            </fieldset>
          );
        })}
      </div>

      {allAnswered ? (
        <div className="invExamVerdict" role="status">
          <p className="invFigureKicker">Что показала раскладка</p>
          <p>
            Четыре записи — наблюдение, одна — сообщение, одна — вывод. Видимое говорит громко и мало;
            текст назвал единственную причину дня словами; расписание видно только тому, кто сравнивает.
            <strong> Кадр и объяснение нигде в этих шести записях не подтверждают друг друга.</strong>
          </p>
        </div>
      ) : null}

      <div className="invDecisive" aria-labelledby="inv-decisive-title">
        <p className="invFigureKicker">Один вопрос, который решает дело</p>
        <h3 id="inv-decisive-title">Какой вопрос лучше всего проверяет версию «простое совпадение»?</h3>
        <div className="invDecisiveOptions">
          {DECISIVE.map((option) => (
            <button
              key={option.id}
              type="button"
              className="invChoice"
              aria-pressed={decisive === option.id}
              onClick={() => chooseDecisive(option.id)}
            >
              <span className="invChoiceMark" aria-hidden="true">{option.id.toUpperCase()}</span>
              <span>{option.text}</span>
            </button>
          ))}
        </div>
        {decisive ? (
          <p className="invDecisiveFeedback" role="status" data-correct={decisiveIsCorrect ? "true" : "false"}>
            {DECISIVE.find((option) => option.id === decisive)!.verdict}
          </p>
        ) : null}
      </div>
    </div>
  );
}
