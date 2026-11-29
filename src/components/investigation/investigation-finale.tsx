"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { INVESTIGATION_FINDINGS } from "@/lib/truman-investigation";

type FinaleProps = {
  ready: boolean;
  saved: boolean;
  savedAt: string | null;
  decisiveCorrect: boolean;
  onComplete: () => void;
  onRestart: () => void;
};

/**
 * Порог. The investigation deliberately stops before the reveal. What the
 * reader carries out is a way of looking, not a verdict — and the door to the
 * rest of the dossier is an honest spoiler gate, not a dark pattern.
 */
export const InvestigationFinale = forwardRef<HTMLElement, FinaleProps>(function InvestigationFinale(
  { ready, saved, savedAt, decisiveCorrect, onComplete, onRestart },
  thresholdRef,
) {
  return (
    <section className="invFinale" ref={thresholdRef} id="m-threshold" aria-labelledby="inv-finale-title" tabIndex={-1}>
      <p className="invFigureKicker">Порог · конец исследования № 1</p>
      <h2 id="inv-finale-title">Вы дошли туда, где фильм только начался.</h2>

      <div className="invFindings">
        <p className="invFindingsTitle">Что вы установили сами</p>
        <ol>
          {INVESTIGATION_FINDINGS.map((finding, index) => (
            <li key={index}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><p>{finding}</p></li>
          ))}
        </ol>
      </div>

      {!ready && !saved ? (
        <p className="invFinaleGate">
          Сначала ответьте на вопрос допроса во втором движении — <a href="#m-cross">вернуться к допросу</a>.
        </p>
      ) : null}

      {!saved ? (
        <button type="button" className="invComplete" onClick={onComplete} disabled={!ready} aria-disabled={!ready}>
          Зафиксировать вывод — завершить исследование
        </button>
      ) : (
        <div className="invSaved" role="status">
          <p><strong>Исследование № 1 завершено.</strong>{savedAt ? ` · ${savedAt}` : ""}</p>
          <p>Это не диагноз герою и не приговор фильму — это способ смотреть, который останется с вами в зале.</p>
        </div>
      )}

      {saved ? (
        <div className="invBridge">
          <p className="invBridgeTitle">Дальше — только через порог спойлеров</p>
          <p>
            Исследование остановилось на первом утре и ничего не раскрывает дальше.
            В разборе дальше появляются ранние аномалии — это уже уровень MINOR:
            цена входа — удивление, а не сюжет.
          </p>
          {!decisiveCorrect ? (
            <p className="invBridgeHint">В допросе выбрали не тот решающий вопрос — ничего не потеряно: в разборе видно, почему именно расписание оказалось ключом.</p>
          ) : null}
          <div className="invBridgeActions">
            <Link className="invBridgePrimary" href="/films/the-truman-show/article?spoilers=minor#truman-article-machine">
              Читать разбор: «Сюжет как машина»
            </Link>
            <Link className="invBridgeGhost" href="/films/the-truman-show">
              Остановиться здесь — вернуться к выпуску
            </Link>
          </div>
          <button type="button" className="invRestart" onClick={onRestart}>Пройти исследование заново</button>
        </div>
      ) : null}

      <p className="invFinaleNote">
        Ни одна запись на этой странице не раскрывает финал и не называет его. «День 10 909» — самый безопасный вход в фильм.
      </p>
    </section>
  );
});
