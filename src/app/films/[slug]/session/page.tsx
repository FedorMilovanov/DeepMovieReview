import type { Metadata } from "next";
import { getFilmPackageBySlug, getFilmSessionDefinition } from "@/data/film-registry";
import { canRevealSpoiler, parseSpoilerLevel } from "@/lib/spoilers";
import { SessionScreen, sessionStaticParams } from "./session-screen";

type SessionPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return sessionStaticParams();
}

// The session is a guided instrument, not the canonical reading edition: the
// article stays the indexed text, so this route is always noindex.
export async function generateMetadata({ params, searchParams }: SessionPageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const filmPackage = getFilmPackageBySlug(slug);
  const definition = getFilmSessionDefinition(slug);
  if (!filmPackage || !definition) return {};
  const unlocked = canRevealSpoiler(parseSpoilerLevel(query.spoilers), definition.minSpoilerLevel);
  return {
    title: unlocked
      ? `${definition.number} · ${definition.title} — ${filmPackage.film.title}`
      : `${definition.number} · сеанс наблюдения — ${filmPackage.film.title}`,
    description: unlocked
      ? definition.standfirst
      : `Сеанс наблюдения по фильму «${filmPackage.film.title}»: один кадр, предметы в нём и вопрос, у которого нет удобного ответа. Материал открывается на следующем уровне.`,
    robots: { index: false, follow: filmPackage.film.status === "published" },
    alternates: { canonical: `/films/${slug}` },
  };
}

export default async function FilmSessionPage({ params, searchParams }: SessionPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return <SessionScreen slug={slug} spoilers={typeof query.spoilers === "string" ? query.spoilers : query.spoilers?.[0]} />;
}
