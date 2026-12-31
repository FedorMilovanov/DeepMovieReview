import { useState } from "react";
import type { Edition } from "@/data/movie/project";
import { pad, I } from "./icons";
export function Note({ data, id }: { data: Edition; id: string }) {
  const note = data.records[id];
  const image = data.images[id];
  return (
    <section className="note">
      <p className="slug">
        {note.approximate ? "около " : ""}
        {note.time}　·　{note.material}
      </p>
      <h3>{note.title}</h3>
      {image && (
        <figure>
          <picture>
            <img alt={image.alt} width="800" height="450" src={image.src} />
          </picture>
          <figcaption>{note.credit}</figcaption>
        </figure>
      )}
      <p>{note.observation}</p>
      <small>{note.outcome}</small>
      <details>
        <summary>Как это проверяли</summary>
        <p>{note.source}</p>
        {note.approximate && (
          <p>Время указано для ориентира. Точный момент появления кадра не установлен.</p>
        )}
        {note.note && <p>{note.note}</p>}
      </details>
    </section>
  );
}
export function Check({ data, ids }: { data: Edition; ids: string[] }) {
  const [picked, pick] = useState(0);
  return (
    <section className="cut">
      <h2>Чему вы верите больше?</h2>
      <div className="views" role="group" aria-label="Как проверить версию">
        {["Своим глазам", "Объяснению"].map((a, i) => (
          <button
            type="button"
            className="look"
            aria-pressed={i === picked}
            onClick={() => pick(i)}
            key={a}
          >
            {a}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p className="reflection">
          {picked === 0
            ? "На корпусе видна надпись Sirius. Она помогает узнать предмет. Но разве по ней можно понять, откуда он упал?"
            : "В субтитрах нашлось объяснение. Слова об обломках и предмет на тротуаре ещё предстоит связать. Что могло бы убедить вас?"}
        </p>
        <Note key={picked} data={data} id={ids[picked]} />
      </div>
    </section>
  );
}
export function Compare({ data, index }: { data: Edition; index: number }) {
  const pair = data.stops[index].pair!;
  const [side, setSide] = useState(0);
  return (
    <section className="cut">
      <h2>{pair.question}</h2>
      <div className="views" role="group" aria-label="Сопоставить два момента">
        {pair.angles.map((a, i) => (
          <button
            type="button"
            className="look"
            aria-pressed={i === side}
            onClick={() => setSide(i)}
            key={a}
          >
            {a}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <Note key={side} data={data} id={pair.ids[side]} />
      </div>
    </section>
  );
}
export function Reading({
  data,
  index,
  article,
  startLong = false,
}: {
  startLong?: boolean;
  data: Edition;
  index: number;
  article: string;
}) {
  const scene = data.stops[index];
  const [long, setLong] = useState(startLong);
  return (
    <article className="readingText" data-length={long ? "full" : "short"}>
      <div className="slug">Из исследования　 /　 {pad(index + 1)}</div>
      <h2>{scene.heading}</h2>
      <div className="views" role="group" aria-label="Объём чтения">
        <button className="look" aria-pressed={!long} onClick={() => setLong(false)}>
          Короткое эссе
        </button>
        <button className="look" aria-pressed={long} onClick={() => setLong(true)}>
          Полная глава
        </button>
      </div>
      <div key={String(long)}>
        {(long ? scene.manuscript : scene.prose).map((b) => (
          <div key={b.id} id={b.id}>
            <p>{b.text}</p>
            {b.context.map((c) => (
              <a href={c.url} key={c.url} target="_blank" rel="noreferrer">
                {c.label} ↗
              </a>
            ))}
            {!!b.refs.length && (
              <details className="inlineNote">
                <summary>
                  <I name="shot" />
                  Основания для этого абзаца
                </summary>
                {b.refs.map((id) => (
                  <Note id={id} key={id} data={data} />
                ))}
              </details>
            )}
            {!!b.counters.length && (
              <details className="inlineNote">
                <summary>Что заставляет усомниться</summary>
                {b.counters.map((id) => (
                  <Note id={id} key={id} data={data} />
                ))}
              </details>
            )}
          </div>
        ))}
      </div>
      {scene.appraisal && (
        <section>
          <h3>Оценка редакции</h3>
          <p>{scene.appraisal.verdict}</p>
          {scene.appraisal.facets.map((f) => (
            <details key={f.key} className="inlineNote">
              <summary>{f.label}</summary>
              <p>{f.value}</p>
            </details>
          ))}
          <details className="inlineNote">
            <summary>Что важно оговорить</summary>
            {scene.appraisal.qualifications.map((q) => (
              <p key={q}>{q}</p>
            ))}
          </details>
          <details className="inlineNote">
            <summary>На чём основана оценка</summary>
            {scene.appraisal.refs.map((id) => (
              <Note data={data} key={id} id={id} />
            ))}
          </details>
          {!!scene.appraisal.counters.length && (
            <details className="inlineNote">
              <summary>Доводы против</summary>
              {scene.appraisal.counters.map((id) => (
                <Note id={id} key={id} data={data} />
              ))}
            </details>
          )}
          {scene.appraisal.closing && (
            <details className="inlineNote">
              <summary>{scene.appraisal.closing.heading}</summary>
              <p>{scene.appraisal.closing.text}</p>
            </details>
          )}
        </section>
      )}
      {scene.shots.length > 0 && (
        <section className="footnotes">
          <h3>Ещё в этой главе</h3>
          {scene.shots.map((id) => (
            <details key={id} className="inlineNote">
              <summary>{data.records[id].title}</summary>
              <Note id={id} data={data} />
            </details>
          ))}
        </section>
      )}
      <a className="chapterLink" href={article}>
        Эта глава в полном исследовании <I name="right" />
      </a>
    </article>
  );
}
