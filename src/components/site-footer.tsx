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
          <strong>Caustics</strong> · Beyond the frame · Сначала фильм. Доказательства — потом вердикт.
        </p>
        <p>
          Исследование кино через библейскую картину мира: история, люди, смысл,
          моральная аргументация и синтез.
        </p>
        {/* Why the journal is called that, in the one place where the answer
            belongs. The phrase is etymology here, not a second name: it never
            appears in the tab, the share card or the wordmark. */}
        <p className="footerEtymology">
          Имя — каустика: свет, который вода рисует на дне. По-русски тот же образ
          зовётся «глубокие воды».
        </p>
      </div>
      <nav className="footerNav" aria-label="Карта сайта">
        <Link href="/films">Фильмы</Link>
        <Link href="/#lenses">Шесть линз</Link>
        <Link href="/methodology">Методология</Link>
      </nav>
      <div className="footerMeta">
        <p>Опубликовано: {publishedCount} {pluralRu(publishedCount, "разбор", "разбора", "разборов")}</p>
        <p>© 2026 Caustics · Черновики не являются опубликованными суждениями.</p>
      </div>
      <ExperienceControls />
    </footer>
  );
}
