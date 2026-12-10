import type { Metadata } from "next";
import { getMainCover } from "@/data/observatory-artwork";
import { siteIndexingEnabled } from "@/lib/site-indexing";

// The root layout computes `robots` inside `export const metadata`: per request
// for a dynamic route, once per BUILD for a prerendered one. This page draws the
// same cover art and reads no switch, so it used to be prerendered — and served
// the build's `noindex` forever, while a runtime DMR_SITE_INDEXING_ENABLED=true
// opened robots.txt and listed this page in sitemap.xml. The sitemap invited
// crawlers to a page telling them to stay away. Measured on one build: open
// /robots.txt + sitemap including /methodology, page still noindex.
//
// `force-dynamic` alone is not the fix: this route states its own robots, so a
// hard `index: true` would let a deliberately closed deployment self-advertise.
// The answer has to come from the same switch, read per request.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return {
    title: "Методология",
    description:
      "Как Caustics разделяют мастерство фильма, историю, психологию, отношения, нарративный смысл, моральный анализ и библейский синтез.",
    alternates: { canonical: "/methodology" },
    robots: siteIndexingEnabled()
      ? { index: true, follow: true }
      : { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}

const lenses = [
  ["История", "Завязка, структура сюжета, причинность, повороты, развязка — и как финал переосмысляет всю историю."],
  ["Люди", "Желания и страхи персонажей, противоречия, психологическая достоверность, становление и роль в аргументе фильма."],
  ["Отношения", "Доверие, правдивость, власть, границы, ответственность, верность, конфликт, прощение и восстановление."],
  ["Семья и юность", "Родители, взрослые примеры, власть, давление сверстников, бунт и самостоятельность, взросление и последствия."],
  ["Идеи и смысл", "Темы, нарративные вопросы, явные тезисы, мировоззренческие допущения, контрдоказательства и уверенность."],
  ["Нарративное разрешение", "Что история осуждает, делает дорогостоящим, ставит под вопрос, оставляет без осмысления, нормализует, вознаграждает или прославляет."],
  ["Форма и мастерство", "Как камера, монтаж, музыка, актёрская игра, жанр, юмор и точка зрения формируют давление эмпатии и подражания."],
  ["Моральная форенсика", "Действия, мотивы, знание, свобода, давление, ответственность, последствия, раскаяние и искупительное движение."],
  ["Библейский взгляд", "Основанные на Писании принципы, применение к конкретной сцене и итоговый синтез — прежде всего прозой."],
] as const;

const axioms = [
  ["Показ ≠ одобрение", "Изображение зла само по себе не означает, что фильм это зло одобряет."],
  ["Объяснение ≠ оправдание", "Понять, почему человек действует именно так, — не значит автоматически простить действие."],
  ["Изображение ≠ предписание", "Показать семью, отношения или социальный паттерн — не значит предписать их как образец."],
  ["Тяжесть ≠ качество", "Фильм может изображать тяжелейшее зло и оставаться художественно состоятельным и морально внятным о том, что изображает."],
  ["Редакция ≠ толпа", "Редакционные выводы и будущие зрительские оценки остаются разными наборами данных."],
  ["Популярность ≠ авторитет", "Мнение сообщества может описывать восприятие; оно не определяет библейскую истину."],
] as const;

const permissionStates = [
  "Осуждается",
  "Ценой",
  "Под вопросом",
  "Без осмысления",
  "Нормализуется",
  "Вознаграждается",
  "Прославляется",
  "Неоднозначно",
] as const;

const evidenceSteps = [
  ["Наблюдение", "Что фактически происходит на экране?"],
  ["Тезис", "Какую интерпретацию мы предлагаем?"],
  ["Доказательства", "Какие сцены, выборы, реакции или формальные приёмы её поддерживают?"],
  ["Контрдоказательства", "Что в фильме осложняет предпочитаемое нами прочтение?"],
  ["Уверенность", "Насколько сильно можно утверждать интерпретацию?"],
  ["Норма", "Какой библейский принцип действительно релевантен — и на каком уровне уверенности?"],
  ["Синтез", "Каков итоговый вывод прозой, без сведения фильма к одной цифре?"],
] as const;

const versioning = [
  ["Рубрики", "Версонируются, а не переписываются незаметно."],
  ["Разборы фильмов", "Тезисы и моральные события сохраняют историю правок."],
  ["Аудитория", "Никогда не сливается с редакционной позицией."],
  ["Неопределённость", "Уверенность и спорные применения остаются видимыми."],
] as const;

export default function MethodologyPage() {
  return (
    <>
      <section className="sectionShell methodologyHero" aria-labelledby="methodology-title">
        <div className="sectionIndex">Методология / рабочая основа</div>
        <h1 id="methodology-title">Сначала понять фильм. Потом судить по доказательствам.</h1>
        <p className="sectionIntro">
          Caustics — не счётчик грехов и не один моральный балл. Метод разделяет: чем фильм является, что он
          изображает, как он подаёт изображённое, что его герои знают и выбирают — и как всё это следует оценить в
          итоге.
        </p>
        <p className="fixtureNotice">
          Публичная методология продолжает калиброваться. Текущие определения — открытая рабочая основа; они будут
          получать новые версии по мере того, как разборы реальных фильмов вскроют слабые места.
        </p>
      </section>

      {/* РЕД.49: the Arch cover left the homepage (Depth is the one start
          screen) and found a home here — a gateway plate opening the method.
          Static on purpose: this is a reading page, the image sets the tone
          without competing with the text. It is a drawn illustration, not a
          film still; the caption says so. */}
      <section className="sectionShell methodologyArch" aria-label="Арка — вход в метод">
        <figure className="methodologyArchPlate">
          <picture><img src={getMainCover().poster} alt="" width={1280} height={720} loading="lazy" decoding="async" /></picture>
          <figcaption>Арка — вход в метод. Рисунок: свет проходит сквозь форму, прежде чем стать смыслом.</figcaption>
        </figure>
      </section>

      <section className="sectionShell sectionRule" aria-labelledby="axioms-title">
        <div className="sectionIndex">01 / Интерпретационные аксиомы</div>
        <h2 id="axioms-title">Не сводить разные вопросы к одному вердикту.</h2>
        <div className="methodologyAxioms">
          {axioms.map(([title, copy]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sectionShell sectionRule" aria-labelledby="lenses-method-title">
        <div className="sectionIndex">02 / Линзы целого фильма</div>
        <h2 id="lenses-method-title">Моральный слой глубок, потому что слой фильма — первичен.</h2>
        <div className="methodologyLensList">
          {lenses.map(([title, copy], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
        {/* РЕД.54 / docs/118 §4: the position lives here once — a short paragraph,
            the three questions under it, and the ordinary-scope rule as an
            editor-facing frame. No verse, no banner, no defensive caveats. */}
        <div className="methodologyBiblical">
          <h3>Библейский взгляд</h3>
          <p className="methodologyBiblicalText">
            Мы не скрываем библейскую оценку. Смотрим, что фильм говорит о человеке и что
            называет добром и злом, и судим по Писанию, а не по настроению. Принцип называем
            прямо, показываем его на конкретной сцене, а двусмысленное называем двусмысленным,
            не выбирая удобное прочтение. Оценка требует не громкости, а внимания: сначала то,
            что видно в кадре, потом суждение.
          </p>
          <ol className="methodologyBiblicalQuestions">
            <li>Что фильм называет добром и злом — и держится ли это различение до конца?</li>
            <li>Кого он щадит, а кого делает виновным — не подменяет ли жалость суд?</li>
            <li>Что он оставляет зрителю: вопрос, оправдание или привычку?</li>
          </ol>
          <p className="methodologyBiblicalScope">
            Рамка для редакторов: обычное входит в разбор наравне с крайним — нормализованное,
            социально бесконфликтное поведение проходит те же семь шагов, что и открытое зло.
          </p>
        </div>
      </section>

      <section className="sectionShell sectionRule methodologyEvidence" aria-labelledby="evidence-title">
        <div>
          <div className="sectionIndex">03 / Цепочка доказательств</div>
          <h2 id="evidence-title">Тезисы должны прослеживаться до сцен.</h2>
        </div>
        <ol>
          {evidenceSteps.map(([label, copy]) => (
            <li key={label}><span>{label}</span><p>{copy}</p></li>
          ))}
        </ol>
      </section>

      <section className="sectionShell sectionRule methodologyPermission" aria-labelledby="permission-method-title">
        <div className="sectionIndex">04 / Нарративное разрешение</div>
        <h2 id="permission-method-title">«Не осуждено» — не значит «прославляется».</h2>
        <div className="permissionScale" role="list" aria-label="Состояния нарративного разрешения">
          {permissionStates.map((state) => <span key={state} role="listitem">{state}</span>)}
        </div>
        <p className="sectionIntro">
          Это категориальные прочтения нарративной трактовки фильма, а не красно-зелёный моральный метр. Доказательства
          и контрдоказательства остаются обязательными.
        </p>
      </section>

      <section className="sectionShell sectionRule methodologyVersion" aria-labelledby="version-title">
        <div className="sectionIndex">05 / Версионирование и исправление</div>
        <h2 id="version-title">Метод должен быть исправляемым.</h2>
        <div className="meaningGrid">
          {versioning.map(([label, copy]) => (
            <div key={label}><span>{label}</span><strong>{copy}</strong></div>
          ))}
        </div>
      </section>
    </>
  );
}
