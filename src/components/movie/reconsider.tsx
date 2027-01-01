import type { CSSProperties, ReactNode } from "react";
import type { Reconsideration } from "@/data/movie/reconsider";
import { decisionArt } from "./load-people";
import { StudyLink } from "./study-link";

export type Impression = {
  step: 0 | 1 | 2;
  first?: number;
  second?: number;
  earlier?: boolean;
};

function PrintRack({ story, back, opened }: { story: Reconsideration; back: boolean; opened: boolean }) {
  // Each vane carries a strip of both prints on opposite faces. Keep the
  // second print out of the DOM until the reader opens the second account.
  const prints = {
    "--front-print": "url(" + decisionArt(story.details[0].image) + ")",
    "--back-print": opened ? "url(" + decisionArt(story.details[1].image) + ")" : undefined,
  } as CSSProperties;
  return (
    <div className="printRack" aria-hidden="true" data-back={back} style={prints}>
      {Array.from({ length: 10 }, (_, i) => (
        <div className="printVane" key={i} style={{ "--turn-delay": (back ? i : 9 - i) * 37 + "ms" } as CSSProperties}>
          {story.details.map((d, face) => (face === 0 || opened) && (
            <span key={d.image} style={{
              backgroundPosition: (i * 100 / 9) + "% center",
            }} />
          ))}
        </div>
      ))}
      {/* Fractional strip widths leave seams. Once settled use one intact print. */}
      <div key={String(back)} className="printStill" data-turn={opened} />
    </div>
  );
}

type Entry = { story: Reconsideration; state: Impression };

function Answers({ story, state }: Entry) {
  return (
    <dl>
      {[state.first, state.second].map((answer, i) => (
        <div key={i}>
          <dt>{i ? "Потом" : "Сначала"}</dt>
          <dd>{answer === undefined ? "Без ответа" : story.options[answer]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Reconsider({ story, slug, state, other, change, sources, passage, children }: {
  story: Reconsideration;
  slug: string;
  state: Impression;
  other?: Entry & { title: string; provisional: boolean };
  change: (next: Impression) => void;
  sources: ReactNode;
  passage: ReactNode;
  children: ReactNode;
}) {
  const { step, first, second } = state;
  const done = step === 2;
  const earlier = !step || state.earlier;
  const detail = story.details[earlier ? 0 : 1];
  const selected = step ? second : first;
  const both = first !== undefined && second !== undefined;
  const same = both && first === second;
  const outcome = !both ? "К разговору" : same ? "Ответ остался прежним" : "Ответ изменился";
  const heading = done ? story.title : story.question;
  return (
    <article className="secondLook">
      <figure>
        <PrintRack story={story} back={!earlier} opened={step > 0} />
        <figcaption>
          <span>{detail.caption}</span>
          <small>Иллюстрация</small>
        </figcaption>
        {step > 0 && (
          <button type="button" className="lookAgain" onClick={() => change({ ...state, earlier: !earlier })}>
            {earlier ? "К новой детали →" : "← Вспомнить начало"}
          </button>
        )}
        {done && <p className="lookReview" aria-live="polite">{detail.text}</p>}
      </figure>
      <section key={step}>
        <p className="castEyebrow">{done ? outcome : step ? earlier ? "Снова в начале" : "Вторая деталь" : "Первое впечатление"}</p>
        <h2 tabIndex={-1}>{heading}</h2>
        {!done ? (
          <>
            <p className="lookAccount" aria-live="polite">{detail.text}</p>
            <div className="lookChoices" role="group" aria-label={story.question}>
              {story.options.map((label, index) => (
                <button key={label} type="button" aria-pressed={selected === index}
                  onClick={() => change({ ...state, [step ? "second" : "first"]: selected === index ? undefined : index })}>
                  <span aria-hidden="true">{selected === index ? "●" : "○"}</span>{label}
                </button>
              ))}
            </div>
            <button type="button" className="lookNext" onClick={() =>
              change({ ...state, step: step ? 2 : 1, earlier: false })}>
              {step ? (both ? "Сопоставить ответы" : "Прочитать разбор") : "Открыть вторую деталь"} →
            </button>
            <small>Можно читать без ответа. Выбор забудется при закрытии окна.</small>
          </>
        ) : (
          <>
            {(first !== undefined || second !== undefined) && (
              <div className="lookRecord">
                <p>{story.question}</p>
                <Answers story={story} state={state} />
                {both && <p>{same ? story.unchanged : story.changed}</p>}
              </div>
            )}
            <p>{story.reading}</p>
            <p className="lookLimit">{story.limit}</p>
            {other && (story.comparison || other.story.comparison) && (
              <details className="lookPair">
                <summary>Два фильма · Где кончается сочувствие?</summary>
                <p>«{other.title}»{other.provisional && " (черновик)"} · {other.story.question}</p>
                <Answers {...other} />
                <p>{story.question}</p>
                <Answers story={story} state={state} />
                <p>{story.comparison ?? other.story.comparison}</p>
              </details>
            )}
            {sources}
            {passage}
            <p className="portraitQuestion">{story.reflection}</p>
            <div className="lookMoves">
              {children}
              <button type="button" onClick={() => change({ step: 0 })}>Стереть ответы и начать заново</button>
              <StudyLink place={{ slug, reconsider: true }} />
            </div>
          </>
        )}
      </section>
    </article>
  );
}
