import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { isPreviewContentEnabled, filmStillsServable } from "@/data/site-config";
import { getArticleMeasurementBundle } from "@/data/article-measurements";
import {
  getSceneStudyConfig,
  getSceneStudyStills,
  listSceneStudies,
  resolveStudyIllustration,
} from "@/data/scene-studies";
import { projectSceneStudy, EPISTEMIC_LABELS } from "@/lib/scene-study";
import { parseSpoilerLevel, spoilerLevelName, withSpoilerQuery } from "@/lib/spoilers";
import { siteIndexingEnabled } from "@/lib/site-indexing";
import { SceneStudy } from "@/components/film-study/scene-study";
import { SpoilerLevelControl } from "@/components/spoiler-level-control";
import { Breadcrumbs } from "@/components/breadcrumbs";

type StudyPageProps = {
  params: Promise<{ slug: string; studyId: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  const preview = isPreviewContentEnabled();
  return filmPackages
    .filter((pkg) => preview || pkg.film.status === "published")
    .flatMap((pkg) => listSceneStudies(pkg.film.slug).map((study) => ({ slug: pkg.film.slug, studyId: study.id })));
}

/** The article remains the canonical indexed edition; a scene study is a research instrument. */
export async function generateMetadata({ params }: StudyPageProps): Promise<Metadata> {
  const { slug, studyId } = await params;
  const pkg = getFilmPackageBySlug(slug);
  const config = getSceneStudyConfig(slug, studyId);
  if (!pkg || !config || (pkg.film.status !== "published" && !isPreviewContentEnabled())) return {};
  return {
    title: `${config.title} — ${pkg.film.title}`,
    description: config.standfirst,
    robots: { index: false, follow: pkg.film.status === "published" && siteIndexingEnabled() },
    alternates: { canonical: `/films/${slug}` },
  };
}

export default async function FilmStudyPage({ params, searchParams }: StudyPageProps) {
  const [{ slug, studyId }, query] = await Promise.all([params, searchParams]);
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg || (pkg.film.status !== "published" && !isPreviewContentEnabled())) notFound();
  const config = getSceneStudyConfig(slug, studyId);
  if (!config) notFound();
  const measurements = getArticleMeasurementBundle(slug);
  if (!measurements) notFound();

  const level = parseSpoilerLevel(query.spoilers);
  const pathname = `/films/${slug}/study/${studyId}`;
  const projection = projectSceneStudy(pkg, config, level, {
    formatTimecode: measurements.formatTimecode,
    stillsEnabled: filmStillsServable(),
    stillsByKey: getSceneStudyStills(slug),
    resolveIllustration: resolveStudyIllustration,
    articleHref: `/films/${slug}`,
    evidenceHrefBase: `/films/${slug}`,
  });

  if (projection.state === "missing") notFound();

  if (projection.state === "gated") {
    return (
      <section className="sectionShell studyGate" aria-labelledby="study-gate-title">
        <Breadcrumbs trail={[{ label: "Фильмы", href: "/films" }, { label: pkg.film.title, href: `/films/${slug}` }, { label: "Исследование сцены" }]} />
        <div className="sectionIndex">SCENE STUDY / Порог спойлеров</div>
        <h1 id="study-gate-title">{projection.title}</h1>
        <p className="sectionIntro">
          Это исследование разбирает сцену, которая раскрывает существенный сюжетный поворот «{pkg.film.title}».
          Оно откроется на уровне «{spoilerLevelName(projection.requiredLevel)}» — на вашем сейчас закрыто.
          Поднимите уровень осознанно или начните с чтения статьи без спойлеров.
        </p>
        <div className="studyGateActions">
          <Link className="buttonPrimary" href={withSpoilerQuery(pathname, projection.requiredLevel)}>Открыть исследование · «{spoilerLevelName(projection.requiredLevel)}» →</Link>
          <Link className="studySecondary" href={withSpoilerQuery(`/films/${slug}`, "NONE")}>Читать статью без спойлеров →</Link>
        </div>
      </section>
    );
  }

  const { study } = projection;
  return (
    <>
      <div className="sectionShell studyTopBar">
        <Breadcrumbs trail={[{ label: "Фильмы", href: "/films" }, { label: pkg.film.title, href: withSpoilerQuery(`/films/${slug}`, level) }, { label: "Исследование сцены" }]} />
        <SpoilerLevelControl pathname={pathname} current={level} />
      </div>
      <SceneStudy study={study} />
      <noscript>
        <section className="sectionShell studyNoScript" aria-label="Исследование сцены в режиме чтения">
          <h2>{study.title} — текстовая версия</h2>
          <p>Интерактивная двойная экспозиция требует JavaScript. Ниже то же содержание в обычном режиме чтения.</p>
          {study.beats.map((beat) => (
            <article key={beat.id}>
              <h3>{beat.timecode} · {beat.label}</h3>
              <p>{beat.observation}</p>
              <dl>
                {study.positions.map((position) => (
                  <div key={position.id}>
                    <dt>{position.label} · {EPISTEMIC_LABELS[beat.readings[position.id].status]}</dt>
                    <dd>{beat.readings[position.id].text}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
          <p><Link href={withSpoilerQuery(`/films/${slug}`, level)}>Читать полную статью →</Link></p>
        </section>
      </noscript>
    </>
  );
}
