import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/movie/screen";
import { hasScreening, project, publication } from "@/data/movie/project";
import { SCREENING_SLUG } from "@/lib/movie-path";
import "@/styles/movie.css";

type WatchParams = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
// A build-time snapshot must never freeze enabled stills into a disabled runtime.
export const dynamic = "force-dynamic";
export function generateStaticParams() {
  return hasScreening(SCREENING_SLUG) ? [{ slug: SCREENING_SLUG }] : [];
}

export async function generateMetadata({ params }: WatchParams): Promise<Metadata> {
  const { slug } = await params;
  if (!hasScreening(slug)) return {};
  return {
    title: `${publication().title} · По сценам`,
    description: "Десять сцен, в которых зритель сам меняет точку зрения. Начало без спойлеров.",
    alternates: { canonical: `/films/${slug}` },
    robots: { index: false, follow: false },
  };
}

export default async function MoviePage({ params }: WatchParams) {
  const { slug } = await params;
  if (!hasScreening(slug)) notFound();
  // Never send unseen scenes or a full publication to the initial RSC stream.
  return (
    <div className="movieReader">
      <Screen book={publication()} initial={project("NONE")} />
    </div>
  );
}
