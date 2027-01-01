import Link from "next/link";

// A public editorial announcement has no route, film id, draft copy or
// publication date. Preview access continues to require the separate API.
export function IssueShelf({ announce, catalogue }: { announce: boolean; catalogue?: boolean }) {
  const Heading = catalogue ? "h2" : "h3";
  const stories = (
    <div className="issueShelf">
      {!catalogue && <Link href="/films/the-truman-show" className="shelfStory" prefetch={false}>
        <picture><img src="/og/truman-show-wide.jpg" alt="" loading="lazy" decoding="async" /></picture>
        <div>
          <small>Шоу Трумана · 1998</small>
          <Heading>Весь мир смотрит на Трумана</Heading>
          <p>Мы замечаем подвох раньше Трумана. Почему же нам так хочется, чтобы камеры ещё немного поработали?</p>
          <span>Читать статью ↗</span>
        </div>
      </Link>}
      <Link href="/films/the-truman-show/making" className="shelfStory" prefetch={false}>
        <picture><img src="/og/truman-making-wide.jpg" alt="" loading="lazy" decoding="async" /></picture>
        <div>
          <small>История создания</small>
          <Heading>Город, который уже был декорацией</Heading>
          <p>Почему для съёмок «Шоу Трумана» Питер Уир выбрал настоящий город? Заглянем за фасады Сисайда.</p>
          <span>Читать о съёмках ↗</span>
        </div>
      </Link>
      {announce && <article className="shelfStory nextStory">
        <picture><img src="/covers/cinematic-nocturnal-poster.webp" alt="" loading="lazy" decoding="async" /></picture>
        <div>
          <small>Готовим разбор</small>
          <Heading>«Форсаж» · 2001</Heading>
          <p>Гонку можно проиграть за секунду. А в какой момент полицейский под прикрытием становится другом человека, за которым следит?</p>
        </div>
      </article>}
    </div>
  );
  return catalogue ? stories : (
    <section className="articleShelf" tabIndex={-1} id="articles" aria-labelledby="articles-title">
      <h2 id="articles-title">Статьи о фильмах</h2>
      {stories}
    </section>
  );
}
