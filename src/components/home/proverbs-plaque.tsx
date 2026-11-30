// The monumental bronze plaque of Proverbs 20:5 closes the homepage before the
// footer, sealing the image of light drawn out of deep water — the journal's
// motto (owner's production standard, issue #152 comment 7282149724 §1).
// Static by design: a plaque does not move.
export function ProverbsPlaque() {
  return (
    <section className="proverbsSection" aria-label="Притчи 20:5 — девиз журнала">
      <figure className="proverbsPlaque">
        <span className="proverbsRivet proverbsRivetTL" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetTR" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetBL" aria-hidden="true" />
        <span className="proverbsRivet proverbsRivetBR" aria-hidden="true" />
        <blockquote className="proverbsQuote">
          <p>Замыслы в сердце человека — <em>глубокая вода</em>, но человек разумный вычерпывает их.</p>
        </blockquote>
        <figcaption className="proverbsRef">Притчи 20:5</figcaption>
      </figure>
    </section>
  );
}
