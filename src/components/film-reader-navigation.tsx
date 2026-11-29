import { SpoilerLevelControl } from "@/components/spoiler-level-control";
import type { SpoilerLevel } from "@/lib/spoilers";
import styles from "./film-reader-navigation.module.css";

type FilmReaderNavigationProps = {
  pathname: string;
  level: SpoilerLevel;
  hiddenModuleCount: number;
  links: Array<{ href: string; label: string }>;
};

export function FilmReaderNavigation({ pathname, level, hiddenModuleCount, links }: FilmReaderNavigationProps) {
  return (
    <div className={`sectionShell ${styles.shell}`}>
      <section className={styles.spoilers} aria-labelledby="spoiler-title">
        <div>
          <span className={styles.eyebrow}>Вы управляете глубиной</span>
          <h2 id="spoiler-title">Сначала — без спойлеров?</h2>
          <p>{level === "NONE" ? "Начальный уровень не раскрывает поздние события. Углубляйтесь, когда будете готовы." : "Показаны материалы выбранного уровня. Снижение уровня заново отфильтрует содержимое."}</p>
          {hiddenModuleCount > 0 ? <p className={styles.omission}>Скрыто целых модулей: {hiddenModuleCount}. Защищённые фрагменты внутри остальных также отфильтрованы.</p> : null}
        </div>
        <SpoilerLevelControl pathname={pathname} current={level} />
      </section>
      <nav className={styles.routes} aria-label="Навигация по досье фильма">
        <span>Внутри досье</span>
        {links.map((link) => <a key={link.href} href={link.href}>{link.label} <span aria-hidden="true">↗</span></a>)}
      </nav>
    </div>
  );
}
