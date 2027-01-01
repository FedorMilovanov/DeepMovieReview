import Link from "next/link";
import { SITE_NAME } from "@/data/site-identity";
import { ExperienceControls } from "@/components/experience/experience-controls";
import { filmPackages } from "@/data/film-registry";
import { pluralRu } from "@/lib/plural-ru";

export function SiteFooter() {
  const publishedCount = filmPackages.filter(
    (filmPackage) => filmPackage.film.status === "published",
  ).length;

  return (
    <footer className="siteFooter">
      <div className="footerBrand">
        <p>
          <strong lang="en">{SITE_NAME}</strong> · Кино под капотом
        </p>
        <p>
          Что меняется в знакомой сцене, если посмотреть на неё глазами другого героя?
        </p>
      </div>
      <nav className="footerNav" aria-label="Карта сайта">
        <Link href="/films">Фильмы</Link>
        <Link href="/#heroes">Герои и поступки</Link>
        <Link href="/#articles">Статьи</Link>
        <Link href="/methodology">О журнале</Link>
      </nav>
      <div className="footerMeta">
        <p>Опубликовано: {publishedCount} {pluralRu(publishedCount, "разбор", "разбора", "разборов")}</p>
        <p>© 2026 <span lang="en">{SITE_NAME}</span></p>
      </div>
      <ExperienceControls />
    </footer>
  );
}
