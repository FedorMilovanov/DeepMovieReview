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
            __html: `document.documentElement.dataset.js="on";addEventListener("error",function(e){if(e.target&&e.target.tagName==="SCRIPT")delete document.documentElement.dataset.js},true);(function(D,W){var R=D.documentElement,A="addEventListener",Q=function(s,p){return(p||D).querySelector(s)},C=function(e,s){return e.target&&e.target.closest?e.target.closest(s):null};W[A]("load",function(){if(!W.__next_f||W.__next_f.push===[].push)delete R.dataset.js});setTimeout(function(){var s=D.getElementById("reading-outline-slot");if(s&&!s.children.length)delete R.dataset.js},3200);D[A]("focusin",function(e){var a=C(e,'nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a[href^="#"]');if(a){W.__dmrFallbackOutlineHref=a.getAttribute("href");W.__dmrFallbackOutlineActivated=null}else if(e.target&&e.target!==D.body&&e.target!==R&&!C(e,"#reading-outline-slot"))W.__dmrFallbackOutlineHref=null});D[A]("click",function(e){if(R.dataset.lensReady==="true"||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var fa=C(e,'nav.articleOutline[aria-label="Разделы статьи без JavaScript"] a[href^="#"]');if(fa){var fh=fa.getAttribute("href");W.__dmrFallbackOutlineHref=null;W.__dmrFallbackOutlineActivated=fh;requestAnimationFrame(function(){var s=fh&&D.getElementById(fh.slice(1)),h=s&&Q("h2[tabindex]",s);if(h)h.focus({preventScroll:true})});return}var d=Q("dialog.telescopicDialog");if(d&&d.open){var fl=C(e,"[data-telescopic-fallback-link]");if(fl){var lh=fl.getAttribute("href")||"";W.__dmrSkipLensRestore=true;delete R.dataset.pendingEvidenceLens;d.close();if(lh.charAt(0)==="#"){var lt=D.getElementById(lh.slice(1));if(lt){for(var lp=lt.parentElement;lp;lp=lp.parentElement)if(lp.tagName==="DETAILS")lp.open=true;requestAnimationFrame(function(){lt.scrollIntoView({block:"start",inline:"nearest"});lt.focus({preventScroll:true})})}}return}if(e.target===d||C(e,"[data-telescopic-fallback-close]")){e.preventDefault();d.close();return}}var t=C(e,"[data-evidence-lens]");if(!t||!d)return;var id=t.getAttribute("data-evidence-lens");if(!id)return;R.dataset.pendingEvidenceLens=id;W.__dmrPendingLensTrigger=t;var l="",o="";try{var raw=(W.__next_f||[]).map(function(c){return c&&c[1]||""}).join(""),i=raw.indexOf('"id":"'+id+'"');if(i!==-1){var u=raw.slice(i,i+1400),ml=u.match(/"label":"((?:\\\\.|[^"\\\\])*)"/),mo=u.match(/"observation":"((?:\\\\.|[^"\\\\])*)"/);if(ml)l=JSON.parse('"'+ml[1]+'"');if(mo)o=JSON.parse('"'+mo[1]+'"')}}catch(_){}var r=D.getElementById("evidence-"+id),s=t.parentElement&&Q('a[href*="#evidence-'+id+'"]',t.parentElement);if(!l){var th=r&&Q("th[scope='row']",r);l=(th&&th.childNodes[0]&&th.childNodes[0].textContent)||(s&&s.textContent)||id}if(!o){var op=r&&Q(".evidenceRegisterObservation,p",r);o=(op&&op.textContent)||""}l=l.trim();o=o.trim();var h=Q("[data-telescopic-fallback-title]",d),b=Q("[data-telescopic-fallback-body]",d),a=Q("[data-telescopic-fallback-link]",d),c=Q("[data-telescopic-fallback-close]",d);if(h)h.textContent=l;if(b)b.textContent=o;if(a)a.setAttribute("href",(s&&s.getAttribute("href"))||(r?"#evidence-"+id:"/films/the-truman-show/evidence"+location.search+"#evidence-"+id));d.setAttribute("data-fallback-text",l+(o?"\\n\\n"+o:""));if(!d.open)d.showModal();if(c)c.focus()});D[A]("close",function(e){if(R.dataset.lensReady!=="true"&&e.target===Q("dialog.telescopicDialog")){delete R.dataset.pendingEvidenceLens;if(W.__dmrSkipLensRestore){W.__dmrSkipLensRestore=false;return}if(W.__dmrPendingLensTrigger)W.__dmrPendingLensTrigger.focus()}},true);if(location.hash.length>1){["wheel","touchstart","pointerdown","keydown"].forEach(function(t){W[A](t,function(){W.__dmrReaderInput=true},{passive:true,once:true})});var l=function(){if(W.__dmrReaderInput||W.__dmrAnchorMounted||location.hash.length<=1)return;try{var el=D.getElementById(decodeURIComponent(location.hash.slice(1)));if(!el)return;for(var p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;el.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"})}catch(_){}};if(D.fonts&&D.fonts.ready)D.fonts.ready.then(function(){l();requestAnimationFrame(function(){l();requestAnimationFrame(l)})})}})(document,window);`,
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
