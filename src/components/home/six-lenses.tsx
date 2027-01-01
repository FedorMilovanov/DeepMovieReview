import Link from "next/link";
import Image from "next/image";
import { sixLenses } from "@/data/six-lenses";
import { ProverbsAside } from "./proverbs-plaque";
import { LensQuestion } from "./lens-question";
import { LivingFrame } from "@/components/living-frame";

const judgmentChain = [
  "Замечаем деталь",
  "Предлагаем объяснение",
  "Ищем подтверждения",
  "Проверяем возражения",
  "Уточняем, в чём уверены",
  "Сверяем с Писанием",
  "Делаем вывод",
];

// A fictional scene shared by all six questions. The illustration belongs to
// the journal and makes no claim about the films in the current selection.
const examples: Record<string, { question: string; reading: string }> = {
  STORY: {
    question: "Это встреча или прощание?",
    reading: "Дверь приоткрыта. Кто-то только что вошёл? Или один из двоих уже собрался уходить? Следующий шаг изменит смысл этой паузы.",
  },
  PEOPLE: {
    question: "Чего он ждёт?",
    reading: "Человек слева смотрит на того, кто напротив. Возможно, он ждёт ответа и боится его услышать. Силуэт скрывает выражение лица. Мы можем только догадываться.",
  },
  RELATIONSHIPS: {
    question: "Как далеко они друг от друга?",
    reading: "Между ними несколько шагов. Для прощания это близко или далеко? А если они встретились после долгой разлуки?",
  },
  IDEAS: {
    question: "Что обещает открытая дверь?",
    reading: "Полоску света легко принять за обещание свободы. Но что, если за дверью опаснее, чем в комнате?",
  },
  "MORAL WORLD": {
    question: "Где просьба превращается в давление?",
    reading: "Допустим, один просит другого остаться. Что он сделает, если услышит отказ? Уважение к чужому решению станет видно в следующем поступке.",
  },
  CRAFT: {
    question: "Куда нас ведёт свет?",
    reading: "Свет ведёт взгляд от двери к ногам человека справа. Если бы освещено было его лицо, за чем бы вы следили в первую очередь?",
  },
};
export function SixLenses({ illustration }: { illustration: { src: string; alt: string } }) {
  const sizes = "(max-width:760px) 140vw, (max-width:1600px) 70vw, 1200px";
  return (
    <section className="sixLenses" aria-labelledby="six-lenses-title">
      <div className="sixLensesInner">
        <div className="sixLensesMain">
          <div className="sectionIndex">Как мы смотрим кино</div>
          <h2 id="six-lenses-title" className="sixLensesTitle">
            Одна сцена. <em>Шесть линз.</em>
          </h2>
          <p className="sixLensesIntro">
            Двое замерли у двери. Что между ними произошло? Выберите вопрос, чтобы рассмотреть одну деталь этой сцены.
          </p>
        </div>
        <div className="lensWorkshop">
            <div className="lensStreet">
              <div className="lensPlate">
                <LivingFrame
                  art={illustration.src}
                  alt={illustration.alt}
                  sizes={sizes}
                  className="lensStreetFrame"
                  tilt={false}
                  parallax={false}
                  objectPosition="50% 50%"
                />
                <div className="lensGlass" aria-hidden="true">
                  <Image src={illustration.src} alt="" fill sizes={sizes} />
                </div>
              </div>
              <p>«У двери» · Сцена придумана для журнала</p>
            </div>
          <ol className="sixLensesGrid">
            {sixLenses.map((lens) => (
              <li className="sixLensCard" key={lens.code} data-optic={lens.number}>
                <LensQuestion>
                  <summary>
                    <span className="sixLensNumber" aria-hidden="true">
                      {lens.number}
                    </span>
                    <span className="sixLensTitle">{lens.title}</span>
                    <span className="sixLensQuestion">{examples[lens.code].question}</span>
                  </summary>
                  <p className="sixLensSummary">{examples[lens.code].reading}</p>
                </LensQuestion>
              </li>
            ))}
          </ol>
        </div>
        <div className="judgment">
          <ProverbsAside />
          <div className="methodChain">
            <h3 className="methodChainLabel">Как мы проверяем выводы</h3>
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
