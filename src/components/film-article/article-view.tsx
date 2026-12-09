import { Fragment, type ReactNode } from "react";
import type { ProductionSource } from "@/lib/production-dossier";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { ReadingOutline } from "./reading-outline";
import { DiveEntry } from "./dive-entry";
import { StudyEntry } from "@/components/film-study/study-entry";
import { SessionInvitation, type SessionInvite } from "@/components/film-session/session-invitation";
import { ArticleTable } from "./article-table";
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
import { ClaimLedgerNote } from "@/components/claim-ledger-note";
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
  /**
   * The door to a scene study. `raisesTo` is set only when opening it raises the
   * reader's level; `gateLabel` always names the study's own gate, so the entry
   * can state the price exactly instead of guessing it.
   */
  sceneStudyEntry?: { href: string; title: string; standfirst: string; anchorBlockId?: string; raisesTo?: string; gateLabel: string };
  /**
   * The level the header's door row raises the reader to, when it does.
   * Rendered as one sentence directly under the row, because the row is the
   * first place the door appears and the destination raises the level there.
   * Present only when a door in the row really raises it; absent means none does.
   */
  doorLevelNotice?: string;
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
  return (
    <section id={block.id} className="articleDuel" aria-label={block.label}>
      <p className="articleDuelLabel">{block.label}</p>
      <p className="articlePerspectiveHint">Откройте разные перспективы и сравните, что меняется в прочтении сцены.</p>
      <h3 className="articleDuelQuestion">{block.question}</h3>
      <div className="articleDuelSides">
        {block.sides.map((side) => (
          <details className="articleDuelSide" key={side.id} id={side.id}>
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
      <p className="articleDuelOpen">
        <span className="microLabel">Остаётся открытым</span>
        {block.open}
      </p>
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
      return (
        <>
          <p id={block.id} data-reading-block className="articleParagraph">{block.text}</p>
          <ClaimLedgerNote support={block.support} evidenceById={evidenceById} />
          {supports.length || counter.length ? (
            <details className="articleSupport">
              <summary>Сцена и источники</summary>
              <ul>
                {[...supports.map(record => ({ record, counter: false })), ...counter.map(record => ({ record, counter: true }))].map(({ record, counter }, index) => (
                  <li key={index}>
                    <span>{record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)}</span>
                    <div>
                      <a href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`}>{counter ? "Контрдовод: " : ""}{record.label}</a>
                      <p>{record.observation}</p>
                      {record.basis ? <EvidenceBasisLine basis={record.basis} /> : <small>Материал проверки не записан.</small>}
                      {record.id === "truman-ev-rain" && filmSlug === "the-truman-show" ? <a href="https://github.com/FedorMilovanov/DeepMovieReview/blob/main/docs/72-FILM-001-DIRECT-MASTER-RECHECK.md">Дополнительная сверка оригинала от 4 ноября 2026 года</a> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <ArticleContextSources ids={block.contextSourceIds} sources={contextSourcesById} />
        </>
      );
    }
    case "aside":
      return (
        <aside id={block.id} className="articleAside" role="note" aria-label={block.label}>
          <p className="microLabel">{block.label}</p>
          <p>{block.text}</p>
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
                  <img src={still.src} width={still.width} height={still.height} alt={still.alt} loading="lazy" decoding="async" />
                </picture>
                <figcaption>
                  <span>Кадр фильма · {still.caption}</span>
                  <small>{still.credit}</small>
                  <details className="articleSupport">
                    <summary>Таймкод и основание</summary>
                    {anchorDetail(item)}
                    {still.samplingKind === "grid" ? (
                      <small>Отметка сетки {formatTimecode(still.sampleTimeSeconds)} · шаг {still.samplingIntervalSeconds} с; время кадра может отличаться.</small>
                    ) : still.samplingKind === "clip" ? (
                      <small>Кадр из фрагмента {still.clip.file} · примерно {formatTimecode(still.sampleTimeSeconds)}; точный PTS не удостоверен.</small>
                    ) : (
                      <small>Выборка исходного MKV около {formatTimecode(still.sampleTimeSeconds)}; точный PTS не удостоверен.</small>
                    )}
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
      return <details id={block.id} className="articleVerdictContext"><summary>Редакционные уточнения к распространённым пересказам</summary><ArticleCorrectionTable block={block} filmSlug={filmSlug} spoilerLevel={spoilerLevel}
        evidenceById={evidenceById} describeMeasurement={describeMeasurement} /></details>;
  }
}

/** A visual interpretation of the opening evidence, not a reconstruction of a shot. */
function OpeningKnowledgeDiagram() {
  return (
    <figure className="articleKnowledgeDiagram">
      <div className="articleDiagramLabel"><span lang="en">FIELD NOTES / 01</span><span>Различить сведения</span></div>
      <svg viewBox="0 0 320 256" width="100%" role="img" aria-labelledby="truman-opening-diagram-title truman-opening-diagram-desc">
        <title id="truman-opening-diagram-title">Предмет и объяснение</title>
        <desc id="truman-opening-diagram-desc">На осветительном приборе видна надпись Sirius. В сообщении предмет объясняется деталью самолёта. Наличие объяснения не доказывает его истинность; требуется проверка.</desc>
        <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 24V10h14m276 0h14v14M8 232v14h14m276 0h14v-14" opacity=".38"/>
          <path d="M160 12v128" strokeDasharray="2 5" opacity=".35"/>
          <g className="articleDiagramObserved">
            <path d="m52 26 25-13 30 16-25 16zM52 26v28l30 17 25-16V29M82 45v26"/>
            <ellipse cx="93" cy="50" rx="9" ry="15" transform="rotate(12 93 50)"/>
            <path d="M58 31l15 8m-15-3 15 8" opacity=".65"/>
          </g>
          <g className="articleDiagramReported">
            <rect x="204" y="14" width="70" height="52" rx="3"/>
            <path d="M213 25h18m-18 9h52m-52 8h52m-52 8h34M231 66v7m-12 0h24"/>
            <circle cx="262" cy="25" r="3"/>
          </g>
          <path d="M80 145v12l80 19 80-19v-12" opacity=".75"/>
          <circle cx="160" cy="176" r="4" fill="currentColor"/>
          <path d="M160 180v3" opacity=".75"/>
        </g>
        <g fill="currentColor" textAnchor="middle" fontSize="12">
          <text className="articleDiagramObserved" x="80" y="88" fontSize="10" letterSpacing="1.4">НАБЛЮДЕНИЕ</text>
          <text x="80" y="112" fontSize="17" fontWeight="600">Sirius</text>
          <text x="80" y="136">Осветительный прибор</text>
          <text className="articleDiagramReported" x="240" y="88" fontSize="10" letterSpacing="1.4">СООБЩЕНИЕ</text>
          <text x="240" y="112" fontSize="15" fontWeight="600">Деталь самолёта</text>
          <text x="240" y="136">Готовое объяснение</text>
          <text className="articleDiagramReported" x="160" y="214" fontSize="17" fontWeight="600">Точка сомнения</text>
          <text x="160" y="238">Как проверить объяснение?</text>
        </g>
      </svg>
      <figcaption>Авторская схема прочтения: различие между наблюдением и готовым объяснением. Не план камеры и не кадр фильма.</figcaption>
    </figure>
  );
}

/** Editorial placement, using only items that survived the server spoiler/rights projection.
 *  The table is Film 001's layout: its ids name paragraphs inside that one
 *  article. It is looked up only for the film that declared it, so a second
 *  package reusing a local id does not inherit these positions. */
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

function readingBlocks(section: ArticleSection, filmSlug: string): ArticleBlock[] {
  const targets = new Set(section.blocks.map(block => block.id));
  const placements = new Map<string, Extract<ArticleBlock, { kind: "timeline" }>["items"]>();
  const rest = section.blocks.map(block => {
    if (block.kind !== "timeline") return block;
    const items = block.items.filter(item => {
      // The placement belongs to one film's article; another film keeps its
      // frames in the timeline it authored.
      const target = filmSlug === "the-truman-show" ? trumanStillPlacement[item.id] : undefined;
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

// Block ids are local to one film package: "truman-article-method-3" names a
// paragraph inside The Truman Show's article, not a global slot. Decorating on
// the id alone meant any other package that reused the name would inherit
// Truman's authored diagram, dive entry and session invitations. The slug is
// part of the identity, so it is checked with the id, not elsewhere.
function TrumanArticleBlock(props: Parameters<typeof ArticleBlockView>[0]) {
  return (
    <>
      <ArticleBlockView {...props} />
      {props.block.id === "truman-article-method-3" && props.filmSlug === "the-truman-show" ? <OpeningKnowledgeDiagram /> : null}
      {props.block.id === "truman-article-method-4" && props.filmSlug === "the-truman-show" && props.evidenceById?.has("truman-ev-light") && props.evidenceById.has("truman-ev-light-explanation") ? (
        <DiveEntry observation={props.evidenceById.get("truman-ev-light")!.observation}
          report={props.evidenceById.get("truman-ev-light-explanation")!.observation} />
      ) : null}
      {props.block.id === "truman-article-bonds-anchors" && props.filmSlug === "the-truman-show" && props.bondsInvite ? (
        <SessionInvitation invite={props.bondsInvite} />
      ) : null}
      {props.block.id === "truman-article-machine-5" && props.filmSlug === "the-truman-show" && props.sessionInvite ? (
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
  doorLevelNotice,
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
  const readingSections = [
    ...visibleSections.map(({ id, number, heading }) => ({ id, number, heading })),
    ...(complete && synthesis ? [{ id: "article-verdict", number: article.sections.length + 1, heading: synthesis.heading }] : []),
  ];

  return (
    <article className="articleShell">
      {entryPlate}
      <header className="sectionShell articleHeader" id="article-top">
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
        <p className="articleReadingNote">{complete ? "Открыт весь текст, включая финал." : spoilerLevel === "NONE" ? "Начало без спойлеров. По ходу чтения открывайте следующие главы; весь фильм можно раскрыть через меню «Разделы»." : "Продолжайте чтение; следующие сюжетные повороты открываются отдельно."}</p>
        <div className="articleHeaderLinks">
          {filmSlug === "the-truman-show" && evidenceById?.has("truman-ev-light") && evidenceById.has("truman-ev-light-explanation") ? <Link className="buttonPrimary" href={diveHref}>Начать погружение →</Link> : null}
          {sceneStudyEntry ? <Link className="microLabel" href={sceneStudyEntry.href}>Исследовать сцену →</Link> : null}
          {sessionInvite ? <Link className="microLabel" href={sessionInvite.href}>Сеанс наблюдения →</Link> : null}
          <Link className="microLabel" href={`/films/${filmSlug}/making`}>Как это снимали →</Link>
          <a className="microLabel" href="#film-evidence-appendix">Сцены и источники ↓</a>
        </div>
        {doorLevelNotice ? (
          <p className="articleDoorNotice">
            Исследование сцены откроется на уровне «{doorLevelNotice}» — это ваш выбор, а не переход по умолчанию.
          </p>
        ) : null}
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
            {readingBlocks(section, filmSlug).map((block) => (
              <Fragment key={block.id}>
                <TrumanArticleBlock block={block} filmSlug={filmSlug} spoilerLevel={spoilerLevel}
                  sessionInvite={sessionInvite} bondsInvite={bondsInvite}
                  describeMeasurement={describeMeasurement} evidenceById={evidenceById}
                  contextSourcesById={contextSourcesById} formatTimecode={formatTimecode} />
                {sceneStudyEntry && sceneStudyEntry.anchorBlockId === block.id ? (
                  <StudyEntry href={sceneStudyEntry.href} title={sceneStudyEntry.title} standfirst={sceneStudyEntry.standfirst} requiredLabel={sceneStudyEntry.raisesTo} gateLabel={sceneStudyEntry.gateLabel} />
                ) : null}
              </Fragment>
            ))}
            {section.moduleIds?.length ? (
              <details className="articleSupport">
                <summary>Подробнее в аналитическом досье</summary>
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

      {article.closing && complete ? (
        <footer className="sectionShell sectionRule articleClosing">
          <details className="articleVerdictContext">
            <summary>{article.closing.heading} — как проверяли материал</summary>
            <p>{article.closing.text}</p>
          </details>
        </footer>
      ) : null}
    </article>
  );
}
