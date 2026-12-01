import type { Metadata } from "next";
import { preload } from "react-dom";
import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import "@fontsource-variable/jetbrains-mono";
// РЕД.70 — self-hosted core faces (stable URLs) imported after @fontsource so they
// win for Latin + Cyrillic and can be preloaded below; rare subsets still fall
// back to @fontsource on demand. See src/styles/fonts.css and docs/09 §31.
import "../styles/fonts.css";
import { ExperienceDiagnostics } from "@/components/experience/experience-diagnostics";
import { ExperienceQualityProvider } from "@/components/experience/experience-quality-provider";
import { MoralLensCursor } from "@/components/moral-lens-cursor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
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
import "../styles/film-modules.css";
import "../styles/film-verdict.css";
import "../styles/experience.css";


/* Canonical origin for metadata URLs (og:image etc.). Without an explicit
   metadataBase Next falls back to localhost:3000, which social crawlers
   cannot resolve. Pages are statically prerendered, so this is read at
   BUILD time — set DMR_SITE_URL in the deploy build environment. */
const siteOrigin = resolveSiteOrigin();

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

// РЕД.70 — preload the six core faces so the first paint already uses the real
// fonts (no swap reflow). React 19 hoists these <link rel="preload"> into <head>;
// crossorigin must match the @font-face fetch mode so the preload is reused.
const CORE_FONTS = [
  "inter-latin", "inter-cyrillic",
  "oswald-latin", "oswald-cyrillic",
  "jetbrains-mono-latin", "jetbrains-mono-cyrillic",
] as const;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  for (const name of CORE_FONTS) {
    preload(`/fonts/${name}-wght-normal.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <html lang="ru">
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
          <ExperienceDiagnostics />
          <MoralLensCursor />
        </ExperienceQualityProvider>
      </body>
    </html>
  );
}
