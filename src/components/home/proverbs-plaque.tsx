// РЕД.52: the owner asked to drop the verse for now («пока ничего не подходит»)
// and keep just the heading and a plain note. The note also widens the scope: we
// look not only in hard situations but in ordinary ones — sometimes obvious
// things need a biblical assessment few people see, and habitual public
// non-biblical sinful behaviour is analysed too. No plaque and no verse: a quiet
// monochrome side note in the same voice as the method board.
export function ProverbsAside() {
  return (
    <aside className="proverbsAside" aria-labelledby="proverbs-aside-title">
      <h3 id="proverbs-aside-title" className="proverbsAsideTitle">Библейский взгляд</h3>
      <p className="proverbsAsideWhy">
        Мы не просто ставим оценки. Мы пробуем дать библейскую оценку происходящему:
        смотреть глубже кадра, искать ответ и судить по тому, что скрыто под водой,
        а не по наружности.
      </p>
      <p className="proverbsAsideWhy">
        Смотрим не только в сложных ситуациях, но и в обычных: иногда очевидные вещи
        требуют библейской оценки, которую мало кто видит. Привычные публичные
        небиблейские греховные поведения мы тоже анализируем.
      </p>
    </aside>
  );
}
