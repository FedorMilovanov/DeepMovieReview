import { ProfilePrint } from "@/components/movie/profile-print";
import { projectPeople } from "@/data/movie/people";
import { portraitIndex } from "@/data/movie/long-portraits";
import { studyHash } from "@/lib/movie/bookmark";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import type { Silhouette } from "@/lib/movie/silhouettes";

// The film and the standalone directory share both disclosure and addresses.
// Even the questions and the silhouettes can disclose events in the last act.
export function CharacterGallery({ slug, level, embedded = false }: {
  slug: string; level: SpoilerLevel; embedded?: boolean;
}) {
  const film = "/films/" + slug;
  const index = film + "/heroes";
  const cast = level === "FULL" ? projectPeople(slug, level, false)?.people : undefined;
  const essays = portraitIndex(slug);
  const used = new Set<Silhouette>();
  const entries = cast?.flatMap(({ id, name, portrait, essay }) => {
    if (!portrait) return [];
    const { views, question } = portrait.motive;
    const faces = used.has(views[0].figure) ? [views[1], views[0]] : views;
    used.add(faces[0].figure);
    const long = essays.find(item => item.character === id);
    const caption = (
      <span>
        <strong>{name}</strong>
        {question}
        <small>Два взгляда <span aria-hidden="true">↗</span></small>
      </span>
    );
    return [
      <div className="castEntry" key={id}>
        <a className="castVisit castRow" href={"/" + studyHash({ slug, person: id })} data-cinema="">
          <span className="castMedal" aria-hidden="true">
            {faces.map((v, i) => <ProfilePrint key={v.figure} shape={v.figure} second={i === 1} />)}
          </span>
          {caption}
        </a>
        <details className="castText">
          <summary className="castRow">
            <span className="castToggle" aria-hidden="true" />
            {caption}
          </summary>
          <p>{portrait.moment}</p>
          {views.map(v => <p key={v.figure}><b>{v.label}.</b> {v.reading}</p>)}
          <p>{portrait.reading}</p>
          <p>{portrait.caution}</p>
        </details>
        {long && essay && (
          <a className="castEssay" href={withSpoilerQuery(essay + "?from=" + (embedded ? "cast" : "index"), level)}>
            Большой портрет · {long.title}&nbsp;→
          </a>
        )}
      </div>,
    ];
  });
  return (
    <section className="sectionShell castGallery" id="movie-portraits" aria-labelledby="portraits-title">
      <div className="castMast">
        <h2 id="portraits-title" tabIndex={-1}>{embedded ? "Герои и поступки" : "Короткие портреты"}</h2>
        {embedded && <a href={withSpoilerQuery(index, level)}>К указателю героев ↗</a>}
      </div>
      {entries?.length ? (
        <>
          <p>Один поступок, два объяснения. Чьими глазами посмотреть на сцену?</p>
          <div className="castChoices">{entries}</div>
        </>
      ) : (
        <div className="castIntro">
          <p>У каждого героя — свой поступок и два взгляда на него. В портрете Трумана раскрывается финал.</p>
          <a href={withSpoilerQuery((embedded ? film : index) + "#movie-portraits", "FULL")}>
            {embedded ? "Открыть текст и портреты с финалом" : "Открыть портреты с финалом"} →
          </a>
        </div>
      )}
    </section>
  );
}
