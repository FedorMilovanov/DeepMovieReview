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
import { canRevealSpoiler, parseSpoilerLevel, spoilerLevelName, withSpoilerQuery } from "@/lib/spoilers";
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

/**
 * The article remains the canonical indexed edition; a scene study is a research
 * instrument.
 *
 * Metadata is a projection boundary too, not a preview of the document. The
 * `<title>` and `<meta name="description">` used to print the study's own title
 * and standfirst at every level: at «без спойлеров» a crawler, a chat card or a
 * reader who merely reads the tab got the gated scene summarised in one
 * sentence — the cookie scene at 00:52:56, which the study withholds below
 * «середина фильма». A gate that only hides the body is a hidden panel, not a
 * gate. Below the study's ceiling the metadata now describes the *instrument*
 * and says which level opens it, exactly like the session gate does.
 */
export async function generateMetadata({ params, searchParams }: StudyPageProps): Promise<Metadata> {
  const [{ slug, studyId }, query] = await Promise.all([params, searchParams]);
  const pkg = getFilmPackageBySlug(slug);
  const config = getSceneStudyConfig(slug, studyId);
  if (!pkg || !config || (pkg.film.status !== "published" && !isPreviewContentEnabled())) return {};
  const level = parseSpoilerLevel(query.spoilers);
  const unlocked = canRevealSpoiler(level, config.minimumSpoilerLevel);
  return {
    // A locked study must not name the scene it has not opened either: the title
    // is the same spoiler in a larger typeface.
    title: unlocked
      ? `${config.title} — ${pkg.film.title}`
      : `Исследование сцены — ${pkg.film.title}`,
    description: unlocked
      ? config.standfirst
      : `Инструмент исследования одной сцены «${pkg.film.title}»: одна и та же сцена с нескольких позиций знания. Открывается на уровне «${spoilerLevelName(config.minimumSpoilerLevel)}».`,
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
    // The gate names the level it will actually open at. It used to say
    // «значительные спойлеры» in both the sentence and the button whatever the
    // config declared, and then hand over to a page that unlocked at another
    // rung — the label and the threshold were maintained in two places and had
    // already drifted. `projection.requiredLevel` is the only source here.
    const requiredLabel = spoilerLevelName(projection.requiredLevel);
    return (
      <section className="sectionShell studyGate" aria-labelledby="study-gate-title">
        <Breadcrumbs trail={[{ label: "Фильмы", href: "/films" }, { label: pkg.film.title, href: `/films/${slug}` }, { label: "Исследование сцены" }]} />
        <div className="sectionIndex">SCENE STUDY / Порог спойлеров</div>
        {/* Anchored by the visible section index instead of a second <h1>: a
            reader at a gate is already on the study route, and the document has
            exactly one top-level heading — its own, not "one per page state". */}
        <p className="studyGateEyebrow" id="study-gate-title">Исследование сцены · {pkg.film.title}</p>
        <p className="sectionIntro">
          Это исследование разбирает сцену, которая раскрывает сюжетный поворот «{pkg.film.title}».
          Оно открывается на уровне «{requiredLabel}»; до него инструмент не показывает ни кадр, ни опоры.
        </p>
        <div className="studyGateActions">
          <Link className="buttonPrimary" href={withSpoilerQuery(pathname, projection.requiredLevel)}>Открыть исследование · {requiredLabel} →</Link>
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
