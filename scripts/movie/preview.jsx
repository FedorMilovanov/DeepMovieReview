import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { ExperienceQualityProvider } from "@/components/experience/experience-quality-provider";
import { Screen } from "@/components/movie/screen";
import { SiteHeader } from "@/components/site-header";
import { ObservatoryHero } from "@/components/home/observatory-hero";
import { SixLenses } from "@/components/home/six-lenses";
import { loadEdition, book, archive } from "@/components/movie/load-edition";

const { films, drafts, booth } = archive;
function route() {
  const hash = location.hash;
  return hash === "#read" ? "chapter" : /^#scene-/.test(hash) ? "watch" : "home";
}
function Studio({ initial }) {
  const [page, go] = useState(route);
  useEffect(() => {
    let frame;
    function changed() {
      go(route());
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.getElementById(location.hash.slice(1));
        if (target) {
          target.scrollIntoView({ block: "start", behavior: "instant" });
          target.focus({ preventScroll: true });
        } else window.scrollTo({ top: 0, behavior: "instant" });
      });
    }
    window.addEventListener("hashchange", changed);
    changed();
    return () => {
      window.removeEventListener("hashchange", changed);
      cancelAnimationFrame(frame);
    };
  }, []);
  if (page !== "home")
    return (
      <main className="movieReader">
        <Screen key={page} book={book} initial={initial} localChapters openChapter={page === "chapter"} />
      </main>
    );
  return (
    <div className="appShell" id="home">
      <SiteHeader />
      <main>
        <ObservatoryHero artwork={archive.artwork} films={films} issue={book} prints={booth} preview={drafts} />
        <div id="method" tabIndex={-1}>
          <SixLenses film={films.find((f) => f.slug === book.slug)} />
        </div>
      </main>
    </div>
  );
}

loadEdition(book.slug, 0).then((initial) =>
  createRoot(document.querySelector("#movie")).render(
    <ExperienceQualityProvider>
      <Studio initial={initial} />
    </ExperienceQualityProvider>,
  ),
);
