// РЕД.54: the owner replaced the defensive note with a position. The two struck
// phrases («если разбирать нечего» and «обычные вещи требуют чаще, чем тяжёлые»)
// both argued with an imaginary critic before engaging the film. The note now
// states what we do, plainly: we do not hide the biblical assessment; we judge by
// Scripture, not mood; we name the principle, show it on a scene, and leave the
// ambiguous ambiguous. Wisdom is shown by the order of judgment (what is visible
// in the frame first, then the verdict), not declared. No verse, no plaque.
//
// РЕД.54 polish: the note is anchored into the board's own meta voice with a
// «Журнал / Позиция» index — the sibling of the board's «Журнал / Метод». The
// lenses + chain say HOW we examine (the method); this panel says WHAT we stand
// on (the position). Same hairline-prefixed kicker, monochrome, no plaque.
export function ProverbsAside() {
  return (
    <aside className="proverbsAside" aria-labelledby="proverbs-aside-title">
      <div className="proverbsAsideHead">
        <div className="sectionIndex proverbsAsideIndex">Журнал / Позиция</div>
        <h3 id="proverbs-aside-title" className="proverbsAsideTitle">Библейский взгляд</h3>
      </div>
      <p className="proverbsAsideWhy">
        Мы не скрываем библейскую оценку. Смотрим, что фильм говорит о человеке и что
        называет добром и злом, и судим по Писанию, а не по настроению.
      </p>
      <p className="proverbsAsideWhy">
        Принцип называем прямо, показываем его на конкретной сцене, а двусмысленное
        называем двусмысленным, не выбирая удобное прочтение.
      </p>
      <p className="proverbsAsideWhy">
        Оценка требует не громкости, а внимания: сначала то, что видно в кадре, потом
        суждение.
      </p>
    </aside>
  );
}
