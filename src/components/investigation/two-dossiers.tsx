"use client";

import { useState } from "react";
import type { DossierLean, InvestigationCard } from "@/lib/truman-investigation";

const FOLDERS: Array<{ id: DossierLean | "coincidence"; title: string; hint: string }> = [
  { id: "coincidence", title: "Обычное утро", hint: "версия совпадения" },
  { id: "design", title: "Утро по расписанию", hint: "версия замысла" },
];

/**
 * Движение III — «Две папки одного утра».
 * Every record is filed under a reading of the day. Only one record can be
 * filed honestly under exactly one of them.
 */
export function TwoDossiers({ cards }: { cards: InvestigationCard[] }) {
  const [filed, setFiled] = useState<Record<string, DossierLean | "coincidence">>({});

  const filedCount = Object.keys(filed).length;
  const allFiled = filedCount === cards.length;

  function file(id: string, folder: DossierLean | "coincidence") {
    setFiled((previous) => ({ ...previous, [id]: folder }));
  }

  return (
    <div className="invDossiers">
      <p className="invDossiersLead">
        Две версии этого утра лежат на вашем столе. Разложите шесть записей: какие
        принадлежат только одной версии, а какие принимают обе.
      </p>

      <div className="invDossierRow invDossierRowHead" aria-hidden="true">
        <span>Опора</span>
        <span>Обычное утро</span>
        <span>По расписанию</span>
        <span>Обе принимают</span>
      </div>

      <div className="invDossierList">
        {cards.map((card, index) => {
          const choice = filed[card.id];
          const resolved = choice !== undefined;
          const expected: DossierLean | "coincidence" = card.dossier === "both" ? "both" : "design";
          const right = resolved && choice === expected;
          return (
            <fieldset key={card.id} className="invDossierRow" data-state={!resolved ? "open" : right ? "right" : "review"}>
              <legend className="visuallyHidden">{card.beat} — к какой версии относится запись?</legend>
              <span className="invDossierBeat">
                <span className="invExamNumber" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span>
                  <strong>{card.beat}</strong>
                  <small>{card.time}</small>
                </span>
              </span>
              {FOLDERS.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  className="invDossierBin"
                  aria-pressed={choice === folder.id}
                  onClick={() => file(card.id, folder.id as DossierLean | "coincidence")}
                >
                  <span className="invDossierBinTitle">{folder.id === "coincidence" ? "Совпадение" : "Замысел"}</span>
                </button>
              ))}
              <button
                type="button"
                className="invDossierBin invDossierBoth"
                aria-pressed={choice === "both"}
                onClick={() => file(card.id, "both")}
              >
                Обе
              </button>
              {resolved ? (
                <p className="invDossierWhy" role="status">
                  <strong>{right ? "Так точно." : "Спорно — и вот почему:"}</strong> {card.dossierWhy}
                </p>
              ) : null}
            </fieldset>
          );
        })}
      </div>

      {allFiled ? (
        <div className="invDossierVerdict" role="status">
          <p className="invFigureKicker">Папка сошлась</p>
          <p>
            Пять записей невиновны ни в чём — они работают в обеих версиях утра.
            Единственную запись, которую версия совпадения не выдерживает, — расписание.
            Её не спишешь на случай; её можно только сравнить.
          </p>
          <p>
            Это и есть устройство первых минут фильма: он не показывает вам разоблачение.
            Он тихо вручает вам таблицу, в которой одна строка не сходится.
          </p>
        </div>
      ) : null}
    </div>
  );
}
