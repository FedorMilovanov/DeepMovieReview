import Link from "next/link";
import type { Metadata } from "next";

// A 404 must never be indexed, and the root layout's robots directive is
// "index, follow" whenever indexing is enabled. Emitting both produced two
// contradicting robots tags on the same page, in an order that varied between
// loads; whichever a crawler read first won.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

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
