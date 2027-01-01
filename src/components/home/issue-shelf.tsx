import Link from "next/link";

// A public editorial announcement has no route, film id, draft copy or
// publication date. Preview access continues to require the separate API.
export function IssueShelf({ announce, catalogue }: { announce: boolean; catalogue?: boolean }) {
  const Heading = catalogue ? "h2" : "h3";
  return (
    <div className="issueShelf">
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
}
