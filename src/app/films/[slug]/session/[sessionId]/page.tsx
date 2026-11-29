import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { filmPackages, getFilmPackageBySlug, getFilmSessionDefinition, getFilmSessions } from "@/data/film-registry";
import { isPreviewContentEnabled } from "@/data/site-config";
import { canRevealSpoiler, parseSpoilerLevel } from "@/lib/spoilers";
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
    title: unlocked
      ? `${definition.number} · ${definition.title} — ${filmPackage.film.title}`
      : `${definition.number} · сеанс наблюдения — ${filmPackage.film.title}`,
    description: unlocked
      ? definition.standfirst
      : `Сеанс наблюдения по фильму «${filmPackage.film.title}». Материал открывается на следующем уровне.`,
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
