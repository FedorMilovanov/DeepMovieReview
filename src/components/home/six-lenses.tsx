import Link from "next/link";
import { sixLenses } from "@/data/six-lenses";
import { ProverbsAside } from "@/components/home/proverbs-plaque";

// РЕД.49: the method block keeps the owner's epic black-and-white instrument
// style — condensed uppercase display titles over a sharp 1px table grid, the
// same voice as the original «Выберите, с чего начать» paths board. The six
// lenses are informational, not interactive. To the side, the Proverbs note
// explains the biblical lens quietly instead of a full-width monument.
export function SixLenses() {
  return (
    <section className="sixLenses" aria-labelledby="six-lenses-title">
      <div className="sixLensesInner">
        <div className="sixLensesMain">
          <div className="sectionIndex">Журнал / Метод</div>
          <h2 id="six-lenses-title" className="sixLensesTitle">Один фильм. <em>Шесть линз.</em></h2>
          <p className="sixLensesIntro">
            Каждый разбор CAUSTICS проходит через шесть линз — от истории к форме.
            Они собирают свет сцены в одну картину смысла, прежде чем будет вынесен вердикт.
          </p>
          <ol className="sixLensesGrid">
            {sixLenses.map((lens) => (
              <li key={lens.code} className="sixLensCard">
                <span className="sixLensNumber" aria-hidden="true">{lens.number}</span>
                <span className="sixLensCode">{lens.code}</span>
                <h3 className="sixLensTitle">{lens.title}</h3>
                <p className="sixLensQuestion">{lens.question}</p>
                <p className="sixLensSummary">{lens.summary}</p>
              </li>
            ))}
          </ol>
          <p className="sixLensesApply">
            Метод в действии — исследование № 1 «День 10 909»:
            <Link className="sixLensesLink" href="/films/the-truman-show#scene-truman-sc-day-10909">
              «Шоу Трумана»
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5" /></svg>
            </Link>
          </p>
        </div>
        <ProverbsAside />
      </div>
    </section>
  );
}
