import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FilmComparisonView } from "@/components/film-comparison";
import { FilmEvidenceMap } from "@/components/film-modules/evidence-map";
import { getVisibleFilmModules } from "@/components/film-modules/film-module-renderer";
import { FilmSceneTable } from "@/components/film-modules/scene-table";
import { ReaderInitialAnchor } from "@/components/reader-initial-anchor";
import { SpoilerDeepLinkGuard } from "@/components/spoiler-deep-link-guard";
import { SpoilerLevelControl } from "@/components/spoiler-level-control";
import { EvidenceLensProvider } from "@/components/telescopic/evidence-lens-provider";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { getFilmShareAsset } from "@/data/film-share-assets";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { isPreviewContentEnabled } from "@/data/site-config";
import { buildEvidenceLensPayload, collectModuleSupports } from "@/lib/evidence-lens";
import { projectFilmComparison } from "@/lib/film-module-projection";
import { filmPageMetadata, shareImageFromAsset } from "@/lib/page-metadata";
import { pluralRu } from "@/lib/plural-ru";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { canRevealSpoiler, parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

type EvidencePageProps = {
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

export async function generateMetadata({ params, searchParams }: EvidencePageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const spoilerLevel = parseSpoilerLevel(resolvedSearchParams?.spoilers);
  const isDefaultProjection = spoilerLevel === "NONE";
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage || (filmPackage.film.status !== "published" && !isPreviewContentEnabled())) return {};
  const { film } = filmPackage;
  const shareAsset = getFilmShareAsset(film.slug);
  const page = filmPageMetadata(
    filmPackage,
    shareAsset ? shareImageFromAsset(shareAsset) : undefined,
  );
  return {
    title: `${film.title} — Реестр опор и сцен`,
    description: page.description,
    openGraph: page.openGraph,
    twitter: page.twitter,
    alternates: film.status === "published" ? { canonical: `/films/${film.slug}/evidence` } : undefined,
    robots:
      film.status === "published" && siteIndexingEnabled()
        ? (isDefaultProjection ? undefined : { index: false, follow: siteIndexingEnabled() })
        : { index: false, follow: false },
  };
}

export default async function FilmEvidencePage({ params, searchParams }: EvidencePageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage || (filmPackage.film.status !== "published" && !isPreviewContentEnabled())) notFound();

  const { film, modules } = filmPackage;
  const researchDraft = filmPackage.research?.state === "SECONDARY_SOURCES";
  const spoilerLevel = parseSpoilerLevel(query.spoilers);
  const pathname = `/films/${film.slug}/evidence`;
  const visibleModules = getVisibleFilmModules(modules, spoilerLevel);
  const comparison = projectFilmComparison(filmPackage.comparison, spoilerLevel);
  const comparisonEvidenceIds = new Set(comparison?.sides.flatMap((side) =>
    Object.values(side.cells).flatMap((cell) => cell.evidenceIds ?? []),
  ) ?? []);
  const comparisonEvidence = (filmPackage.evidence ?? []).filter((record) =>
    comparisonEvidenceIds.has(record.id) && canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  const allEvidenceCount = (filmPackage.evidence ?? []).length;
  const visibleEvidence = (filmPackage.evidence ?? []).filter((record) =>
    canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  const visibleEvidenceCount = visibleEvidence.length;
  const hiddenEvidenceCount = allEvidenceCount - visibleEvidenceCount;
  const allSceneCount = (filmPackage.scenes ?? []).length;
  const visibleScenes = (filmPackage.scenes ?? []).filter((scene) =>
    canRevealSpoiler(spoilerLevel, scene.spoilerLevel),
  );
  const claimEntries = visibleModules.flatMap(collectModuleSupports);
  const outlineBase = withSpoilerQuery(pathname, spoilerLevel);
  const hasVisibleScenes = visibleScenes.length > 0;
  const hasVisibleEvidence = visibleEvidenceCount > 0;
  const lensPayload = buildEvidenceLensPayload({
    filmPackage,
    visibleModules,
    spoilerLevel,
    samePageRegister: true,
    registerRoutePath: pathname,
  });

  return (
    <EvidenceLensProvider payload={lensPayload}>
      <SpoilerDeepLinkGuard spoilerLevel={spoilerLevel} />
      <ReaderInitialAnchor />

      <section className="sectionShell filmPageHero" aria-labelledby="film-evidence-page-title">
        <Breadcrumbs
          trail={[
            { label: "Фильмы", href: "/films" },
            { label: film.title, href: withSpoilerQuery(`/films/${film.slug}`, spoilerLevel) },
            { label: "Реестр опор" },
          ]}
        />
        <div className="sectionIndex">Слой L3 / Компактный справочник по сценам и опорам</div>
        <h1 id="film-evidence-page-title">{film.title}: реестр опор и сцен</h1>
        <p className="sectionIntro">{film.premise}</p>
        <div className="articleHeaderLinks">
          {filmPackage.article ? (
            <Link
              className="microLabel"
              href={withSpoilerQuery(`/films/${film.slug}/article`, spoilerLevel)}
            >
              ← Читать разбор
            </Link>
          ) : null}
          <Link
            className="microLabel"
            href={withSpoilerQuery(`/films/${film.slug}`, spoilerLevel)}
          >
            ← Досье фильма
          </Link>
          {getProductionDossier(film.slug) ? (
            <Link className="microLabel" href={`/films/${film.slug}/making`}>
              История создания →
            </Link>
          ) : null}
        </div>
        {researchDraft ? (
          <aside className="researchDraftNotice" aria-label="Статус исследовательского черновика">
            <strong>Исследовательский черновик · вторичные источники · мастер не заблокирован</strong>
            <p>Сцены и таймкоды предварительные. Ни одна из этих опор не считается канонической до воспроизведения по точному просмотренному мастеру, перевода сцен в VERIFIED и повторной привязки доказательств.</p>
          </aside>
        ) : null}
      </section>

      <section className="sectionShell sectionRule filmOutlineSection" aria-labelledby="film-outline-title">
        <div>
          <div className="sectionIndex">Реестр / Четыре ракурса</div>
          <h2 id="film-outline-title">Навигация по доказательной базе</h2>
          <nav className="filmReadingPaths" aria-label="Быстрые маршруты реестра">
            <p>Перейти к виду</p>
            {hasVisibleScenes ? <Link href={`${outlineBase}#film-scene-table-title`}>По сценам</Link> : null}
            {hasVisibleEvidence ? <Link href={`${outlineBase}#evidence-map-title`}>По тезисам</Link> : null}
            {hasVisibleEvidence ? <Link href={`${outlineBase}#evidence-register-title`}>Полный реестр</Link> : null}
            {comparison ? (
              <Link href={`${outlineBase}#${comparison.id}`}>Сравнение выборов</Link>
            ) : filmPackage.comparison ? (
              <Link href={`${outlineBase}#comparison-locked-title`}>Сравнение выборов</Link>
            ) : null}
            {hasVisibleEvidence ? (
              <a
                className="telescopicExplorerTrigger"
                href={`${outlineBase}#evidence-register-title`}
                data-evidence-explorer="true"
              >
                Опоры по слоям · {lensPayload.records.length}
              </a>
            ) : null}
          </nav>
        </div>
      </section>

      <section className="sectionShell sectionRule" aria-labelledby="spoiler-title">
        <div className="sectionIndex">Платформа / Спойлеры</div>
        <div className="spoilerHeading">
          <div>
            <h2 id="spoiler-title">Показывать только то, что разрешил читатель.</h2>
            <p className="sectionIntro">Сцены, опоры и матрица выборов фильтруются на сервере по выбранному уровню спойлеров.</p>
          </div>
          <SpoilerLevelControl pathname={pathname} current={spoilerLevel} />
        </div>
        {hiddenEvidenceCount > 0 ? (
          <p className="spoilerOmissionNotice" aria-live="polite">
            По текущему уровню спойлеров скрыт{pluralRu(hiddenEvidenceCount, "а", "ы", "о")} {hiddenEvidenceCount} {pluralRu(hiddenEvidenceCount, "опора", "опоры", "опор")} из {allEvidenceCount}.
          </p>
        ) : (
          <p className="spoilerOmissionNotice" aria-live="polite">Сейчас видны все {allEvidenceCount} проверенных опор.</p>
        )}
      </section>

      <FilmSceneTable
        researchDraft={researchDraft}
        totalSceneCount={allSceneCount}
        spoilerLevel={spoilerLevel}
      />

      <FilmEvidenceMap
        compactCards
        entries={claimEntries}
        totalEvidenceCount={allEvidenceCount}
        researchDraft={researchDraft}
        spoilerLevel={spoilerLevel}
      />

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
    </EvidenceLensProvider>
  );
}
