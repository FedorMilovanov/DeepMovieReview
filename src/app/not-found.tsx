import Link from "next/link";

// No metadata export here on purpose. Next emits `noindex` for the not-found
// boundary itself; adding our own produced two robots tags on the same page.
// The root layout no longer forces "index, follow" (see layout.tsx), so a 404
// is left with exactly the directive Next intends.

export default function NotFound() {
  return (
    <section className="sectionShell filmPageHero">
      <div className="sectionIndex">404 / Не найдено</div>
      <h1>В этом кадре пусто.</h1>
      <p className="sectionIntro">Запрошенная страница не существует или недоступна.</p>
      <div className="heroActions">
        <Link className="buttonPrimary" href="/">На главную</Link>
        <Link className="buttonGhost" href="/films">Фильмы</Link>
      </div>
    </section>
  );
}
