// РЕД.51: the owner found the bronze plaque off-system and the old quote both
// non-Synodal («Замыслы… глубокая вода» is the modern translation, not the
// Synodal «Помыслы… глубокие воды») and no longer fitting. The biblical note now
// reads as a seventh cell of the SAME black-and-white instrument board as the six
// lenses — 1px stroke, sharp corners, canvas ground, Oswald/meta voice, no gold
// and no rivets. The verse is the Synodal Proverbs 20:27, «the Lord's lamp
// searching the depths of the heart»: it ties the brand's light (caustics) and
// depth (deep water) to the method of testing what lies beneath the frame rather
// than judging by appearance.
export function ProverbsAside() {
  return (
    <aside className="proverbsAside" aria-labelledby="proverbs-aside-title">
      <h3 id="proverbs-aside-title" className="proverbsAsideTitle">Библейский взгляд</h3>
      <p className="proverbsAsideWhy">
        Мы не просто ставим оценки. В сложных ситуациях мы пробуем дать библейскую
        оценку происходящему: смотреть глубже кадра, искать ответ и судить по тому,
        что скрыто под водой, а не по наружности.
      </p>
      <figure className="proverbsCell">
        <span className="proverbsCellCode" aria-hidden="true">СВЕТ · ГЛУБИНА</span>
        <blockquote className="proverbsQuote">
          <p>Светильник Господень — дух человека, испытывающий все <em>глубины сердца</em>.</p>
        </blockquote>
        <figcaption className="proverbsRef">Притчи 20:27</figcaption>
      </figure>
    </aside>
  );
}
