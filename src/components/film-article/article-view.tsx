import type { ReactNode } from "react";
import type { ProductionSource } from "@/lib/production-dossier";
import { ReadingOutline } from "./reading-outline";
import { ArticleSectionsClient, type ArticleContextSourceSummary } from "./article-body-view";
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
import type { LensSceneItem, LensSourceItem } from "@/lib/evidence-lens";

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
  /** Optional base path for L3 evidence and module deep-links (defaults to `/films/${filmSlug}`). */
  evidenceBasePath?: string;
  /** Optional adaptive verdict visualization slot rendered inside `.articleVerdictCore`. */
  verdictCore?: ReactNode;
  /** Optional scene summaries for the telescopic L2 lens dialog. */
  lensSceneSummaries?: LensSceneItem[];
  /** Optional source summaries for the telescopic L2 lens dialog. */
  lensSources?: LensSourceItem[];
  /** Whether the film edition is a research draft. */
  researchDraft?: boolean;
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

function measurementRefKey(ref: ArticleMeasurementRef): string {
  return `${ref.table}:${ref.id}`;
}

/** Original drawing. Provenance stays in the model and accessible alternative, not a prose caption. */
export function ArticleIllustration({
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
  moduleHeadings,
  stillsCount = 0,
  evidenceBasePath,
  verdictCore,
  lensSceneSummaries,
  lensSources,
  researchDraft,
}: ArticleViewProps) {
  const resolvedEvidenceBasePath = evidenceBasePath ?? `/films/${filmSlug}`;
  const { visibleSections, hiddenSections, nextHiddenLevel } = projection;

  const measurementsByKey: Record<string, ArticleMeasurementView> = {};
  const referencedContextSourceIds = new Set<string>();
  for (const section of visibleSections) {
    for (const block of section.blocks) {
      if (block.kind === "paragraph" && block.contextSourceIds) {
        for (const id of block.contextSourceIds) {
          referencedContextSourceIds.add(id);
        }
      } else if (block.kind === "measurement") {
        const view = describeMeasurement(block.measurement);
        if (view) {
          measurementsByKey[measurementRefKey(block.measurement)] = view;
        }
      } else if (block.kind === "measurement-table") {
        for (const row of block.rows) {
          const view = describeMeasurement(row.measurement);
          if (view) {
            measurementsByKey[measurementRefKey(row.measurement)] = view;
          }
        }
      } else if (block.kind === "corrections") {
        for (const row of block.rows) {
          if (row.measurement) {
            const view = describeMeasurement(row.measurement);
            if (view) {
              measurementsByKey[measurementRefKey(row.measurement)] = view;
            }
          }
        }
      }
    }
  }

  const evidenceRecords = evidenceById ? Array.from(evidenceById.values()) : [];
  const allowedEvidenceIdSet = new Set(evidenceRecords.map((record) => record.id));
  const sanitizedSections = visibleSections.map((section) => ({
    ...section,
    blocks: section.blocks.map((block) => {
      if (block.kind === "paragraph" && block.support) {
        const evidenceIds = block.support.evidenceIds.filter((id) => allowedEvidenceIdSet.has(id));
        return {
          ...block,
          support: evidenceIds.length ? { evidenceIds } : undefined,
        };
      }
      if (block.kind === "illustration") {
        return {
          ...block,
          caption: "",
        };
      }
      if (block.kind === "timeline") {
        return {
          ...block,
          items: block.items.map((item) =>
            item.still
              ? {
                  ...item,
                  still: {
                    ...item.still,
                    masterDigest: "",
                    imageSha256: "",
                    avifSha256: "",
                  },
                }
              : item,
          ),
        };
      }
      if (block.kind === "duel") {
        return {
          ...block,
          sides: block.sides.map((side) => ({
            ...side,
            evidenceIds: side.evidenceIds.filter((id) => allowedEvidenceIdSet.has(id)),
          })),
        };
      }
      if (block.kind === "corrections") {
        return {
          ...block,
          rows: block.rows.map((row) => ({
            ...row,
            evidenceId: row.evidenceId && allowedEvidenceIdSet.has(row.evidenceId) ? row.evidenceId : undefined,
            evidenceIds: row.evidenceIds?.filter((id) => allowedEvidenceIdSet.has(id)),
          })),
        };
      }
      return block;
    }),
  }));
  const sanitizedDecisions: DecisionModule[] = decisions.map((module) => ({
    ...module,
    options: module.options.map((option) => ({ ...option, support: undefined })),
    facts: module.facts.map((fact) => ({ ...fact, support: undefined })),
    pressures: module.pressures.map((pressure) => ({ ...pressure, support: undefined })),
    dutiesOrGoods: module.dutiesOrGoods.map((duty) => ({ ...duty, support: undefined })),
    editorialJudgment: module.editorialJudgment
      ? { ...module.editorialJudgment, support: undefined }
      : undefined,
  }));
  const contextSources: ArticleContextSourceSummary[] = [];
  if (contextSourcesById) {
    for (const id of referencedContextSourceIds) {
      const source = contextSourcesById.get(id);
      if (source) {
        contextSources.push({
          id: source.id,
          url: source.url,
          label: source.label,
          publisher: source.publisher,
        });
      }
    }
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
          <Link className="microLabel" href={withSpoilerQuery(`/films/${filmSlug}/evidence`, spoilerLevel)}>Реестр опор →</Link>
          <Link className="microLabel" href={`/films/${filmSlug}/making`}>Как это снимали →</Link>
          {evidenceById && evidenceById.size > 0 ? (
            <a
              className="telescopicExplorerTrigger"
              href={`${withSpoilerQuery(resolvedEvidenceBasePath, spoilerLevel)}#evidence-register-title`}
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

      <ArticleSectionsClient
        visibleSections={sanitizedSections}
        decisions={sanitizedDecisions}
        filmSlug={filmSlug}
        filmTitle={filmTitle}
        spoilerLevel={spoilerLevel}
        evidenceBasePath={resolvedEvidenceBasePath}
        moduleHeadings={moduleHeadings}
        evidenceRecords={evidenceRecords}
        contextSources={contextSources}
        measurementsByKey={measurementsByKey}
        lensScenes={lensSceneSummaries}
        lensSources={lensSources}
        researchDraft={researchDraft}
      />

      {complete && synthesis ? (
        <section id="article-verdict" className="sectionShell sectionRule articleSection articleVerdict" aria-labelledby="article-verdict-title">
          <div className="articleSectionHead">
            <div className="sectionIndex">Редакционная оценка</div>
            <h2 id="article-verdict-title" tabIndex={-1}>{synthesis.heading}</h2>
            <p className="sectionIntro">Качество кино и тяжесть показанного зла — разные оси, не один усреднённый балл.</p>
          </div>
          <div className="articleVerdictBody">
            {verdictCore ? (
              <div className="articleVerdictCore">
                {verdictCore}
              </div>
            ) : null}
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
