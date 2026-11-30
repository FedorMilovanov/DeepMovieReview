// РЕД.49: the owner asked that Proverbs not stand as a full-width monument on
// the showcase. It moves to the side of the method block, with a plain-language
// note explaining WHY Scripture is here: we do not merely rate films — in hard
// situations we try to give a biblical assessment, find an answer, think from a
// biblical point of view, and draw out what lies beneath the surface («под
// водой»). The bronze plaque is kept, but compact — a motto, not a billboard.
export function ProverbsAside() {
  return (
    <aside className="proverbsAside" aria-labelledby="proverbs-aside-title">
      <h3 id="proverbs-aside-title" className="proverbsAsideTitle">Библейский взгляд</h3>
      <p className="proverbsAsideWhy">
        Мы не просто ставим оценки. В сложных ситуациях мы пробуем дать
        библейскую оценку происходящему: найти ответ, подумать с библейской
        точки зрения — и вычерпнуть то, что скрыто под водой.
      </p>
      <figure className="proverbsMini">
        <span className="proverbsRivet proverbsRivetTL" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetTR" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetBL" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetBR" aria-hidden="true" />
        <blockquote className="proverbsQuote">
          <p>Замыслы в сердце человека — <em>глубокая вода</em>, но человек разумный вычерпывает их.</p>
        </blockquote>
        <figcaption className="proverbsRef">Притчи 20:5</figcaption>
      </figure>
    </aside>
  );
}
