import Link from "next/link";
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
          <strong lang="en">CAUSTICS</strong> · Сначала фильм. Доказательства — потом вердикт.
        </p>
        <p>
          Исследование кино через библейскую картину мира: история, люди, смысл,
          моральная аргументация и синтез.
        </p>
      </div>
      <nav className="footerNav" aria-label="Карта сайта">
        <Link href="/films">Фильмы</Link>
        <Link href="/methodology">О журнале</Link>
      </nav>
      <div className="footerMeta">
        <p>Опубликовано: {publishedCount} {pluralRu(publishedCount, "разбор", "разбора", "разборов")}</p>
        <p>© 2026 <span lang="en">CAUSTICS</span> · Черновики не являются опубликованными суждениями.</p>
      </div>
      <ExperienceControls />
    </footer>
  );
}
