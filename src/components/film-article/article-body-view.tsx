"use client";

import { useMemo } from "react";
import Link from "next/link";
import { DecisionModuleView } from "@/components/film-modules/module-components";
import { EvidenceBasisLine } from "@/components/evidence-basis";
import { ArticleTable } from "./article-table";
import { ArticleCorrectionTable } from "./article-correction-table";
import { ArticleFilmstrip } from "./article-filmstrip";
import { illustrationView } from "@/data/film-illustrations";
import type {
  ArticleBlock,
  ArticleMeasurementRef,
  ArticleSection,
  DecisionModule,
  EvidenceRecord,
} from "@/lib/film-package";
import type { ArticleMeasurementView } from "@/lib/film-article";
import { withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";
import {
  evidenceBasisMaterialLabels,
  evidenceBasisOutcomeLabels,
} from "@/lib/presentation-labels";
import { formatTimecode as defaultFormatTimecode } from "@/lib/timecode";
import type {
  EvidenceLensPayload,
  LensSceneItem,
  LensSourceItem,
} from "@/lib/evidence-lens";
import { EvidenceLensProvider } from "@/components/telescopic/evidence-lens-provider";
import { ArticleStillLightbox } from "@/components/telescopic/article-still-lightbox";

export type ArticleContextSourceSummary = {
  id: string;
  url: string;
  label: string;
  publisher: string;
};

export function measurementRefKey(ref: ArticleMeasurementRef): string {
  return `${ref.table}:${ref.id}`;
}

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

function ArticleDuel({
  block,
  evidenceById,
  spoilerLevel,
  formatTimecode,
  evidenceBasePath,
}: {
  block: Extract<ArticleBlock, { kind: "duel" }>;
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  spoilerLevel: SpoilerLevel;
  formatTimecode: (seconds: number) => string;
  evidenceBasePath: string;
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
                const evidenceHref = `${withSpoilerQuery(evidenceBasePath, spoilerLevel)}#evidence-${record.id}`;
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
  evidenceBasePath,
}: {
  block: ArticleBlock;
  sectionId: string;
  blockIndex: number;
  stillIndexByKey: ReadonlyMap<string, number>;
  filmSlug: string;
  spoilerLevel: SpoilerLevel;
  describeMeasurement: (ref: ArticleMeasurementRef) => ArticleMeasurementView | undefined;
  evidenceById?: ReadonlyMap<string, EvidenceRecord>;
  contextSourcesById?: ReadonlyMap<string, ArticleContextSourceSummary>;
  formatTimecode: (seconds: number) => string;
  evidenceBasePath: string;
}) {
  switch (block.kind) {
    case "duel":
      return (
        <ArticleDuel
          block={block}
          evidenceById={evidenceById}
          spoilerLevel={spoilerLevel}
          formatTimecode={formatTimecode}
          evidenceBasePath={evidenceBasePath}
        />
      );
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
            const evidenceHref = `${withSpoilerQuery(evidenceBasePath, spoilerLevel)}#evidence-${record.id}`;
            return (
              <p className="articleSupportSingle">
                <a href={evidenceHref}>
                  Опора · {record.timestampSeconds === undefined ? "—" : formatTimecode(record.timestampSeconds)} · {record.label}
                  {record.basis?.material === "clip-frames" ? " · отдельные кадры фрагмента" : ""}
                  {!record.basis ? " · основа не записана" : record.basis.outcome !== "seen" ? ` · ${evidenceBasisOutcomeLabels[record.basis.outcome]}` : ""}
                </a>{" "}
                <button
                  type="button"
                  className="telescopicLensChip"
                  data-evidence-lens={record.id}
                >
                  Карточка
                </button>
              </p>
            );
          })() : supports.length > 1 ? (
            <details className="articleSupport">
              <summary>
                {supports.length === 1 ? "Опора этого абзаца" : `Опоры этого абзаца · ${supports.length}`}
              </summary>
              <ul>
                {supports.map((record, index) => {
                  const evidenceHref = `${withSpoilerQuery(evidenceBasePath, spoilerLevel)}#evidence-${record.id}`;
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
    case "timeline": {
      const filmstripItems = block.items.flatMap((item, index) => {
        if (!item.still) return [];
        const stillIndex = stillIndexByKey.get(`${sectionId}:${blockIndex}:${index}`);
        if (stillIndex === undefined) return [];
        return [
          {
            id: `${block.id}-${index}`,
            timecode: formatTimecode(item.timestampSeconds),
            title: item.label,
            stillIndex,
          },
        ];
      });
      return (
        <>
          <ArticleFilmstrip items={filmstripItems} />
          <ol className="articleTimeline" aria-label="Опорные точки разбора">
          {block.items.map((item, index) => (
            <li key={index}>
              <span className="articleTimecode">{formatTimecode(item.timestampSeconds)}</span>
              <p>{item.label}</p>
              {(() => {
                const record = evidenceById?.get(item.evidenceId);
                if (!record) return null;
                const evidenceHref = `${withSpoilerQuery(evidenceBasePath, spoilerLevel)}#evidence-${record.id}`;
                if (record.basis?.material === "clip-frames") {
                  return (
                    <div className="articleTimelineBasis">
                      <a className="articleTimelineBasisLabel" href={evidenceHref}>{record.label}</a>
                      <button
                        type="button"
                        className="telescopicLensChip"
                        data-evidence-lens={record.id}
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
                        <img
                          src={item.still.src}
                          width={item.still.width}
                          height={item.still.height}
                          alt={item.still.alt}
                          loading="lazy"
                          decoding="async"
                        />
                      </picture>
                      {stillIndex !== undefined ? (
                        <button
                          type="button"
                          className="articleStillZoomBtn"
                          data-still-open={stillIndex}
                        >
                          Увеличить кадр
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
        </>
      );
    }
    case "measurement": {
      const view = describeMeasurement(block.measurement);
      return view ? <MeasurementFigure view={view} text={block.text} /> : null;
    }
    case "measurement-table":
      return (
        <ArticleTable blockId={block.id} caption={block.caption}>
          <thead>
            <tr>
              {block.columns.map((column) => (
                <th key={column} scope="col">{column}</th>
              ))}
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
      return (
        <ArticleCorrectionTable
          block={block}
          filmSlug={filmSlug}
          spoilerLevel={spoilerLevel}
          evidenceById={evidenceById}
          describeMeasurement={describeMeasurement}
          evidenceBasePath={evidenceBasePath}
        />
      );
  }
}

export function ArticleSectionsClient({
  visibleSections,
  decisions,
  filmSlug,
  filmTitle,
  spoilerLevel,
  evidenceBasePath,
  moduleHeadings,
  evidenceRecords,
  contextSources,
  measurementsByKey,
  lensScenes,
  lensSources,
  researchDraft,
}: {
  visibleSections: ArticleSection[];
  decisions: DecisionModule[];
  filmSlug: string;
  filmTitle: string;
  spoilerLevel: SpoilerLevel;
  evidenceBasePath: string;
  moduleHeadings?: Record<string, string>;
  evidenceRecords: EvidenceRecord[];
  contextSources: ArticleContextSourceSummary[];
  measurementsByKey: Record<string, ArticleMeasurementView>;
  lensScenes?: LensSceneItem[];
  lensSources?: LensSourceItem[];
  researchDraft?: boolean;
}) {
  const evidenceById = useMemo(
    () => new Map(evidenceRecords.map((record) => [record.id, record])),
    [evidenceRecords],
  );
  const contextSourcesById = useMemo(
    () => new Map(contextSources.map((source) => [source.id, source])),
    [contextSources],
  );
  const stillIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    let nextStillIndex = 0;
    for (const section of visibleSections) {
      section.blocks.forEach((block, blockIndex) => {
        if (block.kind !== "timeline") return;
        block.items.forEach((item, itemIndex) => {
          if (item.still) {
            map.set(`${section.id}:${blockIndex}:${itemIndex}`, nextStillIndex);
            nextStillIndex += 1;
          }
        });
      });
    }
    return map;
  }, [visibleSections]);

  const describeMeasurement = (ref: ArticleMeasurementRef): ArticleMeasurementView | undefined =>
    measurementsByKey[measurementRefKey(ref)];

  const lensPayload = useMemo<EvidenceLensPayload | null>(() => {
    if (!lensScenes) return null;
    const stillsByEvidenceId: NonNullable<EvidenceLensPayload["stillsByEvidenceId"]> = {};
    for (const section of visibleSections) {
      for (const block of section.blocks) {
        if (block.kind !== "timeline") continue;
        for (const item of block.items) {
          if (!item.still || stillsByEvidenceId[item.evidenceId]) continue;
          stillsByEvidenceId[item.evidenceId] = {
            src: item.still.src,
            avifSrc: item.still.avifSrc,
            width: item.still.width,
            height: item.still.height,
            alt: item.still.alt,
            caption: item.still.caption,
          };
        }
      }
    }
    return {
      filmSlug,
      filmTitle,
      registerBaseHref: withSpoilerQuery(evidenceBasePath, spoilerLevel),
      researchDraft: Boolean(researchDraft),
      records: evidenceRecords,
      scenes: lensScenes,
      sources: lensSources ?? [],
      claimsByEvidenceId: {},
      stillsByEvidenceId: Object.keys(stillsByEvidenceId).length > 0 ? stillsByEvidenceId : undefined,
    };
  }, [
    evidenceBasePath,
    evidenceRecords,
    filmSlug,
    filmTitle,
    lensScenes,
    lensSources,
    researchDraft,
    spoilerLevel,
    visibleSections,
  ]);

  return (
    <>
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
                        href={`${withSpoilerQuery(evidenceBasePath, spoilerLevel)}#${moduleId}`}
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
          {decisions
            .filter((module) => section.moduleIds?.includes(module.id))
            .map((module) => (
              <details className="articleAnalysis articleVerdictContext" key={module.id}>
                <summary>Карта решения: варианты, знание, давление</summary>
                <DecisionModuleView module={module} />
              </details>
            ))}
          <div className="articleBody">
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
                formatTimecode={defaultFormatTimecode}
                evidenceBasePath={evidenceBasePath}
              />
            ))}
          </div>
        </section>
      ))}
      {lensPayload ? (
        <>
          <ArticleStillLightbox />
          <EvidenceLensProvider payload={lensPayload} />
        </>
      ) : null}
    </>
  );
}
