import type { Metadata } from "next";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { JournalLead } from "@/components/home/journal-lead";
import { FilmIndexFilter } from "@/components/film-index-filter";
import { getObservatoryArtwork } from "@/data/observatory-artwork";
import { filmPackages, getFilmSessionDefinition } from "@/data/film-registry";
import { projectFilmIndex } from "@/lib/film-index";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const films = projectFilmIndex(filmPackages);
  const [lead, ...rest] = films;
  const session = lead ? getFilmSessionDefinition(lead.slug) : undefined;
  return (
    <>
      <ObservatoryHero artwork={getObservatoryArtwork()} />
      <section id="films" tabIndex={-1} className="sectionShell journalFilms" aria-labelledby="journal-films-title">
        <div className="sectionIndex">Журнал / Выпуски</div>
        <h2 id="journal-films-title">{lead ? "Выпуск в этом номере." : "Выберите фильм."}</h2>
        <p className="sectionIntro">Каждый разбор начинается с истории и ведёт к её смыслу. Сюжет раскрывается постепенно, по вашему выбору.</p>
        {lead ? (
          <JournalLead
            film={lead}
            session={session ? {
              href: `/films/${lead.slug}/session`,
              number: session.number,
              title: session.title,
            } : undefined}
            showIndexNote={rest.length === 0}
          />
        ) : (
          <p className="fixtureNotice">Первый выпуск готовится. Здесь появятся опубликованные разборы.</p>
        )}
        {rest.length ? <FilmIndexFilter films={rest} /> : null}
      </section>
    </>
  );
}
