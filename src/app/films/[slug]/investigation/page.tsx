import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { InvestigationRoot } from "@/components/investigation/investigation-root";
import { getInvestigationData } from "@/lib/truman-investigation";
import { filmPackages, getFilmPackageBySlug } from "@/data/film-registry";
import { filmStillsServable, isPreviewContentEnabled } from "@/data/site-config";
import { siteIndexingEnabled } from "@/lib/site-indexing";

export const dynamicParams = false;

const INVESTIGABLE_SLUG = "the-truman-show";

export function generateStaticParams() {
  const preview = isPreviewContentEnabled();
  return filmPackages
    .filter((filmPackage) => (preview || filmPackage.film.status === "published") && filmPackage.film.slug === INVESTIGABLE_SLUG)
    .map((filmPackage) => ({ slug: filmPackage.film.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug !== INVESTIGABLE_SLUG) return {};
  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage) return {};
  const indexable = filmPackage.film.status === "published" && siteIndexingEnabled();
  return {
    title: "Исследование № 1 — День 10 909 · «Шоу Трумана»",
    description:
      "Интерактивное погружение без спойлеров: шесть опор первого утра Трумана, два прочтения одного кадра и один вопрос, который решает дело.",
    alternates: { canonical: `/films/${slug}/investigation` },
    robots: indexable ? undefined : { index: false, follow: false },
  };
}

export default async function InvestigationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== INVESTIGABLE_SLUG) notFound();

  const filmPackage = getFilmPackageBySlug(slug);
  if (!filmPackage || (filmPackage.film.status !== "published" && !isPreviewContentEnabled())) notFound();

  const data = getInvestigationData();
  if (!data) notFound();

  // Film frames follow the rights switch, not the publication status: the
  // investigation may cite the LOCKED edition, but reproducing a frame of the
  // film itself is the same decision the article makes.
  const stills = filmStillsServable();

  return (
    <>
      <section className="invHero" aria-labelledby="inv-title">
        <div className="invHeroInner">
          <Breadcrumbs trail={[{ label: "Фильмы", href: "/films" }, { label: filmPackage.film.title, href: `/films/${slug}` }, { label: "Исследование № 1" }]} />
          <div className="invHeroGrid">
            <div>
              <p className="invHeroKicker"><span aria-hidden="true">Исследование № 1</span><span aria-hidden="true">·</span><span>Первое утро</span><span aria-hidden="true">·</span><span className="invHeroSafe">Без спойлеров</span></p>
              <h1 id="inv-title">День<br />10&nbsp;909</h1>
              <p className="invHeroStandfirst">
                Десять с лишним тысяч дней он просыпался в одном и том же городе.
                Это утро, в которое улика упала с неба вместе с декорацией.
                Проверьте его сами — до того, как вам расскажут, чем оно обернулось.
              </p>
              <dl className="invHeroMeta">
                <div><dt>Время</dt><dd>≈ 10 минут</dd></div>
                <div><dt>Опоры</dt><dd>6 записей издания LOCKED</dd></div>
                <div><dt>Спойлеры</dt><dd>{"никаких — уровень NONE"}</dd></div>
              </dl>
              <a className="invHeroStart" href="#m-witness">Начать погружение<span aria-hidden="true"> ↓</span></a>
            </div>
            <aside className="invHeroAside" aria-label="О выпуске">
              <p className="invAsideKicker" lang="en">Issue 001 / Film 001</p>
              <p className="invAsideTitle">{filmPackage.film.title}</p>
              <p className="invAsideMeta">{filmPackage.film.year} · {filmPackage.film.director}</p>
              <p className="invAsideNote">
                Исследование строится только на том, что фильм показывает в первое утро:
                кадры, таймкоды и субтитры из записанного издания. Ни одна карточка не раскрывает
                финал и не называет его.
              </p>
              <Link className="invAsideLink" href={`/films/${slug}/article`}>Читать разбор целиком <span aria-hidden="true">→</span></Link>
            </aside>
          </div>
        </div>
      </section>

      <InvestigationRoot data={data} stills={stills} />
    </>
  );
}
