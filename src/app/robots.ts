import type { MetadataRoute } from "next";
import { resolveSiteOrigin } from "@/lib/site-publication-policy";
import { siteIndexingEnabled } from "@/lib/site-indexing";

/**
 * Evaluated per request, like the pages it describes. `robots.txt` and
 * `sitemap.xml` describe what is indexable *now*; baking them at build time
 * lets them disagree with a page that reads the same switch at request time.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const indexingEnabled = siteIndexingEnabled();

  if (!indexingEnabled) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  const origin = resolveSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/labs/"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
