import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilmMediaFrame } from "@/components/film-media-frame";
import { FilmEvidenceMap } from "@/components/film-modules/evidence-map";
import { FilmModuleList, getVisibleFilmModules } from "@/components/film-modules/film-module-renderer";
import { FilmSceneTable } from "@/components/film-modules/scene-table";
import { FilmComparisonView } from "@/components/film-comparison";
import { EvidenceLensProvider } from "@/components/telescopic/evidence-lens-provider";
import { buildEvidenceLensPayload } from "@/lib/evidence-lens";
import { projectFilmComparison } from "@/lib/film-module-projection";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SpoilerDeepLinkGuard } from "@/components/spoiler-deep-link-guard";
import { SpoilerLevelControl } from "@/components/spoiler-level-control";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";
import { getFilmShareAsset } from "@/data/film-share-assets";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { pluralRu } from "@/lib/plural-ru";
import { filmPageMetadata, shareImageFromAsset } from "@/lib/page-metadata";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { canRevealSpoiler, parseSpoilerLevel, withSpoilerQuery } from "@/lib/spoilers";

type FilmPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

const statusLabels = {
  fixture: "фикстура",
  draft: "черновик",
  published: "опубликовано",
} as const;

export const dynamicParams = false;

export function generateStaticParams() {
  const previewContentEnabled = isPreviewContentEnabled();
  return filmPackages
    .filter((filmPackage) => previewContentEnabled || filmPackage.film.status === "published")
    .map((filmPackage) => ({ slug: filmPackage.film.slug }));
}

export async function generateMetadata({ params, searchParams }: FilmPageProps): Promise<Metadata> {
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
    title: page.title,
    description: page.description,
    openGraph: page.openGraph,
    twitter: page.twitter,
    alternates: film.status === "published" ? { canonical: `/films/${film.slug}` } : undefined,
    // A published page is indexable only when the build itself is and the
    // spoiler level is NONE: on a preview deployment or non-NONE spoiler view
    // the route stays noindex while canonical points to the spoiler-free URL.
    robots:
      film.status === "published" && siteIndexingEnabled()
        ? (isDefaultProjection ? undefined : { index: false, follow: siteIndexingEnabled() })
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
  const comparison = projectFilmComparison(filmPackage.comparison, spoilerLevel);
  const hiddenModuleCount = modules.length - visibleModules.length;
  const outlineBase = withSpoilerQuery(pathname, spoilerLevel);
  const characters = visibleModules.find((module) => module.kind === "characters");
  const decision = visibleModules.find((module) => module.kind === "decision");
  const allEvidenceCount = (filmPackage.evidence ?? []).length;
  const visibleEvidence = (filmPackage.evidence ?? []).filter((record) =>
    canRevealSpoiler(spoilerLevel, record.spoilerLevel),
  );
  const allSceneCount = (filmPackage.scenes ?? []).length;
  const visibleScenes = (filmPackage.scenes ?? []).filter((scene) =>
    canRevealSpoiler(spoilerLevel, scene.spoilerLevel),
  );
  const hasVisibleScenes = visibleScenes.length > 0;
  const hasVisibleEvidence = visibleEvidence.length > 0;
  const lensPayload = buildEvidenceLensPayload({
    filmPackage,
    visibleModules,
    spoilerLevel,
    samePageRegister: true,
  });
  const compactModules = visibleModules.map((mod) => {
    switch (mod.kind) {
      case "story":
        return { ...mod, summarySupport: undefined, beats: mod.beats.map((b) => ({ ...b, support: undefined })) };
      case "characters":
        return {
          ...mod,
          characters: mod.characters.map((c) => ({
            ...c,
            profileSupport: c.profileSupport ? { evidenceIds: c.profileSupport.evidenceIds, counterevidenceIds: c.profileSupport.counterevidenceIds } : undefined,
            interpretiveSupport: c.interpretiveSupport ? { evidenceIds: c.interpretiveSupport.evidenceIds, counterevidenceIds: c.interpretiveSupport.counterevidenceIds } : undefined,
          })),
        };
      case "relationship":
        return {
          ...mod,
          summarySupport: undefined,
          events: mod.events.map((e) => ({
            ...e,
            support: e.support ? { evidenceIds: e.support.evidenceIds, counterevidenceIds: e.support.counterevidenceIds } : undefined,
          })),
        };
      case "family-youth":
        return { ...mod, summarySupport: undefined, observations: mod.observations.map((o) => ({ ...o, support: undefined })) };
      case "meaning":
        return {
          ...mod,
          support: undefined,
          additionalReading: mod.additionalReading
            ? { ...mod.additionalReading, support: { evidenceIds: [] } }
            : undefined,
        };
      case "teaching-signals":
        return { ...mod, signals: mod.signals.map((s) => ({ ...s, support: undefined })) };
      case "permission":
        return { ...mod, assessments: mod.assessments.map((a) => ({ ...a, support: undefined })) };
      case "craft":
        return {
          ...mod,
          observations: mod.observations.map((o) => ({
            ...o,
            support: o.support ? { evidenceIds: o.support.evidenceIds, counterevidenceIds: o.support.counterevidenceIds } : undefined,
          })),
          pressureAssessments: mod.pressureAssessments?.map((p) => ({ ...p, support: undefined })),
        };
      case "autopsy":
        return { ...mod, support: undefined, anchors: [] };
      case "decision":
        return {
          ...mod,
          options: mod.options.map((o) => ({ ...o, support: undefined })),
          facts: mod.facts.map((f) => ({ ...f, support: undefined })),
          pressures: mod.pressures.map((p) => ({ ...p, support: undefined })),
          dutiesOrGoods: mod.dutiesOrGoods.map((d) => ({ ...d, support: undefined })),
          editorialJudgment: mod.editorialJudgment ? { ...mod.editorialJudgment, support: undefined } : undefined,
        };
      case "moral-analysis":
        return { ...mod, summarySupport: undefined, events: mod.events.map((e) => ({ ...e, support: undefined })) };
      case "biblical-synthesis":
      case "final-synthesis":
        return { ...mod, support: undefined };
      case "sources-method":
        return {
          ...mod,
          sources: mod.sources.map((s) => ({ id: s.id, kind: s.kind, label: "", locator: s.locator })),
        };
      default:
        return mod;
    }
  });
  const strippedModules = JSON.parse(
    JSON.stringify(compactModules, (key, value) => (key === "spoilerLevel" ? undefined : value)),
  ) as typeof visibleModules;

  return (
    <EvidenceLensProvider payload={lensPayload}>
      <SpoilerDeepLinkGuard spoilerLevel={spoilerLevel} />

      <section className="sectionShell filmPageHero" aria-labelledby="film-title">
        <Breadcrumbs
          trail={[{ label: "Фильмы", href: "/films" }, { label: film.title }]}
        />
        <FilmMediaFrame slug={film.slug} variant="hero" />
        <div className="sectionIndex">Фильм / {researchDraft ? "исследовательский черновик" : statusLabels[film.status]}</div>
        <h1 id="film-title">{film.title}</h1>
        <p className="sectionIntro">{film.premise}</p>
        <div className="meaningGrid">
          <div><span>Год</span><strong>{film.year}</strong></div>
          <div><span>Режиссёр</span><strong>{film.director}</strong></div>
          <div><span>Жанр</span><strong>{film.genre.join(" / ")}</strong></div>
          <div><span>Вопрос</span><strong>{film.thesisQuestion}</strong></div>
        </div>
        {filmPackage.article ? (
          <Link
            className="articleEntryLink"
            href={withSpoilerQuery(`/films/${film.slug}/article`, spoilerLevel)}
          >
            <span>Читать разбор целиком</span>
            <strong>{filmPackage.article.title}</strong>
            <small>{filmPackage.article.standfirst}</small>
          </Link>
        ) : null}
        {getProductionDossier(film.slug) ? (
          <Link
            className="articleEntryLink"
            href={`/films/${film.slug}/making`}
          >
            <span>История создания</span>
            <strong>{getProductionDossier(film.slug)!.title}</strong>
            <small>{getProductionDossier(film.slug)!.standfirst}</small>
          </Link>
        ) : null}
        {researchDraft ? (
          <aside className="researchDraftNotice" aria-label="Статус исследовательского черновика">
            <strong>Исследовательский черновик · вторичные источники · мастер не заблокирован</strong>
            <p>Сцены и таймкоды предварительные. Ни одна из этих опор не считается канонической до воспроизведения по точному просмотренному мастеру, перевода сцен в VERIFIED и повторной привязки доказательств.</p>
          </aside>
        ) : film.status === "fixture" ? (
          <p className="fixtureNotice">Этот маршрут лишь проверяет переиспользуемый рендерер фильмов. Язык фикстуры не несёт опубликованной моральной, психологической или библейской позиции.</p>
        ) : null}
      </section>

      <section className="sectionShell sectionRule filmOutlineSection" aria-labelledby="film-outline-title">
        <div>
          <div className="sectionIndex">Фильм / План</div>
          <h2 id="film-outline-title">Как читать разбор</h2>
          {filmPackage.article || characters || decision || hasVisibleScenes || hasVisibleEvidence ? (
            <nav className="filmReadingPaths" aria-label="Быстрые маршруты чтения">
              <p>Начать с интересующего</p>
              {filmPackage.article ? <Link href={withSpoilerQuery(`/films/${film.slug}/article`, spoilerLevel)}>Текст целиком</Link> : null}
              {characters ? <Link href={`${outlineBase}#${characters.id}`}>По героям</Link> : null}
              {decision ? <Link href={`${outlineBase}#${decision.id}`}>По решениям</Link> : null}
              {hasVisibleScenes ? <Link href={`${outlineBase}#film-scene-table-title`}>По сценам</Link> : null}
              {hasVisibleEvidence ? <Link href={`${outlineBase}#evidence-register-title`}>По опорам</Link> : null}
              {hasVisibleEvidence ? <Link href={withSpoilerQuery(`/films/${film.slug}/evidence`, spoilerLevel)}>Реестр опор (L3)</Link> : null}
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
          ) : null}
        </div>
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
      </section>

      <section className="sectionShell sectionRule" aria-labelledby="spoiler-title">
        <div className="sectionIndex">Платформа / Спойлеры</div>
        <div className="spoilerHeading">
          <div>
            <h2 id="spoiler-title">Показывать только то, что разрешил читатель.</h2>
            <p className="sectionIntro">Видимость модулей и их пунктов вычисляется из того же уровня спойлеров — до рендера аналитического содержимого.</p>
          </div>
          <SpoilerLevelControl pathname={pathname} current={spoilerLevel} />
        </div>
        {hiddenModuleCount > 0 ? (
          <p className="spoilerOmissionNotice" aria-live="polite">По текущему уровню спойлеров скрыт{pluralRu(hiddenModuleCount, "", "ы", "о")} {hiddenModuleCount} {pluralRu(hiddenModuleCount, "аналитический", "аналитических", "аналитических")} {pluralRu(hiddenModuleCount, "модуль", "модуля", "модулей")}.</p>
        ) : (
          <p className="spoilerOmissionNotice" aria-live="polite">Сейчас видны все модули разбора.</p>
        )}
      </section>

      {comparison ? (
        <FilmComparisonView comparison={comparison} />
      ) : filmPackage.comparison ? (
        <section className="sectionShell sectionRule" aria-labelledby="comparison-locked-title">
          <div className="sectionIndex">Battle / Сравнение решений</div>
          <h2 id="comparison-locked-title">Сопоставить выборы после просмотра</h2>
          <p className="sectionIntro">Матрица раскрывает финал фильма. Она появится при выборе уровня «Финал» или «Всё».</p>
          <Link href={withSpoilerQuery(pathname, filmPackage.comparison.spoilerLevel)}>Открыть сравнение со спойлерами к финалу →</Link>
        </section>
      ) : null}

      <FilmSceneTable
        researchDraft={researchDraft}
        totalSceneCount={allSceneCount}
        spoilerLevel={spoilerLevel}
      />

      <FilmEvidenceMap
        compactCards
        totalEvidenceCount={allEvidenceCount}
        researchDraft={researchDraft}
        spoilerLevel={spoilerLevel}
      />

      <FilmModuleList modules={strippedModules} spoilerLevel={spoilerLevel} />
    </EvidenceLensProvider>
  );
}
