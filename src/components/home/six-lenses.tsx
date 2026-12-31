import Link from "next/link";
import Image from "next/image";
import type { CoverReelEntry } from "@/data/cover-reel";
import { sixLenses } from "@/data/six-lenses";
import { ProverbsAside } from "./proverbs-plaque";
import { LensQuestion } from "./lens-question";
import { LivingFrame } from "@/components/living-frame";
import { accessibleImageAlt } from "@/lib/presentation-labels";

const judgmentChain = [
  "Наблюдение",
  "Тезис",
  "Доказательства",
  "Контрдоказательства",
  "Уверенность",
  "Норма",
  "Синтез",
];

// A close reading of the journal illustration, never a claim about a shot
// in the film. The six method questions retain their canonical order.
const examples: Record<string, string> = {
  STORY:
    "Закройте рукой верхний край рисунка. Человек идёт на работу. Верните в поле зрения прожектор. Теперь у этой прогулки есть тайна.",
  PEOPLE:
    "По походке человека с портфелем мы угадываем цель. О чём он думает, нам пока неизвестно. Где кончается наблюдение и начинается наша догадка?",
  RELATIONSHIPS:
    "В окнах не видно людей. И всё же, глядя на эти дома, мы легко воображаем соседей. Кому из них человек с портфелем доверил бы свою тайну?",
  IDEAS:
    "Дорога уходит за поворот. Художник оставляет нам возможность представить, что там целый мир. А что, если за поворотом ничего нет?",
  "MORAL WORLD":
    "Глядя со стороны, мы замечаем больше, чем прохожий. Даёт ли это нам право и дальше наблюдать за ним без его ведома?",
  CRAFT:
    "Проследите взглядом за чёрным кабелем. Он провисает между лампами. В какой момент утреннее небо превращается в потолок студии?",
};
export function SixLenses({ film }: { film?: CoverReelEntry }) {
  const art = film?.featuredArt;
  const sizes = "(max-width:760px) 140vw, (max-width:1600px) 70vw, 1200px";
  return (
    <section className="sixLenses" aria-labelledby="six-lenses-title">
      <div className="sixLensesInner">
        <div className="sixLensesMain">
          <div className="sectionIndex">Как мы смотрим кино</div>
          <h2 id="six-lenses-title" className="sixLensesTitle">
            Один фильм. <em>Шесть линз.</em>
          </h2>
          <p className="sixLensesIntro">
            {art
              ? "Разберём «" +
                film.title +
                "». Откройте вопрос и посмотрите, какая деталь меняет смысл рисунка."
              : "Шесть вопросов к каждому фильму."}
          </p>
        </div>
        <div className="lensWorkshop">
          {art && (
            <div className="lensStreet">
              <div className="lensPlate">
                <LivingFrame
                  art={art.src}
                  alt={accessibleImageAlt(art.alt)}
                  sizes={sizes}
                  className="lensStreetFrame"
                  tilt={false}
                  parallax={false}
                  objectPosition="50% 50%"
                />
                <div className="lensGlass" aria-hidden="true">
                  <Image src={art.src} alt="" fill sizes={sizes} />
                </div>
              </div>
              <p>Редакционная иллюстрация к фильму «{film.title}»</p>
            </div>
          )}
          <ol className="sixLensesGrid">
            {sixLenses.map((lens) => (
              <li className="sixLensCard" key={lens.code} data-optic={lens.number}>
                <LensQuestion>
                  <summary>
                    <span className="sixLensNumber" aria-hidden="true">
                      {lens.number}
                    </span>
                    <span className="sixLensTitle">{lens.title}</span>
                    <span className="sixLensQuestion">{lens.question}</span>
                  </summary>
                  <p className="sixLensSummary">{art ? examples[lens.code] : lens.summary}</p>
                </LensQuestion>
              </li>
            ))}
          </ol>
        </div>
        <div className="judgment">
          <ProverbsAside />
          <div className="methodChain">
            <h3 className="methodChainLabel">Как строится суждение</h3>
            <ol className="methodChainSteps">
              {judgmentChain.map((step) => (
                <li key={step} className="methodChainStep">
                  {step}
                </li>
              ))}
            </ol>
            <Link className="methodChainLink" href="/methodology">
              Читать о методе <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
