import type { Metadata } from "next";
import Link from "next/link";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { requireFilmPackageBySlug } from "@/data/film-registry";
import { homepageFeaturedFilmSlug } from "@/data/site-config";
import { illustrationView } from "@/data/film-illustrations";
import { pluralRu } from "@/lib/plural-ru";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const featured = requireFilmPackageBySlug(homepageFeaturedFilmSlug);
const cover = illustrationView("illu-truman-caric-row");
const sceneCount = featured.scenes?.length ?? 0;
const evidenceCount = featured.evidence?.length ?? 0;

const AXIOMS = [
  { code: "I", claim: "Depiction ≠ Endorsement", body: "Фильм может показывать зло и осуждать его. Присутствие сцены — не одобрение сцены." },
  { code: "II", claim: "Explanation ≠ Justification", body: "Понять, почему человек так поступил, — не значит простить поступок." },
  { code: "III", claim: "Representation ≠ Prescription", body: "То, что показано как норма в кадре, не становится нормой в жизни." },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Смотри",
    body: "Исследование начинается до разбора: сцена, в которой что-то не так, и наблюдение без подсказки.",
  },
  {
    step: "02",
    title: "Сверяйся с опорами",
    body: "Кадры, таймкоды и субтитры — каждая сильная формулировка в разборе привязана к тому, что действительно видно или записано.",
  },
  {
    step: "03",
    title: "Читай синтез",
    body: "Только после наблюдения и проверки — редакционный вывод: о людях, форме и цене выбора.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <ObservatoryHero artwork={getObservatoryArtwork()} />

      {/* ── Выпуски журнала ─────────────────────────────────────────────── */}
      <section id="issues" className="sectionShell journalIssues" aria-labelledby="issues-title" tabIndex={-1}>
        <div className="journalSectionHead">
          <div className="sectionIndex">Журнал / Выпуски</div>
          <h2 id="issues-title">Глубина начинается<br />с одного фильма.</h2>
          <p className="sectionIntro">
            Каждый выпуск — один фильм, прочитанный до дна: не пересказ и не рейтинг,
            а проверка того, что фильм делает с человеком, который его смотрит.
          </p>
        </div>

        <article className="issueCard" aria-labelledby="issue-001-title">
          <Link className="issueCardPlate" href="/films/the-truman-show" aria-label="Открыть выпуск № 1 — «Шоу Трумана»">
            {cover ? (
              <picture>
                {cover.sources.map((source) => (
                  <source key={source.type} srcSet={source.srcSet} sizes="(max-width: 60rem) 100vw, 44rem" type={source.type} />
                ))}
                <img
                  src={cover.src}
                  srcSet={cover.srcSet}
                  sizes="(max-width: 60rem) 100vw, 44rem"
                  width={cover.width}
                  height={cover.height}
                  alt={cover.alt}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            ) : null}
            <span className="issueCardCaption">Авторская иллюстрация редакции · не кадр фильма</span>
          </Link>

          <div className="issueCardBody">
            <div className="issueCardNumberRow">
              <span className="issueCardNumber" lang="en" aria-hidden="true">001</span>
              <span className="issueCardState">Выпуск № 1 · LOCKED-издание · опубликовано</span>
            </div>
            <h3 id="issue-001-title">{featured.film.title}</h3>
            <p className="issueCardMeta">
              {featured.film.year} · {featured.film.director} · {featured.film.genre.join(" / ")}
            </p>
            <p className="issueCardQuestion">{featured.film.thesisQuestion}</p>
            <ul className="issueCardInside" aria-label="Внутри выпуска">
              <li>Исследование «День 10 909» — без спойлеров</li>
              <li>Иллюстрированный разбор с опорами и таймкодами</li>
              <li>Производственное досье и редакционная оценка</li>
            </ul>
            <div className="issueCardActions">
              <Link className="issueCardCta" href="/films/the-truman-show">
                Открыть выпуск
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </Link>
              <Link className="issueCardDive" href="/films/the-truman-show/investigation">
                Исследование № 1 — «День 10 909»
              </Link>
            </div>
            <p className="issueCardLedger">
              {sceneCount} {pluralRu(sceneCount, "сцена", "сцены", "сцен")} и{" "}
              {evidenceCount} {pluralRu(evidenceCount, "опора", "опоры", "опор")} привязаны к записанному изданию;
              ограничения каждой проверки указаны в реестре.
            </p>
          </div>
        </article>

        <p className="journalNextNote">
          Следующего выпуска не будет до тех пор, пока разбор не пройдёт полный редакционный проход.
          Мы не публикуем незавершённое.
        </p>
      </section>

      {/* ── Почему не рейтинг-сайт ─────────────────────────────────────── */}
      <section className="sectionShell sectionRule journalMethod" aria-labelledby="method-title">
        <div className="sectionIndex">Платформа / Метод</div>
        <h2 id="method-title">Фильм сначала становится фильмом.<br /><span>А потом — вердиктом.</span></h2>
        <div className="journalMethodGrid">
          <div className="journalSteps" aria-label="Как устроено исследование">
            {STEPS.map((item) => (
              <div key={item.step} className="journalStep">
                <span className="journalStepNumber" aria-hidden="true">{item.step}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              </div>
            ))}
          </div>
          <aside className="journalAxioms" aria-label="Три методологических принципа">
            <p className="journalAxiomsTitle" lang="en">Three axioms</p>
            {AXIOMS.map((axiom) => (
              <div key={axiom.code} className="journalAxiom">
                <span className="journalAxiomCode" aria-hidden="true">{axiom.code}</span>
                <div>
                  <strong lang="en">{axiom.claim}</strong>
                  <p>{axiom.body}</p>
                </div>
              </div>
            ))}
          </aside>
        </div>
      </section>

      {/* ── Тихий финал ─────────────────────────────────────────────────── */}
      <section className="journalCoda" aria-label="О проекте">
        <p lang="en" className="journalCodaQuote">“We do not rate films.<br />We read them.”</p>
        <p className="journalCodaNote">Киножурнал «Глубокие воды». Восемь минут честного разбора — лучше, чем сто слов про «шедевр».</p>
        <Link className="journalCodaLink" href="/methodology">О методологии и границах достоверности <span aria-hidden="true">→</span></Link>
      </section>
    </>
  );
}
