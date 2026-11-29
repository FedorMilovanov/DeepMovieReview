import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilmDossierEntry } from "@/components/film-dossier-entry";
import { FilmReaderNavigation } from "@/components/film-reader-navigation";
import { SceneInvestigation } from "@/components/scene-investigation";
import { projectSceneExample } from "@/lib/homepage-projection";
import navigationStyles from "@/components/film-reader-navigation.module.css";
import { FilmInvestigations } from "@/components/film-investigations";
import { projectFilmInvestigations } from "@/lib/film-investigations";
import { FilmEvidenceMap } from "@/components/film-modules/evidence-map";
import { FilmModuleList, getVisibleFilmModules } from "@/components/film-modules/film-module-renderer";
import { FilmSceneTable } from "@/components/film-modules/scene-table";
import { FilmComparisonView } from "@/components/film-comparison";
import { projectFilmComparison } from "@/lib/film-module-projection";
import { SpoilerDeepLinkGuard } from "@/components/spoiler-deep-link-guard";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { filmStillsServable, isPreviewContentEnabled } from "@/data/site-config";
import { getFilmShareAsset } from "@/data/film-share-assets";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { formatTimecode } from "@/lib/timecode";
import { filmPageMetadata, shareImageFromAsset } from "@/lib/page-metadata";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { canRevealSpoiler, parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

type FilmPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  const previewContentEnabled = isPreviewContentEnabled();
  return filmPackages
    .filter((filmPackage) => previewContentEnabled || filmPackage.film.status === "published")
    .map((filmPackage) => ({ slug: filmPackage.film.slug }));
}

export async function generateMetadata({ params }: FilmPageProps): Promise<Metadata> {
  const { slug } = await params;
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage || (filmPackage.film.status !== "published" && !isPreviewContentEnabled())) return {};
  const { film } = filmPackage;
  const shareAsset = getFilmShareAsset(film.slug);
  const page = filmPageMetadata(
    filmPackage,
    shareAsset ? shareImageFromAsset(shareAsset) : undefined,
  );
  return {
    title: page.title,
    description: page.description,
    openGraph: page.openGraph,
    twitter: page.twitter,
    alternates: film.status === "published" ? { canonical: `/films/${film.slug}` } : undefined,
    // A published page is indexable only when the build itself is: on a preview
    // deployment the layout's noindex must not be dropped by this route.
    robots:
      film.status === "published" && siteIndexingEnabled()
        ? undefined
        : { index: false, follow: false },
  };
}

export default async function FilmPage({ params, searchParams }: FilmPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage || (filmPackage.film.status !== "published" && !isPreviewContentEnabled())) notFound();

  const { film, modules } = filmPackage;
  const researchDraft = filmPackage.research?.state === "SECONDARY_SOURCES";
  const spoilerLevel = parseSpoilerLevel(query.spoilers);
  const pathname = `/films/${film.slug}`;
  const visibleModules = getVisibleFilmModules(modules, spoilerLevel);
  const sourceRecords = visibleModules.flatMap((module) => module.kind === "sources-method" ? module.sources : []);
  const comparison = projectFilmComparison(filmPackage.comparison, spoilerLevel);
  const comparisonEvidenceIds = new Set(comparison?.sides.flatMap((side) =>
    Object.values(side.cells).flatMap((cell) => cell.evidenceIds ?? []),
  ) ?? []);
  const comparisonEvidence = (filmPackage.evidence ?? []).filter((record) =>
    comparisonEvidenceIds.has(record.id) && canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  const hiddenModuleCount = modules.length - visibleModules.length;
  const outlineBase = withSpoilerQuery(pathname, spoilerLevel);
  const characters = visibleModules.find((module) => module.kind === "characters");
  const decision = visibleModules.find((module) => module.kind === "decision");
  const hasVisibleScenes = (filmPackage.scenes ?? []).some((scene) => canRevealSpoiler(spoilerLevel, scene.spoilerLevel));
  const hasVisibleEvidence = (filmPackage.evidence ?? []).some((record) => canRevealSpoiler(spoilerLevel, record.spoilerLevel));
  const investigations = projectFilmInvestigations(modules, spoilerLevel);
  const sceneExample = projectSceneExample(filmPackage, filmStillsServable());
  const inquiryIds = new Set(sceneExample?.readings.flatMap((reading) => [...reading.evidence, ...reading.counterevidence].map((record) => record.id)) ?? []);
  const inquiryEvidence = (filmPackage.evidence ?? []).filter((record) => inquiryIds.has(record.id) && canRevealSpoiler("NONE", record.spoilerLevel));
  const readingLinks = [
    ...(sceneExample ? [{ href: "#film-inquiry", label: "Исследовать сцену" }] : []),
    ...(characters ? [{ href: `#${characters.id}`, label: "Герои" }] : []),
    ...(decision ? [{ href: `#${decision.id}`, label: "Трудный выбор" }] : []),
    ...(hasVisibleScenes ? [{ href: "#film-scene-table-title", label: "Сцены" }] : []),
    ...(hasVisibleEvidence ? [{ href: "#evidence-register-title", label: "Доказательства" }] : []),
  ];
  const moduleContext = {
    evidenceById: new Map((filmPackage.evidence ?? []).map((record) => [record.id, record])),
    formatTimecode,
    spoilerLevel,
    sourcesById: new Map(sourceRecords.map((source) => [source.id, source])),
  };

  return (
    <>
      <SpoilerDeepLinkGuard spoilerLevel={spoilerLevel} />

      <FilmDossierEntry
        film={film}
        articleHref={filmPackage.article ? withSpoilerQuery(`/films/${film.slug}/article`, spoilerLevel) : undefined}
        makingHref={getProductionDossier(film.slug) ? `/films/${film.slug}/making` : undefined}
        startHref={sceneExample ? "#film-inquiry" : investigations.length ? "#film-investigations" : "#film-outline-title"}
      />
      {researchDraft || film.status === "fixture" ? <div className={`sectionShell ${navigationStyles.notice}`}>
        {researchDraft ? (
          <aside className="researchDraftNotice" aria-label="Статус исследовательского черновика">
            <strong>Исследовательский черновик · вторичные источники · мастер не заблокирован</strong>
            <p>Сцены и таймкоды предварительные. Ни одна из этих опор не считается канонической до воспроизведения по точному просмотренному мастеру, перевода сцен в VERIFIED и повторной привязки доказательств.</p>
          </aside>
        ) : film.status === "fixture" ? (
          <p className="fixtureNotice">Этот маршрут лишь проверяет переиспользуемый рендерер фильмов. Язык фикстуры не несёт опубликованной моральной, психологической или библейской позиции.</p>
        ) : null}
      </div> : null}
      <FilmReaderNavigation pathname={pathname} level={spoilerLevel} hiddenModuleCount={hiddenModuleCount} links={readingLinks} />
      {sceneExample ? <SceneInvestigation example={sceneExample} evidence={inquiryEvidence} /> : null}

      <FilmInvestigations
        key={`${film.slug}:${spoilerLevel}`}
        investigations={investigations}
      />

      <section className={`sectionShell ${navigationStyles.outline}`} aria-labelledby="film-outline-title">
        <details>
          <summary><h2 id="film-outline-title">Все разделы разбора</h2><span>Открыть оглавление ↓</span></summary>
          <nav className="filmOutline" aria-label={`${film.title}: разделы разбора`}>
            {comparison ? <Link href={`${outlineBase}#${comparison.id}`}><span>↗</span><strong>Battle / Сравнение</strong><small>{comparison.heading}</small></Link> : null}
            {visibleModules.map((filmModule, index) => (
              <Link key={filmModule.id} href={`${outlineBase}#${filmModule.id}`} scroll>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{filmModule.eyebrow ?? filmModule.kind}</strong>
                <small>{filmModule.heading}</small>
              </Link>
            ))}
          </nav>
        </details>
      </section>

      <FilmModuleList context={moduleContext} modules={visibleModules} />

      {comparison ? (
        <FilmComparisonView comparison={comparison} evidence={comparisonEvidence} />
      ) : filmPackage.comparison ? (
        <section className="sectionShell sectionRule" aria-labelledby="comparison-locked-title">
          <div className="sectionIndex">Battle / Сравнение решений</div>
          <h2 id="comparison-locked-title">Сопоставить выборы после просмотра</h2>
          <p className="sectionIntro">Матрица раскрывает финал фильма. Она появится при выборе уровня «Финал» или «Всё».</p>
          <Link href={withSpoilerQuery(pathname, filmPackage.comparison.spoilerLevel)}>Открыть сравнение со спойлерами к финалу →</Link>
        </section>
      ) : null}

      <FilmSceneTable
        evidence={filmPackage.evidence ?? []}
        researchDraft={researchDraft}
        scenes={filmPackage.scenes ?? []}
        spoilerLevel={spoilerLevel}
      />

      <FilmEvidenceMap
        evidence={filmPackage.evidence ?? []}
        modules={visibleModules}
        researchDraft={researchDraft}
        scenes={filmPackage.scenes ?? []}
        sources={sourceRecords}
        spoilerLevel={spoilerLevel}
      />

    </>
  );
}
