import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleCinema } from "@/components/film-article/article-cinema";
import { ReadingOutline } from "@/components/film-article/reading-outline";
import { HashTarget } from "@/components/hash-target";
import { Cover } from "@/components/portraits/feature";
import styles from "@/components/portraits/portrait.module.css";
import { ChapterLink } from "@/components/scripture-text";
import { portraitReading } from "@/data/movie/long-portraits";
import { publication } from "@/data/movie/project";
import { studyHash } from "@/lib/movie/bookmark";
import { readingOutlineHandoverScript } from "@/lib/reading-outline-handover";
import { parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

type Props = {
  params: Promise<{ slug: string; person: string }>;
  searchParams: Promise<{ spoilers?: string | string[]; from?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, person } = await params;
  const item = portraitReading(slug, person, "NONE");
  if (!item) return {};
  return {
    title: `${item.name} · ${publication().title} · Герои и поступки`,
    description: item.question,
    alternates: { canonical: `/films/${slug}/heroes/${person}` },
    robots: { index: false, follow: false },
  };
}

export default async function PortraitPage({ params, searchParams }: Props) {
  const { slug, person } = await params;
  const query = await searchParams;
  const level = parseSpoilerLevel(query.spoilers);
  const item = portraitReading(slug, person, level);
  if (!item) notFound();
  const book = publication();
  const film = `/films/${slug}`;
  const index = film + "/heroes";
  const fromArticle = query.from === "article" && !item.next;
  const fromCast = query.from === "cast" && level === "FULL";
  const fromIndex = query.from === "index" && level === "FULL";
  const back = withSpoilerQuery(fromArticle ? film + "#" + item.anchor
    : fromCast || fromIndex ? (fromIndex ? index : film) + "#movie-portraits" : film, level);
  const returnLabel = fromArticle ? item.returnLabel : fromCast || fromIndex ? "К портретам" : undefined;
  const sections = item.chapters.map(({ id, heading }, i) => ({ id, heading, number: i + 1 }));
  return (
    <article className={`articleShell ${styles.essay}`}>
      <script id="reading-outline-handover" dangerouslySetInnerHTML={{ __html: readingOutlineHandoverScript }} />
      <HashTarget />
      <nav className={styles.bar} aria-label="В этом фильме">
        <a href={back}>← {returnLabel ?? book.title}</a>
        <a href={withSpoilerQuery(index, level)}>Герои и поступки</a>
      </nav>
      <header className={styles.feature}>
        <Cover item={item} />
        <div className={styles.copy}>
          <div className={styles.byline}>{item.name} · {book.title}</div>
          <h1>{item.title}</h1>
          <p>{item.lead}</p>
        </div>
      </header>
      <ReadingOutline sections={sections} />
      {item.chapters.map(({ id, heading, paragraphs }) => (
        <section key={id} id={id} aria-labelledby={id + "-title"} className={`articleSection ${styles.chapter}`}>
          <div className="articleBody">
            <h2 tabIndex={-1} id={id + "-title"}>{heading}</h2>
            {paragraphs.map((block, i) => {
              const anchor = id + "-" + (i + 1);
              if (typeof block === "string") {
                return <p className="articleParagraph" key={anchor} id={anchor}>{block}</p>;
              }
              if ("pull" in block) return <p className={styles.pull} key={anchor} id={anchor}>{block.pull}</p>;
              if ("reference" in block) return (
                <p className="articleParagraph" key={anchor} id={anchor}>
                  {block.text} <ChapterLink reference={block.reference} />
                </p>
              );
              const href = "/" + studyHash({
                slug, key: block.key ?? "friend", moment: block.meeting, side: block.side ?? 0,
              });
              return (
                <a className={styles.visit} key={anchor} id={anchor} href={href} data-cinema="">
                  <span>{block.label}</span><small>К сцене <span aria-hidden="true">↗</span></small>
                </a>
              );
            })}
          </div>
        </section>
      ))}
      <footer className={styles.end} id="continue">
        {item.next && <>
          <p>{item.warning}</p>
          <a className={styles.next} href={withSpoilerQuery(index + "/" + person + "#" + item.next.id, item.next.level)}>
            {item.next.level === "ENDING" ? "Читать с финалом" : "Продолжить со спойлерами"} →
          </a>
        </>}
        <a href={back}>← {returnLabel ?? "К статье о фильме"}</a>
      </footer>
      {item.chapters.some(ch => ch.paragraphs.some(b => typeof b !== "string" && "meeting" in b)) &&
        <ArticleCinema book={book} level={level} />}
    </article>
  );
}
