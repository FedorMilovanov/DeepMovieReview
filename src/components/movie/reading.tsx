import { ScriptureText } from "@/components/scripture-text";
import { useState } from "react";
import type { Edition } from "@/data/movie/project";
import { pad, I } from "./icons";
export function Note({ data, id }: { data: Edition; id: string }) {
  const note = data.records[id];
  const image = data.images[id];
  const detail = note.detail;
  const [zoom, setZoom] = useState(false);
  return (
    <section className="note">
      <p className="slug">
        {note.approximate ? "около " : ""}
        {note.time}　·　{note.material}
      </p>
      <h3>{note.caption?.title ?? note.title}</h3>
      {image && (
        <figure>
          <picture className="stillWindow">
            <img
              alt={image.alt}
              width="800"
              height="450"
              src={image.src}
              loading="lazy"
              style={
                detail
                  ? {
                      transformOrigin: `${detail.x}% ${detail.y}%`,
                      transform: `scale(${zoom ? detail.scale : 1})`,
                    }
                  : undefined
              }
            />
          </picture>
          {detail && (
            <button
              className="stillDetail"
              type="button"
              aria-pressed={zoom}
              aria-label={zoom ? "Весь кадр" : detail.label}
              onClick={() => setZoom(!zoom)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="6.8" />
                <path d="m15 15 6 6M6.5 10h7" />
                {!zoom && <path d="M10 6.5v7" />}
              </svg>
              {zoom ? "Весь кадр" : detail.label}
            </button>
          )}
          <figcaption>{note.credit}</figcaption>
        </figure>
      )}
      <p>{note.caption?.text ?? note.observation}</p>
      {detail?.reading && note.commentary && (
        <aside className="interpretation">
          <h3>Почему два номера?</h3>
          <p><ScriptureText text={detail.reading} references={detail.passage ? [detail.passage] : undefined} /></p>
          <a href={note.commentary.url} target="_blank" rel="noreferrer">
            Обзор Lozier Institute <I name="right" />
          </a>
        </aside>
      )}
      <details>
        <summary>Источник</summary>
        <small>{note.outcome}</small>
        {note.caption && (
          <p>
            <strong>{note.title}</strong> · {note.observation}
          </p>
        )}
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
            : "По радио говорят об обломках самолёта. Если бы вы стояли рядом с Труманом, вам бы этого хватило?"}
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
  embedded = false,
  startLong = false,
}: {
  startLong?: boolean;
  data: Edition;
  index: number;
  article?: string;
  embedded?: boolean;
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
          <div key={b.id} id={embedded ? undefined : b.id}>
            <p><ScriptureText text={b.text} references={b.scriptureRefs}/></p>
            {b.context.map((c) => (
              <a href={c.url} key={c.url} target="_blank" rel="noreferrer">
                {c.label} ↗
              </a>
            ))}
            {!!b.refs.length && (
              <details className="inlineNote">
                <summary>
                  <I name="shot" />
                  {data.records[b.refs[0]].caption?.title ?? data.records[b.refs[0]].title}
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
      {scene.aside && <details className="inlineNote gospelNote">
        <summary>{scene.aside.label}</summary>
        <p><ScriptureText text={scene.aside.text} references={scene.aside.scriptureRefs} /></p>
      </details>}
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
            <summary>Детали сцены</summary>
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
      {article && <a className="chapterLink" href={article}>
        Эта глава в полном исследовании <I name="right" />
      </a>}
    </article>
  );
}
