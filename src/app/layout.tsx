import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import "@fontsource-variable/jetbrains-mono";
import { ExperienceDiagnostics } from "@/components/experience/experience-diagnostics";
import { ExperienceQualityProvider } from "@/components/experience/experience-quality-provider";
import { MoralLensCursor } from "@/components/moral-lens-cursor";
import { ReaderInitialAnchor } from "@/components/reader-initial-anchor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireFilmPackageBySlug } from "@/data/film-registry";
import {
  SITE_CREDO,
  SITE_NAME,
  SITE_SUMMARY,
  SITE_TAGLINE,
  SITE_TITLE_LINE,
  SITE_TITLE_SUFFIX,
} from "@/data/site-identity";
import { homepageFeaturedFilmSlug, isPreviewContentEnabled } from "@/data/site-config";
import { resolveSiteOrigin } from "@/lib/site-publication-policy";
import { siteIndexingEnabled } from "@/lib/site-indexing";
// This side-effect import executes the fail-closed visual manifest registry assertion.
import "@/data/visual-assets";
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
import "../styles/movie/conversation.css";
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


export const viewport = {
  themeColor: "#030303",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} — ${SITE_TITLE_LINE}`,
    template: `%s${SITE_TITLE_SUFFIX}`,
  },
  description: `${SITE_NAME}: ${SITE_TAGLINE}. История, люди, отношения, форма, моральная структура и библейский синтез. ${SITE_CREDO}`,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TITLE_LINE}`,
    description: `${SITE_SUMMARY} ${SITE_CREDO}`,
    locale: "ru_RU",
    images: [
      {
        url: "/og-home.png",
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — ${SITE_TITLE_LINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TITLE_LINE}`,
    description: `${SITE_SUMMARY} ${SITE_CREDO}`,
    images: ["/og-home.png"],
  },
  // Read at render time, not at module scope. `siteIndexingEnabled()` depends on
  // process.env, and this module is evaluated once when the build starts, while
  // `/films/[slug]` calls it per request. That split is how robots.txt (baked)
  // and a film page's own robots tag (live) could contradict each other — the
  // exact failure docs/33 says was fixed. One call per render keeps them aligned.
  // A layout cannot emit "index, follow" for pages that do not exist: Next
  // renders not-found under the root layout, so a 404 shipped both this tag and
  // its own noindex. In the served HTML the order was noindex-first, but after
  // hydration the client re-inserted this one in front of it — so a 404 ended up
  // declaring itself indexable. `robots` is therefore opt-in per route (see
  // not-found.tsx and every page that is meant to be indexed), never a blanket
  // layout default that the 404 has to fight.
  robots: siteIndexingEnabled()
    ? undefined
    : {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        {/* A deep link must finish on its target on every route, not near it. */}
        <ReaderInitialAnchor />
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
          <ExperienceDiagnostics />
          <MoralLensCursor />
        </ExperienceQualityProvider>
      </body>
    </html>
  );
}
