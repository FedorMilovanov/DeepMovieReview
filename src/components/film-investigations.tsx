"use client";

import { useState } from "react";
import type { FilmInvestigation } from "@/lib/film-investigations";
import { useHydrated } from "@/lib/use-hydrated";
import styles from "./film-investigations.module.css";

function InvestigationCard({ investigation, index }: { investigation: FilmInvestigation; index: number }) {
  const hydrated = useHydrated();
  const [completed, setCompleted] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const prefix = `investigation-${investigation.id}`;

  return (
    // The browser may toggle this native disclosure before React hydrates.
    // Preserve its `open` attribute; no editorial content is suppressed here.
    <details className={styles.card} suppressHydrationWarning>
      <summary>
        <span className={styles.number} aria-hidden="true">0{index + 1}</span>
        <span><strong>{investigation.title}</strong><span className={styles.question}>{investigation.question}</span></span>
        <span className={styles.expand} aria-hidden="true">+</span>
      </summary>
      <div className={styles.body}>
        <a className={styles.sourceLink} href={`#${investigation.targetId}`}>К материалу: {investigation.targetLabel} ↗</a>
        <ol className={styles.steps}>
          {investigation.steps.map((step, stepIndex) => (
            <li key={step}>
              <label>
                <input
                  type="checkbox"
                  disabled={!hydrated}
                  checked={completed.includes(stepIndex)}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setCompleted((previous) => checked
                      ? [...previous, stepIndex]
                      : previous.filter((item) => item !== stepIndex));
                  }}
                />
                <span><small>{["Наблюдение", "Проверка", "Контраргумент"][stepIndex]}</small>{step}</span>
              </label>
            </li>
          ))}
        </ol>
        <label className={styles.noteLabel} htmlFor={`${prefix}-note`}>Ваша версия — не ответ на оценку</label>
        <textarea
          id={`${prefix}-note`}
          disabled={!hydrated}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={4}
          maxLength={4000}
          aria-describedby={`${prefix}-privacy`}
          placeholder="Я думаю… Моя опора… Но этому можно возразить…"
        />
        <p id={`${prefix}-privacy`} className={styles.privacy}>Заметка не отправляется на сервер и исчезнет при перезагрузке или смене уровня спойлеров.</p>
        <p className={styles.status} role="status">{completed.length === 3 ? "Маршрут отмечен как пройденный. Согласие с редакцией не требуется." : `Отмечено шагов: ${completed.length} из 3. Это ваш маршрут, не проверка правильности.`}</p>
        <button type="button" disabled={!hydrated} onClick={() => { setCompleted([]); setNote(""); }}>Очистить отметки и заметку</button>
      </div>
    </details>
  );
}

export function FilmInvestigations({ investigations }: { investigations: FilmInvestigation[] }) {
  if (!investigations.length) return null;
  return (
    <section className={`sectionShell sectionRule ${styles.section}`} aria-labelledby="film-investigations-title" id="film-investigations">
      <div className={styles.intro}>
        <div className="sectionIndex">Исследовательские квесты / QUESTS</div>
        <h2 id="film-investigations-title">Не только читать.<br />Разобраться самому.</h2>
        <p>Выберите вопрос. Изучите материал, проверьте его основания и попробуйте возразить. Здесь нет баллов за «правильное» мнение.</p>
        <noscript><p>Маршруты и ссылки доступны без JavaScript. Подсчёт шагов и очистка заметки требуют включённых скриптов.</p></noscript>
        <a href="#film-outline-title">Или сразу к разделам разбора ↓</a>
      </div>
      <div className={styles.cards}>
        {investigations.map((investigation, index) => <InvestigationCard key={investigation.id} investigation={investigation} index={index} />)}
      </div>
    </section>
  );
}
