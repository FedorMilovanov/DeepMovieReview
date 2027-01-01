import { illustrationView } from "@/data/film-illustrations";
import { portraitIndex } from "@/data/movie/long-portraits";
import { publication } from "@/data/movie/project";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import styles from "./portrait.module.css";

export function Cover({ item, lazy = false }: { item: { illustration: string }; lazy?: boolean }) {
  const view = illustrationView(item.illustration);
  if (!view) return null;
  const sizes = "(max-width: 760px) 100vw, (max-width: 1440px) 53vw, 780px";
  return (
    <picture className={styles.art}>
      {view.sources.map(source => <source key={source.type} {...source} sizes={sizes} />)}
      <img src={view.src} srcSet={view.srcSet} sizes={sizes} width={view.width} height={view.height}
        alt={view.alt}
        loading={lazy ? "lazy" : "eager"} decoding="async" />
    </picture>
  );
}

export function PortraitFeature({ slug, index = false, level = "NONE" }: {
  slug: string; index?: boolean; level?: SpoilerLevel;
}) {
  const items = portraitIndex(slug);
  if (!items.length) return null;
  const Heading = index ? "h1" : "h2";
  return (
    <section className={styles.shelf} data-index={index} id="heroes" tabIndex={-1} aria-labelledby="portraits-heading">
      <div className={styles.bar}>
        <Heading id="portraits-heading">Герои и поступки</Heading>
        {index ? (
          <nav className={styles.routes} aria-label={publication().title}>
            <a href={withSpoilerQuery(`/films/${slug}`, level)}>Статья о фильме</a>
            <a href={`/films/${slug}/watch`}>Разбор по сценам</a>
          </nav>
        ) : <a href={`/films/${slug}/heroes`}>Указатель героев →</a>}
      </div>
      <div className={styles.covers}>
        {items.map(item => (
          <a className={styles.feature} key={item.person}
            href={withSpoilerQuery(`/films/${slug}/heroes/${item.person}`, level)}>
            <Cover item={item} lazy={!index} />
            <div className={styles.copy}>
              <div className={styles.byline}>{publication().title} · Большой портрет</div>
              <strong>{item.name}</strong>
              <p>{index ? item.title : item.question}</p>
              <span>Читать портрет <span aria-hidden="true">→</span></span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
