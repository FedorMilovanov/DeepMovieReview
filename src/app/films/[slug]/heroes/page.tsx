import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleCinema } from "@/components/film-article/article-cinema";
import { HashTarget } from "@/components/hash-target";
import { CharacterGallery } from "@/components/portraits/directory";
import { PortraitFeature } from "@/components/portraits/feature";
import { portraitIndex } from "@/data/movie/long-portraits";
import { publication } from "@/data/movie/project";
import { parseSpoilerLevel } from "@/lib/spoilers";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!portraitIndex(slug).length) return {};
  return {
    title: publication().title + " · Герои и поступки",
    description: "Большие и короткие портреты героев фильма. Какие поступки труднее всего понять?",
    alternates: { canonical: "/films/" + slug + "/heroes" },
    robots: { index: false, follow: false },
  };
}

export default async function Heroes({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!portraitIndex(slug).length) notFound();
  const level = parseSpoilerLevel((await searchParams).spoilers);
  return (
    <article className="articleShell castIndex">
      <HashTarget />
      <PortraitFeature slug={slug} index level={level} />
      <CharacterGallery slug={slug} level={level} />
      {level === "FULL" && <ArticleCinema book={publication()} level={level} />}
    </article>
  );
}
