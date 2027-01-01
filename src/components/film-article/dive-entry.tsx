"use client";

import { SITE_NAME } from "@/data/site-identity";
import { lazy, Suspense, useRef, useState } from "react";

const SiriusJourney = lazy(() => import("./sirius-journey"));

export function DiveEntry({ observation, report }: { observation: string; report: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const [started, setStarted] = useState(false);
  function open() {
    setStarted(true);
    dialog.current?.showModal();
  }
  function close() {
    dialog.current?.close();
  }
  return (
    <aside className="diveEntry" aria-labelledby="dive-entry-title">
      <picture className="diveProp">
        <img src="/movie/objects/sirius.webp" width="896" height="480" loading="lazy" alt="" />
      </picture>
      <div className="diveEntryCopy">
        <p className="diveEyebrow">Шоу Трумана</p>
        <h3 id="dive-entry-title">Что упало с неба?</h3>
        <p>По радио говорят, что от самолёта отвалилась деталь. А что написано на корпусе?</p>
        <button ref={entry} type="button" className="diveEntryAction" aria-haspopup="dialog" onClick={open}>
          {started ? "Вернуться к исследованию" : "Осмотреть прожектор"} <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg>
        </button>
      </div>
      <dialog ref={dialog} className="diveDialog" aria-label="Что упало с неба?" onClose={() => entry.current?.focus({ preventScroll: true })}>
        <div className="diveDialogBar">
          <span className="diveEyebrow">{SITE_NAME} <span aria-hidden="true">/</span> Прожектор</span>
          <button type="button" className="diveExit" onClick={close}>Выйти к статье <span aria-hidden="true">×</span></button>
        </div>
        {started ? <Suspense fallback={<p role="status" className="diveLoading">Открываем исследование…</p>}>
          <SiriusJourney observation={observation} report={report} onFinish={close} />
        </Suspense> : null}
      </dialog>
    </aside>
  );
}
