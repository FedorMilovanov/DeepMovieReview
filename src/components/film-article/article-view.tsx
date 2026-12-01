import type { ReactNode } from "react";
import type { ProductionSource } from "@/lib/production-dossier";
import { DecisionModuleView } from "@/components/film-modules/module-components";
import { VerdictCore } from "@/components/experience/verdict-core";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { ReadingOutline } from "./reading-outline";
import { ArticleTable } from "./article-table";
import { ArticleCorrectionTable } from "./article-correction-table";
import Link from "next/link";
import type {
  ArticleBlock,
  ArticleMeasurementRef,
  EvidenceRecord,
  FilmArticle,
  FinalSynthesisModule,
  DecisionModule,
} from "@/lib/film-package";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { illustrationView } from "@/data/film-illustrations";
import type { ArticleMeasurementView, ArticleProjection } from "@/lib/film-article";
import { articleReadingMinutes } from "@/lib/film-article";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import { evidenceBasisMaterialLabels, evidenceBasisOutcomeLabels } from "@/lib/presentation-labels";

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
  controls?: ReactNode;
  decisions?: DecisionModule[];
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
  /** Total visible stills in the projected article, for the cinema filmstrip trigger. */
  stillsCount?: number;
};

const levelLabels: Record<SpoilerLevel, string> = {
  NONE: "без спойлеров",
  MINOR: "небольшие спойлеры",
  MAJOR: "значительные спойлеры",
  ENDING: "спойлеры к финалу",
  FULL: "полный разбор",
};

/** `2026-10-28` → `28.10.2026`. Kept local: the article has no date formatter of its own. */
function formatSignatureDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

/** Original drawing. Provenance stays in the model and accessible alternative, not a prose caption. */
function ArticleIllustration({
  block,
}: {
  block: Extract<ArticleBlock, { kind: "illustration" }>;
}) {
  const view = illustrationView(block.assetId);
  if (!view) return null;
  return (
    <figure className="articleIllustration" data-layout={block.layout ?? "wide"}>
      <picture>
        {view.sources.map((source) => (
          <source key={source.type} srcSet={source.srcSet} sizes={view.sizes} type={source.type} />
        ))}
        <img
          src={view.src}
          srcSet={view.srcSet}
          sizes={view.sizes}
          alt={`Авторская иллюстрация, не кадр из фильма. ${view.alt}`}
          width={view.width}
          height={view.height}
          loading="lazy"
          decoding="async"
        />
      </picture>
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
    <section className="articleDuel" aria-label={block.label}>
      <p className="articleDuelLabel">{block.label}</p>
      <h3 className="articleDuelQuestion">{block.question}</h3>
      <div className="articleDuelSides">
        {block.sides.map((side) => (
          <article className="articleDuelSide" key={side.id}>
            <h4>{side.label}</h4>
            <p>{side.reading}</p>
            <ul className="articleDuelEvidence" aria-label="Опора этой стороны">
              {side.evidenceIds.map((id) => {
                const record = evidenceById?.get(id);
                if (!record) return null;
                const evidenceHref = `${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`;
                return (
                  <li key={id}>
                    <a href={evidenceHref}>
                      {record.timestampSeconds !== undefined ? (
                        <span className="articleDuelTime">{formatTimecode(record.timestampSeconds)} · </span>
                      ) : null}
                      {record.label}
                    </a>
                    <button
                      type="button"
                      className="telescopicLensChip"
                      data-evidence-lens={record.id}
                      aria-label={`Карточка опоры: ${record.label}`}
                    >
                      Карточка
                    </button>
                  </li>
                );
              })}
            </ul>
          </article>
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
  sectionId,
  blockIndex,
  stillIndexByKey,
  filmSlug,
  spoilerLevel,
  describeMeasurement,
  evidenceById,
  contextSourcesById,
  formatTimecode,
}: {
  block: ArticleBlock;
  sectionId: string;
  blockIndex: number;
  stillIndexByKey: ReadonlyMap<string, number>;
  filmSlug: string;
  spoilerLevel: SpoilerLevel;
  describeMeasurement: ArticleViewProps["describeMeasurement"];
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  contextSourcesById?: ReadonlyMap<string, ProductionSource>;
  formatTimecode: (seconds: number) => string;
}) {
  switch (block.kind) {
    case "duel":
      return <ArticleDuel block={block} evidenceById={evidenceById} filmSlug={filmSlug} spoilerLevel={spoilerLevel} formatTimecode={formatTimecode} />;
    case "paragraph": {
      const supports = (block.support?.evidenceIds ?? []).flatMap((id) => {
        const record = evidenceById?.get(id);
        return record ? [record] : [];
      });
      return (
        <>
          <p className="articleParagraph">{block.text}</p>
          {block.contextSourceIds?.length ? (
            <div className="articleContextSources">
              <strong>Контекстный источник, не экранная опора:</strong>{" "}
              {block.contextSourceIds.flatMap((id) => {
                const source = contextSourcesById?.get(id);
                return source ? [<a key={id} href={source.url}>{source.label} · {source.publisher}</a>] : [];
              })}
              <p>Источник указан отдельно от проверенных сцен; сопоставление — редакционное чтение.</p>
            </div>
          ) : null}
          {supports.length === 1 ? (() => {
            const record = supports[0];
            const evidenceHref = `${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`;
            return <p className="articleSupportSingle"><a href={evidenceHref}>
              Опора · {record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)} · {record.label}
              {record.basis?.material === "clip-frames" ? " · отдельные кадры фрагмента" : ""}
              {!record.basis ? " · основа не записана" : record.basis.outcome !== "seen" ? ` · ${evidenceBasisOutcomeLabels[record.basis.outcome]}` : ""}
            </a>{" "}
            <button
              type="button"
              className="telescopicLensChip"
              data-evidence-lens={record.id}
              aria-label={`Карточка опоры: ${record.label}`}
            >
              Карточка
            </button></p>;
          })() : supports.length > 1 ? (
            <details className="articleSupport">
              <summary>
                {supports.length === 1 ? "Опора этого абзаца" : `Опоры этого абзаца · ${supports.length}`}
              </summary>
              <ul>
                {supports.map((record, index) => {
                  const evidenceHref = `${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`;
                  return (
                    <li key={index}>
                      <span>{record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)}</span>
                      <a href={evidenceHref}>
                        {record.label}
                        {record.basis?.material === "clip-frames" ? " · отдельные кадры фрагмента" : ""}
                        {!record.basis ? " · основа не записана" : record.basis.outcome !== "seen" ? ` · ${evidenceBasisOutcomeLabels[record.basis.outcome]}` : ""}
                      </a>
                      <button
                        type="button"
                        className="telescopicLensChip"
                        data-evidence-lens={record.id}
                        aria-label={`Карточка опоры: ${record.label}`}
                      >
                        Карточка
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}
        </>
      );
    }
    case "aside":
      return (
        <aside className="articleAside" role="note" aria-label={block.label}>
          <p className="microLabel">{block.label}</p>
          <p>{block.text}</p>
        </aside>
      );
    case "illustration":
      return <ArticleIllustration block={block} />;
    case "subhead":
      return <h3 className="articleSubhead">{block.text}</h3>;
    case "pullquote":
      return (
        <blockquote className="articlePullquote">
          <p>{block.text}</p>
          {block.attribution ? <cite>{block.attribution}</cite> : null}
        </blockquote>
      );
    case "timeline":
      return (
        <ol className="articleTimeline" aria-label="Опорные точки разбора">
          {block.items.map((item, index) => (
            <li key={index}>
              <span className="articleTimecode">{formatTimecode(item.timestampSeconds)}</span>
              <p>{item.label}</p>
              {(() => {
                const record = evidenceById?.get(item.evidenceId);
                if (!record) return null;
                const evidenceHref = `${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-${record.id}`;
                if (record.basis?.material === "clip-frames") {
                  return (
                    <div className="articleTimelineBasis">
                      <a className="articleTimelineBasisLabel" href={evidenceHref}>{record.label}</a>
                      <button
                        type="button"
                        className="telescopicLensChip"
                        data-evidence-lens={record.id}
                        aria-label={`Карточка опоры: ${record.label}`}
                      >
                        Карточка
                      </button>
                      <EvidenceBasisLine basis={record.basis} />
                    </div>
                  );
                }
                return (
                  <p className="articleTimelineBasis">
                    <a className="articleTimelineBasisLabel" href={evidenceHref}>
                      {record.basis
                        ? `${evidenceBasisMaterialLabels[record.basis.material]} · ${evidenceBasisOutcomeLabels[record.basis.outcome]}`
                        : "основа проверки не записана"}
                      {record.basis?.refusedAncestor ? " · исходная запись отклонена и переписана" : ""}
                    </a>
                    <button
                      type="button"
                      className="telescopicLensChip"
                      data-evidence-lens={record.id}
                      aria-label={`Карточка опоры: ${record.label}`}
                    >
                      Карточка
                    </button>
                  </p>
                );
              })()}
              {item.still ? (() => {
                const stillIndex = stillIndexByKey.get(`${sectionId}:${blockIndex}:${index}`);
                return (
                  <figure className="articleSceneStill">
                    <div className="articleStillFrame">
                      <picture>
                        <source type="image/avif" srcSet={item.still.avifSrc} />
                        <img src={item.still.src} width={item.still.width} height={item.still.height}
                          alt={item.still.alt} loading="lazy" decoding="async" />
                      </picture>
                      {stillIndex !== undefined ? (
                        <button
                          type="button"
                          className="articleStillZoomBtn"
                          data-still-open={stillIndex}
                          aria-label={`Увеличить кадр: ${item.label}`}
                        >
                          Увеличить кадр <span aria-hidden="true">⤢</span>
                        </button>
                      ) : null}
                    </div>
                    <figcaption>
                      <span>{item.still.caption}</span>
                      {item.still.samplingKind === "grid" ? (
                        <small>Номинальная отметка сетки {formatTimecode(item.still.sampleTimeSeconds)} · шаг {item.still.samplingIntervalSeconds} с; время исходного кадра может отличаться</small>
                      ) : item.still.samplingKind === "clip" ? (
                        <small>Кадр из фрагмента {item.still.clip.file} · примерно {formatTimecode(item.still.sampleTimeSeconds)} по смещению в манифесте; точный таймкод исходника не проверен</small>
                      ) : (
                        <small>Прямая выборка исходного MKV около {formatTimecode(item.still.sampleTimeSeconds)}; точный PTS кадра не удостоверен</small>
                      )}
                      <small>{item.still.credit}</small>
                    </figcaption>
                  </figure>
                );
              })() : null}
            </li>
          ))}
        </ol>
      );
    case "measurement": {
      const view = describeMeasurement(block.measurement);
      if (!view) return null;
      return <MeasurementFigure view={view} text={block.text} />;
    }
    case "measurement-table":
      return (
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
                <tr key={row.id}>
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
      );
    case "corrections":
      return <ArticleCorrectionTable block={block} filmSlug={filmSlug} spoilerLevel={spoilerLevel}
        evidenceById={evidenceById} describeMeasurement={describeMeasurement} />;
  }
}

export function ArticleView({
  article,
  filmSlug,
  filmTitle,
  projection,
  synthesis,
  controls,
  decisions = [],
  spoilerLevel,
  describeMeasurement,
  evidenceById,
  contextSourcesById,
  formatTimecode,
  moduleHeadings,
  stillsCount = 0,
}: ArticleViewProps) {
  const { visibleSections, hiddenSections, nextHiddenLevel } = projection;
  const stillIndexByKey = new Map<string, number>();
  let nextStillIndex = 0;
  for (const section of visibleSections) {
    section.blocks.forEach((block, blockIndex) => {
      if (block.kind !== "timeline") return;
      block.items.forEach((item, itemIndex) => {
        if (item.still) {
          stillIndexByKey.set(`${section.id}:${blockIndex}:${itemIndex}`, nextStillIndex);
          nextStillIndex += 1;
        }
      });
    });
  }
  const readingMinutes = articleReadingMinutes(article, projection);
  const complete = hiddenSections === 0;
  const readingSections = [
    ...visibleSections.map(({ id, number, heading }) => ({ id, number, heading })),
    ...(complete && synthesis ? [{ id: "article-verdict", number: article.sections.length + 1, heading: synthesis.heading }] : []),
  ];

  return (
    <article className="articleShell">
      <header className="sectionShell articleHeader" id="article-top">
        <Breadcrumbs
          trail={[
            { label: "Фильмы", href: "/films" },
            { label: filmTitle, href: withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel) },
            { label: "Разбор" },
          ]}
        />

        <div className="sectionIndex">{article.kicker}</div>
        <h1 className="articleTitle">{article.title}</h1>
        {controls ? <div className="articleSpoilerBar">{controls}</div> : null}
        <p className="articleStandfirst">{article.standfirst}</p>
        <div className="articleByline">
          <span>{article.byline.author}</span>
          <span>
            {article.byline.reviewedAt
              ? `редакция ${article.byline.editorialRevision} · ${formatSignatureDate(article.byline.reviewedAt)}`
              : `черновик · ${article.byline.editorialRevision}`}
          </span>
          <span>≈ {readingMinutes} мин основного текста{complete ? "" : " · видимая часть"}</span>
          <span>точка зрения: {levelLabels[spoilerLevel]}</span>
        </div>
        <div className="articleHeaderLinks">
          <Link className="microLabel" href={withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}>← Разбор фильма</Link>
          <Link className="microLabel" href={`/films/${filmSlug}/making`}>Как это снимали →</Link>
          {evidenceById && evidenceById.size > 0 ? (
            <a
              className="telescopicExplorerTrigger"
              href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#evidence-register-title`}
              data-evidence-explorer="true"
            >
              Опоры разбора · {evidenceById.size}
            </a>
          ) : null}
          {stillsCount > 0 ? (
            <button
              type="button"
              className="telescopicExplorerTrigger telescopicLensChip"
              data-still-gallery="true"
            >
              Кадры разбора · {stillsCount}
            </button>
          ) : null}
          {complete && synthesis ? <a className="microLabel" href="#article-verdict">Редакционная оценка ↓</a> : null}
        </div>
      </header>

      <ReadingOutline sections={readingSections} />

      {hiddenSections > 0 ? (
        <p className="sectionShell spoilerOmissionNotice" aria-live="polite">
          Скрыто разделов: {hiddenSections}
          {nextHiddenLevel ? ` — следующий требует уровня «${levelLabels[nextHiddenLevel]}»` : ""}.
          Текст обрывается на том месте, где начинаются спойлеры, а не в случайной точке.
        </p>
      ) : null}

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
            {section.moduleIds?.length ? (
              <div className="articleModuleLinks">
                <span className="microLabel">
                  {section.moduleIds.length > 1
                    ? "Аналитические модули этого раздела"
                    : "Аналитический модуль этого раздела"}
                </span>
                <ul>
                  {section.moduleIds.map((moduleId) => (
                    <li key={moduleId}>
                      <Link
                        className="articleModuleLink"
                        href={`${withSpoilerQuery(`/films/${filmSlug}`, spoilerLevel)}#${moduleId}`}
                      >
                        {moduleHeadings?.[moduleId] ?? moduleId}
                        <span aria-hidden="true">→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          {decisions.filter(module => section.moduleIds?.includes(module.id)).map(module => (
            <details className="articleAnalysis articleVerdictContext" key={module.id}>
              <summary>Карта решения: варианты, знание, давление</summary>
              <DecisionModuleView module={module} />
            </details>
          ))}
          <div className="articleBody">
            {/* Projection keeps every block in its original section order; the
                compact position key avoids serializing long editorial IDs twice. */}
            {section.blocks.map((block, index) => (
              <ArticleBlockView
                key={index}
                block={block}
                sectionId={section.id}
                blockIndex={index}
                stillIndexByKey={stillIndexByKey}
                filmSlug={filmSlug}
                spoilerLevel={spoilerLevel}
                describeMeasurement={describeMeasurement}
                evidenceById={evidenceById}
                contextSourcesById={contextSourcesById}
                formatTimecode={formatTimecode}
              />
            ))}
          </div>
        </section>
      ))}

      {complete && synthesis ? (
        <section id="article-verdict" className="sectionShell sectionRule articleSection articleVerdict" aria-labelledby="article-verdict-title">
          <div className="articleSectionHead">
            <div className="sectionIndex">Редакционная оценка</div>
            <h2 id="article-verdict-title" tabIndex={-1}>{synthesis.heading}</h2>
            <p className="sectionIntro">Качество кино и тяжесть показанного зла — разные оси, не один усреднённый балл.</p>
          </div>
          <div className="articleVerdictBody">
            <div className="articleVerdictCore">
              <VerdictCore />
            </div>
            <dl className="articleVerdictGrid">
              {synthesis.facets.map(facet => (
                <div key={facet.key}><dt>{facet.label}</dt><dd>{facet.value}</dd></div>
              ))}
            </dl>
          </div>
          <p className="articleParagraph">{synthesis.verdict}</p>
          {synthesis.qualifications.length ? (
            <details className="articleVerdictContext">
              <summary>Оговорки к оценке <span>{synthesis.qualifications.length}</span></summary>
              <ul>{synthesis.qualifications.map(text => <li key={text}>{text}</li>)}</ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {article.closing && complete ? (
        <footer className="sectionShell sectionRule articleClosing">
          <div className="sectionIndex">Редакция</div>
          <h2>{article.closing.heading}</h2>
          <p>{article.closing.text}</p>
        </footer>
      ) : null}
    </article>
  );
}
