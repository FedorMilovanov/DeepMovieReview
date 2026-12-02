import type { Metadata } from "next";
import { fontPreloads } from "@/lib/self-hosted-fonts";
import { ExperienceDiagnostics } from "@/components/experience/experience-diagnostics";
import { ExperienceQualityProvider } from "@/components/experience/experience-quality-provider";
import { MoralLensCursor } from "@/components/moral-lens-cursor";
import { ReaderInitialAnchor } from "@/components/reader-initial-anchor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireFilmPackageBySlug } from "@/data/film-registry";
import { homepageFeaturedFilmSlug, isPreviewContentEnabled } from "@/data/site-config";
import { resolveSiteOrigin } from "@/lib/site-publication-policy";
import { siteIndexingEnabled } from "@/lib/site-indexing";
// This side-effect import executes the fail-closed visual manifest registry assertion.
import "@/data/visual-assets";
// Self-hosted faces with stable URLs, so the two subsets a Russian page paints
// with are preloaded below and the first paint is already the final typography.
import "../styles/fonts.css";
import "../styles/platform.css";
import "../styles/tokens.css";
import "./globals.css";
import "../styles/primitives.css";
import "../styles/homepage.css";
import "../styles/homepage-optics.css";
import "../styles/tilt.css";
import "../styles/route-states.css";
import "../styles/methodology.css";
import "../styles/spoilers.css";
import "../styles/film-article.css";
import "../styles/film-modules.css";
import "../styles/film-verdict.css";
import "../styles/experience.css";

const homepageFilmPackage = requireFilmPackageBySlug(homepageFeaturedFilmSlug);
const previewContentEnabled = isPreviewContentEnabled();

/* Canonical origin for metadata URLs (og:image etc.). Without an explicit
   metadataBase Next falls back to localhost:3000, which social crawlers
   cannot resolve. Pages are statically prerendered, so this is read at
   BUILD time — set DMR_SITE_URL in the deploy build environment. */
const siteOrigin = resolveSiteOrigin();

if (homepageFilmPackage.film.status === "draft" && !previewContentEnabled) {
  throw new Error(
    `Configured homepage feature "${homepageFeaturedFilmSlug}" is draft content. Enable DMR_PREVIEW_CONTENT_ENABLED only for an intentional preview build, or publish/select a safe homepage feature.`,
  );
}

const indexingEnabled = siteIndexingEnabled();

export const viewport = {
  themeColor: "#030303",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: "Глубокие воды",
  title: {
    default: "Глубокие воды — исследование кино через библейскую картину мира",
    template: "%s · Глубокие воды",
  },
  description:
    "Глубокие воды: глубокий анализ кино — история, люди, отношения, идеи, форма, моральная структура и библейский синтез. Сначала фильм — потом вердикт.",
  openGraph: {
    type: "website",
    siteName: "Глубокие воды",
    title: "Глубокие воды — исследование кино через библейскую картину мира",
    description:
      "Исследование кино через библейскую картину мира: сначала фильм — потом вердикт.",
    locale: "ru_RU",
    images: [
      {
        url: "/og-home.png",
        width: 1200,
        height: 630,
        alt: "Deep Waters / Глубокие воды — исследование кино через библейскую картину мира",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Глубокие воды — исследование кино через библейскую картину мира",
    description:
      "Исследование кино через библейскую картину мира: сначала фильм — потом вердикт.",
    images: ["/og-home.png"],
  },
  robots: indexingEnabled
    ? { index: true, follow: true }
    : {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <head>
        {/* Mark scripting active before first paint so CSS can hide the in-flow
            fallback outline and reserve the header trigger slot without layout shift;
            if external *.js bundles error, return empty bodies, or hang without
            hydrating, remove [data-js] so the in-flow outline reappears. Also re-land
            any initial hash on document.fonts.ready if fonts swap before React mounts. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.dataset.js="on";addEventListener("error",function(e){if(e.target&&e.target.tagName==="SCRIPT")delete document.documentElement.dataset.js},true);addEventListener("load",function(){if(!window.__next_f||window.__next_f.push===Array.prototype.push)delete document.documentElement.dataset.js});setTimeout(function(){var s=document.getElementById("reading-outline-slot");if(s&&!s.children.length)delete document.documentElement.dataset.js},3200);document.addEventListener("focusin",function(e){var a=e.target&&e.target.closest?e.target.closest('nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a[href^="#"]'):null;if(a)window.__dmrFallbackOutlineHref=a.getAttribute("href");else if(e.target&&e.target!==document.body&&e.target!==document.documentElement&&!(e.target.closest&&e.target.closest("#reading-outline-slot")))window.__dmrFallbackOutlineHref=null});document.addEventListener("click",function(e){if(document.documentElement.dataset.lensReady==="true"||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var t=e.target&&e.target.closest?e.target.closest("[data-evidence-lens]"):null;if(!t)return;var id=t.getAttribute("data-evidence-lens");if(!id)return;document.documentElement.dataset.pendingEvidenceLens=id;window.__dmrPendingLensTrigger=t;var d=document.querySelector("dialog.telescopicDialog");if(!d)return;var r=document.getElementById("evidence-"+id);var s=t.parentElement&&t.parentElement.querySelector('a[href*="#evidence-'+id+'"]');var l=(s&&s.textContent)||(r&&r.querySelector("strong,h4,h3")&&r.querySelector("strong,h4,h3").textContent)||id;var o=(r&&r.querySelector(".evidenceRegisterObservation,p")&&r.querySelector(".evidenceRegisterObservation,p").textContent)||"";d.setAttribute("data-fallback-text",l.trim()+(o?"\\n\\n"+o.trim():"")+"\\n\\n[Esc — закрыть]");if(!d.open){d.show();if(t.focus)t.focus()}});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&document.documentElement.dataset.lensReady!=="true"){var d=document.querySelector("dialog.telescopicDialog");if(d&&d.open){e.preventDefault();d.close();delete document.documentElement.dataset.pendingEvidenceLens;if(window.__dmrPendingLensTrigger&&window.__dmrPendingLensTrigger.focus)window.__dmrPendingLensTrigger.focus()}}});(function(){if(location.hash.length<=1)return;["wheel","touchstart","pointerdown","keydown"].forEach(function(t){window.addEventListener(t,function(){window.__dmrReaderInput=true},{passive:true,once:true})});var l=function(){if(window.__dmrReaderInput||window.__dmrAnchorMounted||location.hash.length<=1)return;try{var el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(!el)return;for(var p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;el.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"})}catch(_){}};if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){l();requestAnimationFrame(function(){l();requestAnimationFrame(l)})})})();`,
          }}
        />
        {/* The bundler hashes the npm font URLs, so they cannot be named ahead of
            time. Preloading the stable copies removes the fallback-metrics first
            paint: the article title used to collapse 242px -> 145px on swap
            (CLS 0.0896 at 390). These must be real elements in the served head —
            react-dom's preload() only reached the flight payload on a prerendered
            route, where the preload scanner never sees it. */}
        {fontPreloads.map((href) => (
          <link key={href} rel="preload" as="font" type="font/woff2" href={href} crossOrigin="anonymous" />
        ))}
      </head>
      <body>
        {/* Without scripting the streamed route never swaps its fallback, and
            the entrance choreography never runs — both leave the reader on a
            skeleton or on invisible text. `noscript` is the only place a page
            can say "if scripting is off, undo the effects that need it". */}
        <noscript>
          <style>{`
            .heroEnter .eyebrow,
            .heroEnter .heroCopy > *,
            .heroEnter .heroGrid .livingFrame,
            .heroEnter .heroScrollCue { animation: none !important; }
            .tiltSurface[data-tilt-surface] { transform: none !important; }
          `}</style>
        </noscript>
        <a className="skipLink" href="#main">Перейти к содержимому</a>
        <ExperienceQualityProvider>
          <div className="appShell">
            <SiteHeader />
            {/* tabIndex -1 lets the skip link move keyboard focus into main,
                not just scroll to it (WCAG 2.4.1). */}
            <main id="main" tabIndex={-1}>{children}</main>
            <SiteFooter />
          </div>
          {/* Every route owes a deep link its target: hold the landing line
              while fonts and hydration finish moving the page. */}
          <ReaderInitialAnchor />
          <ExperienceDiagnostics />
          <MoralLensCursor />
        </ExperienceQualityProvider>
      </body>
    </html>
  );
}
