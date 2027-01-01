import { portraitIndex } from "@/data/movie/long-portraits";
import { ArticleCinema } from "./article-cinema";
import { CharacterGallery } from "@/components/portraits/directory";
import { BridgeMeeting, SceneInvitation } from "./scene-invitation";
import { hasScreening, publication } from "@/data/movie/project";
import { Conversation } from "./conversation";
import { ReadingNote } from "./reading-note";
import { ScriptureText } from "@/components/scripture-text";
import { Fragment, type ReactNode } from "react";
import type { ProductionSource } from "@/lib/production-dossier";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { ReadingOutline } from "./reading-outline";
import { DiveEntry } from "./dive-entry";
import { StudyEntry } from "@/components/film-study/study-entry";
import { SessionInvitation, type SessionInvite } from "@/components/film-session/session-invitation";
import { ArticleTable } from "./article-table";
import { ClaimLedgerNote } from "@/components/claim-ledger-note";
import { ArticleContextSources } from "./article-context-sources";
import { ArticleCorrectionTable } from "./article-correction-table";
import Link from "next/link";
import type {
  ArticleBlock,
  ArticleSection,
  ArticleMeasurementRef,
  EvidenceRecord,
  FilmArticle,
  FinalSynthesisModule,
} from "@/lib/film-package";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { illustrationView } from "@/data/film-illustrations";
import { accessibleImageAlt } from "@/lib/presentation-labels";
import type { ArticleMeasurementView, ArticleProjection } from "@/lib/film-article";
import { articleReadingMinutes } from "@/lib/film-article";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";

type ArticleViewProps = {
  article: FilmArticle;
  /** Route slug of the film this article belongs to. */
  filmSlug: string;
  /**
   * The film's own title, for the middle crumb. The article data carries a
   * kicker ("Разбор / залоченное издание") and never the film title, so the
   * page passes it in rather than the trail guessing from prose.
   */
  filmTitle: string;
  projection: ArticleProjection;
  synthesis?: FinalSynthesisModule;
  spoilerLevel: SpoilerLevel;
  /** Renders a measurement from the committed dataset, never from prose. */
  describeMeasurement: (ref: ArticleMeasurementRef) => ArticleMeasurementView | undefined;
  /** Master timecode formatter, supplied by the edition that owns the article. */
  formatTimecode: (seconds: number) => string;
  /**
   * Module headings keyed by module id, so a section's analytical links read as
   * titles rather than as ids. Supplied by the page from the package itself; the
   * article data never repeats a module's own wording.
   */
  moduleHeadings?: Record<string, string>;
  /**
   * Evidence records by id, for the blocks that show their own proof. The
   * article never stores a label or a timecode next to a claim: it stores the
   * id, and the record decides what the reader sees.
   */
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  contextSourcesById?: ReadonlyMap<string, ProductionSource>;
  /** Cinematic opening image carried down from the journal index. */
  entryPlate?: ReactNode;
  /** Optional scene-study invitation placed next to the paragraph that argues it. */
  sceneStudyEntry?: { href: string; title: string; standfirst: string; anchorBlockId?: string };
  /** Present only when the film has a validated research session. */
  sessionInvite?: SessionInvite;
  bondsInvite?: SessionInvite;
};

/** Original drawing. Keep visible provenance and the accessible alternative distinct from film stills. */
function ArticleIllustration({
  block,
}: {
  block: Extract<ArticleBlock, { kind: "illustration" }>;
}) {
  const view = illustrationView(block.assetId);
  if (!view) return null;
  return (
    <figure id={block.id} className="articleIllustration" data-layout={block.layout ?? "wide"}>
      <picture>
        {view.sources.map((source) => (
          <source key={source.type} srcSet={source.srcSet} sizes={view.sizes} type={source.type} />
        ))}
        <img
          src={view.src}
          srcSet={view.srcSet}
          sizes={view.sizes}
          alt={accessibleImageAlt(view.alt)}
          width={view.width}
          height={view.height}
          loading="lazy"
          decoding="async"
        />
      </picture>
      <figcaption>Авторская иллюстрация · {block.caption}</figcaption>
    </figure>
  );
}

function MeasurementFigure({ view, text }: { view: ArticleMeasurementView; text: string }) {
  return (
    <figure className="articleMeasurement" aria-label={view.title}>
      <div className="articleMeasurementHead">
        <span className="microLabel">{view.title}</span>
        <strong>{view.primary}</strong>
      </div>
      <div className="articleMeasurementBody">
        <span>{view.secondary}</span>
        <span>{view.detail}</span>
      </div>
      <figcaption>{text}</figcaption>
    </figure>
  );
}

/**
 * Two readings of the same second, side by side, with the open question below.
 *
 * The panel deliberately has no winner row, no meter and no percentage: what a
 * comparison of this kind can honestly deliver is the shape of the disagreement
 * plus the proof each side stands on.
 */
function ArticleDuel({
  block,
  evidenceById,
  filmSlug,
  spoilerLevel,
  formatTimecode,
}: {
  block: Extract<ArticleBlock, { kind: "duel" }>;
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  filmSlug: string;
  spoilerLevel: SpoilerLevel;
  formatTimecode: (seconds: number) => string;
}) {
  const staged = block.id === "truman-article-duel-promise";
  const sides = (
      <div className="articleDuelSides">
        {block.sides.map((side) => (
          <details className="articleDuelSide" name={staged ? block.id : undefined} key={side.id} id={side.id}>
            <summary>{side.label}</summary>
            <p>{side.reading}</p>
            <ul className="articleDuelEvidence" aria-label="Опора этой стороны">
              {side.evidenceIds.map((id) => {
                const record = evidenceById?.get(id);
                if (!record) return null;
                return (
                  <li key={id}>
                    <a href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`}>
                      {record.timestampSeconds !== undefined ? (
                        <span className="articleDuelTime">{formatTimecode(record.timestampSeconds)} · </span>
                      ) : null}
                      {record.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
  );
  return (
    <section id={block.id} className={staged ? "bridgeReading" : "articleDuel"} aria-labelledby={block.id + "-title"}>
      <p className="articleDuelLabel">{block.label}</p>
      <h3 className="articleDuelQuestion" id={block.id + "-title"}>{block.question}</h3>
      {staged ? <Conversation>{sides}</Conversation> : sides}
      <details className="articleSupport">
        <summary>{staged ? "Что можно услышать на записи?" : "Что остаётся под вопросом?"}</summary>
        <p>{block.open}</p>
      </details>
      {staged && <BridgeMeeting />}
    </section>
  );
}

function ArticleBlockView({
  block,
  filmSlug,
  spoilerLevel,
  describeMeasurement,
  evidenceById,
  contextSourcesById,
  formatTimecode,
}: {
  block: ArticleBlock;
  filmSlug: string;
  spoilerLevel: SpoilerLevel;
  describeMeasurement: ArticleViewProps["describeMeasurement"];
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  contextSourcesById?: ReadonlyMap<string, ProductionSource>;
  formatTimecode: (seconds: number) => string;
  sessionInvite?: SessionInvite;
  bondsInvite?: SessionInvite;
}) {
  switch (block.kind) {
    case "duel":
      return <ArticleDuel block={block} evidenceById={evidenceById} filmSlug={filmSlug} spoilerLevel={spoilerLevel} formatTimecode={formatTimecode} />;
    case "paragraph": {
      const records = (ids: string[]) => ids.flatMap((id) => {
        const record = evidenceById?.get(id);
        return record ? [record] : [];
      });
      const supports = records(block.support?.evidenceIds ?? []);
      const counter = records(block.support?.counterevidenceIds ?? []);
      const order = Array.from(evidenceById?.keys() ?? []);
      return (
        <>
          <p id={block.id} data-reading-block className="articleParagraph">
            <ScriptureText text={block.text} references={block.scriptureRefs} />
            {[...supports, ...counter].map(record => {
              const number = order.indexOf(record.id) + 1;
              const time = record.timestampSeconds === undefined ? "" : formatTimecode(record.timestampSeconds);
              const label = [counter.includes(record) ? "Другой взгляд" : "", record.label, time].filter(Boolean).join(" · ");
              return <a key={record.id} className="textRef" title={label} aria-label={`[${number}] ${label}`}
                href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`}>[{number}]</a>;
            })}
          </p>
          {block.support && <div hidden data-note-check>
            <ClaimLedgerNote support={block.support} evidenceById={evidenceById} />
          </div>}
          <ArticleContextSources ids={block.contextSourceIds} sources={contextSourcesById} />
        </>
      );
    }
    case "aside":
      return (
        <aside id={block.id} className="articleAside" role="note" aria-label={block.label}>
          <p className="microLabel">{block.label}</p>
          <p><ScriptureText text={block.text} references={block.scriptureRefs} /></p>
        </aside>
      );
    case "illustration":
      return <ArticleIllustration block={block} />;
    case "subhead":
      return <h3 id={block.id} className="articleSubhead">{block.text}</h3>;
    case "pullquote":
      return (
        <blockquote id={block.id} className="articlePullquote">
          <p>{block.text}</p>
          {block.attribution ? <cite>{block.attribution}</cite> : null}
        </blockquote>
      );
    case "timeline": {
      function anchorDetail(item: Extract<ArticleBlock, { kind: "timeline" }>["items"][number]) {
        const record = evidenceById?.get(item.evidenceId);
        return (
          <>
            <span className="articleTimecode">{formatTimecode(item.timestampSeconds)}</span>
            <p>{item.label}</p>
            {record ? (
              <>
                <a className="articleTimelineBasisLabel" href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`}>{record.label}</a>
                {record.basis ? <EvidenceBasisLine basis={record.basis} /> : <small>Материал проверки не записан.</small>}
              </>
            ) : null}
          </>
        );
      }
      const withoutStill = block.items.filter(item => !item.still);
      return (
        <div id={block.id} className="articleSceneSequence" hidden={!block.items.length}>
          {block.items.map(item => {
            const still = item.still;
            if (!still) return null;
            return (
              <figure id={item.id} className="articleSceneStill" key={item.id}>
                <picture>
                  <source type="image/avif" srcSet={still.avifSrc} />
                  <img data-note-frame={`evidence-${item.evidenceId}`} src={still.src} width={still.width} height={still.height} alt={still.alt} loading="lazy" decoding="async" />
                </picture>
                <figcaption>
                  <span>Кадр фильма · {still.caption}</span>
                  <details className="frameCredit">
                    <summary>
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" />
                      </svg>
                      Около {formatTimecode(still.sampleTimeSeconds)} · О кадре
                    </summary>
                    <small>{still.credit}</small>
                    {anchorDetail(item)}
                    <small>{still.samplingKind === "grid"
                      ? `Для разбора брали по кадру каждые ${still.samplingIntervalSeconds} секунд.`
                      : still.samplingKind === "clip" ? "Кадр из фрагмента сцены." : "Кадр из оригинальной версии фильма."}</small>
                  </details>
                </figcaption>
              </figure>
            );
          })}
          {withoutStill.length ? (
            <details className="articleSupport">
              <summary>Другие моменты сцены</summary>
              <ol className="articleSceneReferences">
                {withoutStill.map(item => <li id={item.id} key={item.id}><div>{anchorDetail(item)}</div></li>)}
              </ol>
            </details>
          ) : null}
        </div>
      );
    }
    case "measurement": {
      const view = describeMeasurement(block.measurement);
      if (!view) return null;
      return <details id={block.id} className="articleVerdictContext"><summary>Как измеряли этот эпизод</summary><MeasurementFigure view={view} text={block.text} /></details>;
    }
    case "measurement-table":
      return (
        <details id={block.id} className="articleVerdictContext">
          <summary>Монтажные измерения</summary>
          <ArticleTable blockId={block.id} caption={block.caption}>
          <thead>
            <tr>
              {block.columns.map((column) => <th key={column} scope="col">{column}</th>)}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => {
              const view = describeMeasurement(row.measurement);
              if (!view) return null;
              return (
                <tr key={row.id} id={row.id}>
                  <th scope="row">
                    {row.label}
                    {/* The span and the rate belong to the row, not to a hover
                        title: a reader comparing a 65-second window with a
                        four-minute one should not have to divide. */}
                    <small className="articleTableNote">{view.detail}</small>
                  </th>
                  <td>{view.primary}</td>
                  <td>{view.secondary}</td>
                </tr>
              );
            })}
          </tbody>
          </ArticleTable>
        </details>
      );
    case "corrections":
      return <details id={block.id} className="articleVerdictContext"><summary>Что легко перепутать</summary><ArticleCorrectionTable block={block} filmSlug={filmSlug} spoilerLevel={spoilerLevel}
        evidenceById={evidenceById} describeMeasurement={describeMeasurement} /></details>;
  }
}

/** Editorial placement, using only items that survived the server spoiler/rights projection. */
const trumanStillPlacement: Record<string, string> = {
  "truman-article-anchor-rain": "truman-article-machine-rain",
  "truman-article-anchor-ghost": "truman-article-machine-4",
  "truman-article-anchor-newspaper": "truman-article-machine-4",
  "truman-article-anchor-elevator": "truman-article-machine-5",
  "truman-article-anchor-sylvia": "truman-article-cast-sylvia",
  "truman-article-bond-tools": "truman-article-bonds-marriage-2",
  "truman-article-bond-held": "truman-article-bonds-marriage-2",
  "truman-article-bond-reunion": "truman-article-bonds-friendship-3",
  "truman-article-anchor-mococoa": "truman-article-props-grater",
  "truman-article-anchor-knife": "truman-article-props-grater",
  "truman-article-anchor-wall": "truman-article-props-ladder",
  "truman-article-anchor-setting-sail": "truman-article-decision-4",
  "truman-article-anchor-sail-number": "truman-article-decision-4",
  "truman-article-anchor-decision-exit": "truman-article-decision-5",
  "truman-article-anchor-seahaven": "truman-article-morality-2",
  "truman-article-anchor-nothing-left": "truman-article-morality-4",
};

function readingBlocks(section: ArticleSection): ArticleBlock[] {
  const targets = new Set(section.blocks.map(block => block.id));
  const placements = new Map<string, Extract<ArticleBlock, { kind: "timeline" }>["items"]>();
  const rest = section.blocks.map(block => {
    if (block.kind !== "timeline") return block;
    const items = block.items.filter(item => {
      const target = trumanStillPlacement[item.id];
      if (!item.still || !target || !targets.has(target)) return true;
      placements.set(target, [...(placements.get(target) ?? []), item]);
      return false;
    });
    return { ...block, items };
  });
  return rest.flatMap(block => {
    const items = placements.get(block.id);
    return items ? [block, { kind: "timeline" as const, id: block.id + "-frames", items }] : [block];
  });
}

function ArticleReadingBlock(props: Parameters<typeof ArticleBlockView>[0]) {
  return (
    <>
      <ArticleBlockView {...props} />
      {props.block.id === "truman-article-method-4" && props.evidenceById?.has("truman-ev-light") && props.evidenceById.has("truman-ev-light-explanation") ? (
        <DiveEntry observation={props.evidenceById.get("truman-ev-light")!.observation}
          report={props.evidenceById.get("truman-ev-light-explanation")!.observation} />
      ) : null}
      {props.block.id === "truman-article-bonds-anchors" && props.bondsInvite ? (
        <SessionInvitation invite={props.bondsInvite} />
      ) : null}
      {props.block.id === "truman-article-machine-5" && props.sessionInvite ? (
        <SessionInvitation invite={props.sessionInvite} />
      ) : null}
    </>
  );
}

export function ArticleView({
  article,
  filmSlug,
  filmTitle,
  projection,
  synthesis,
  spoilerLevel,
  describeMeasurement,
  evidenceById,
  contextSourcesById,
  formatTimecode,
  moduleHeadings,
  entryPlate,
  sceneStudyEntry,
  sessionInvite,
  bondsInvite,
}: ArticleViewProps) {
  const { visibleSections, hiddenSections, nextHiddenLevel } = projection;
  const pathname = `/films/${filmSlug}`;
  const diveHref = spoilerLevel === "NONE"
    ? `${pathname}/dive`
    : withSpoilerQuery(`${pathname}/dive?act=sirius`, spoilerLevel);
  const nextSection = article.sections[visibleSections.length];
  const readingMinutes = articleReadingMinutes(article, projection);
  const complete = hiddenSections === 0;
  const essays = portraitIndex(filmSlug);
  const book = hasScreening(filmSlug) ? publication() : undefined;
  const readingSections = [
    ...visibleSections.map(({ id, number, heading }) => ({ id, number, heading })),
    ...(complete && synthesis ? [{ id: "article-verdict", number: article.sections.length + 1, heading: synthesis.heading }] : []),
  ];

  return (
    <article className="articleShell">
      <header className="sectionShell articleHeader readingLead" id="article-top">
        {entryPlate}
        <div className="leadCopy">
        <Breadcrumbs
          trail={[
            { label: "Фильмы", href: "/films" },
            { label: filmTitle },
          ]}
        />

        <div className="sectionIndex">{article.kicker}</div>
        <h1 className="articleTitle">{article.title}</h1>
        <p className="articleStandfirst">{article.standfirst}</p>
        <div className="articleByline">
          <span>{article.byline.author}</span>
          <span>≈ {readingMinutes} мин {complete ? "чтения" : "открытого текста"}</span>
        </div>
        <p className="articleReadingNote">{complete ? "Открыт весь текст, включая финал." : spoilerLevel === "NONE" ? "Начало без спойлеров. Когда открыть финал, решаете вы." : "Дальнейшие события можно открыть в конце главы."}</p>
        <div className="articleHeaderLinks">
          {filmSlug === "the-truman-show" && evidenceById?.has("truman-ev-light") && evidenceById.has("truman-ev-light-explanation") ? <Link href={diveHref}>Осмотреть прожектор ↗</Link> : null}
          <Link href={`/films/${filmSlug}/making`}>Как это снимали ↗</Link>
          {essays.length > 0 && (complete && spoilerLevel === "FULL"
            ? <a href="#movie-portraits">Герои и поступки ↓</a>
            : <a href={withSpoilerQuery(pathname + "/heroes", spoilerLevel)}>Герои и поступки ↗</a>)}
        </div>
        </div>
      </header>

      <ReadingOutline sections={readingSections} fullHref={complete ? undefined : withSpoilerQuery(pathname, "FULL")} />

      {visibleSections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="sectionShell sectionRule articleSection"
          aria-labelledby={`${section.id}-title`}
        >
          <div className="articleSectionHead">
            <div className="sectionIndex">{section.eyebrow}</div>
            <h2 id={`${section.id}-title`} tabIndex={-1}>{section.heading}</h2>
            {section.standfirst ? <p className="sectionIntro">{section.standfirst}</p> : null}
          </div>
          <div className="articleBody">
            {/* Projection keeps every block in its original section order; the
                compact position key avoids serializing long editorial IDs twice. */}
            {readingBlocks(section).map((block) => (
              <Fragment key={block.id}>
                <ArticleReadingBlock block={block} filmSlug={filmSlug} spoilerLevel={spoilerLevel}
                  sessionInvite={sessionInvite} bondsInvite={bondsInvite}
                  describeMeasurement={describeMeasurement} evidenceById={evidenceById}
                  contextSourcesById={contextSourcesById} formatTimecode={formatTimecode} />
                {essays.filter(item => item.anchor === block.id).map(item => (
                  <a key={item.person} className="bridgeMeeting"
                    href={withSpoilerQuery(pathname + "/heroes/" + item.person + "?from=article", spoilerLevel)}>
                    <span>{item.name} · Герои и поступки</span>{item.title} <span aria-hidden="true">→</span>
                  </a>
                ))}
                {sceneStudyEntry && sceneStudyEntry.anchorBlockId === block.id ? (
                  <StudyEntry href={sceneStudyEntry.href} title={sceneStudyEntry.title} standfirst={sceneStudyEntry.standfirst} />
                ) : null}
              </Fragment>
            ))}
            {book && <SceneInvitation section={section} book={book} />}
            {section.moduleIds?.length ? (
              <details className="articleSupport">
                <summary>Ещё об этой главе</summary>
                <div className="articleModuleLinks">
                  {section.moduleIds.map(moduleId => <a className="articleModuleLink" key={moduleId}
                    href={`${withSpoilerQuery(pathname, spoilerLevel)}#${moduleId}`}>{moduleHeadings?.[moduleId] ?? moduleId} →</a>)}
                </div>
              </details>
            ) : null}
          </div>
        </section>
      ))}

      {nextHiddenLevel && nextSection ? (
        <section className="sectionShell sectionRule articleReveal" aria-labelledby="article-reveal-title">
          <div className="articleSectionHead">
            <h2 id="article-reveal-title">{nextHiddenLevel === "ENDING" ? "Дальше — финал фильма" : "Продолжить чтение?"}</h2>
            <p className="sectionIntro">{nextHiddenLevel === "ENDING" ? "Следующая часть обсуждает развязку. Откройте её, если готовы узнать финал." : nextHiddenLevel === "MINOR" ? "Дальше разбираем несколько ранних событий фильма." : nextHiddenLevel === "MAJOR" ? "Дальше обсуждаем существенные сюжетные повороты." : "Далее — итоговое прочтение всей картины."}</p>
            <a className="buttonPrimary" href={withSpoilerQuery(`${pathname}#${nextSection.id}`, nextHiddenLevel)}>{nextHiddenLevel === "ENDING" ? "Открыть финальную часть" : "Открыть следующую часть"}</a>
          </div>
        </section>
      ) : null}

      {complete && synthesis ? (
        <section id="article-verdict" className="sectionShell sectionRule articleSection articleVerdict" aria-labelledby="article-verdict-title">
          <div className="articleSectionHead">
            <div className="sectionIndex">Редакционная оценка</div>
            <h2 id="article-verdict-title" tabIndex={-1}>{synthesis.heading}</h2>
            <p className="sectionIntro">Качество кино и тяжесть показанного зла — разные оси, не один усреднённый балл.</p>
          </div>
          <p className="articleParagraph">{synthesis.verdict}</p>
          <details className="articleVerdictContext">
            <summary>Подробная редакционная оценка</summary>
            <dl className="articleVerdictGrid">
              {synthesis.facets.map(facet => (
                <div key={facet.key}><dt>{facet.label}</dt><dd>{facet.value}</dd></div>
              ))}
            </dl>
          </details>
          {synthesis.qualifications.length ? (
            <details className="articleVerdictContext articleQualifications">
              <summary>Что важно оговорить</summary>
              <ul>{synthesis.qualifications.map(text => <li key={text}>{text}</li>)}</ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {book && <CharacterGallery slug={book.slug} level={spoilerLevel} embedded />}
      {article.closing && complete ? (
        <footer className="sectionShell sectionRule articleClosing">
          <details className="articleVerdictContext">
            <summary>{article.closing.heading} — как проверяли материал</summary>
            <p>{article.closing.text}</p>
          </details>
        </footer>
      ) : null}
      {book && <ArticleCinema key={book.slug + spoilerLevel} book={book} level={spoilerLevel} />}
      <ReadingNote key={spoilerLevel} />
    </article>
  );
}
