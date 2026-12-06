import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { filmPackages, getFilmPackageBySlug, getFilmSessionDefinition, getFilmSessions } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";
import { canRevealSpoiler, parseSpoilerLevel, spoilerLevelName } from "@/lib/spoilers";
import { SessionScreen } from "../session-screen";

type SessionPageProps = {
  params: Promise<{ slug: string; sessionId: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

export const dynamicParams = false;

/** Every session of every published film, so a new instrument is a data edit. */
export function generateStaticParams() {
  const preview = isPreviewContentEnabled();
  return filmPackages.flatMap((filmPackage) => {
    if (filmPackage.film.status !== "published" && !preview) return [];
    return getFilmSessions(filmPackage.film.slug).map((session) => ({
      slug: filmPackage.film.slug,
      sessionId: session.id,
    }));
  });
}

export async function generateMetadata({ params, searchParams }: SessionPageProps): Promise<Metadata> {
  const [{ slug, sessionId }, query] = await Promise.all([params, searchParams]);
  const filmPackage = getFilmPackageBySlug(slug);
  const definition = getFilmSessionDefinition(slug, sessionId);
  if (!filmPackage || !definition) return {};
  const unlocked = canRevealSpoiler(parseSpoilerLevel(query.spoilers), definition.minSpoilerLevel);
  return {
    // The layout appends « · <site name> », and the site's own budget for a
    // title is 49 characters: the film's name lives in the description, where
    // it costs nothing.
    //
    // A locked session withholds its own title here for the same reason the gate
    // withholds it in the body — the scene's name is the spoiler. The sibling
    // first-session route has done this from the start; this one printed the
    // title at «без спойлеров», so the same instrument made two different
    // promises through `<title>`. The level is named, not only implied, so a
    // reader who lands here from a share card knows what it will cost.
    title: unlocked
      ? `${definition.number} · ${definition.title}`
      : `${definition.number} · сеанс наблюдения`,
    description: unlocked
      ? definition.standfirst
      : `Сеанс наблюдения по фильму «${filmPackage.film.title}». Открывается на уровне «${spoilerLevelName(definition.minSpoilerLevel)}».`,
    robots: { index: false, follow: filmPackage.film.status === "published" },
    alternates: { canonical: `/films/${slug}` },
  };
}

export default async function FilmSessionByIdPage({ params, searchParams }: SessionPageProps) {
  const [{ slug, sessionId }, query] = await Promise.all([params, searchParams]);
  const definition = getFilmSessionDefinition(slug, sessionId);
  if (!definition) notFound();
  return <SessionScreen slug={slug} sessionId={sessionId} spoilers={typeof query.spoilers === "string" ? query.spoilers : query.spoilers?.[0]} />;
}
