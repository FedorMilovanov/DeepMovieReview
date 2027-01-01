import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortraitFeature } from "@/components/portraits/feature";
import { portraitIndex } from "@/data/movie/long-portraits";
import { parseSpoilerLevel } from "@/lib/spoilers";

export const metadata: Metadata = {
  title: "Герои и поступки",
  description: "Большие портреты героев кино. Как люди поступают и чем за свой выбор расплачиваются.",
  robots: { index: false, follow: false },
};

export default async function Heroes({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ spoilers?: string | string[] }>;
}) {
  const { slug } = await params;
  if (!portraitIndex(slug).length) notFound();
  return <PortraitFeature slug={slug} index level={parseSpoilerLevel((await searchParams).spoilers)} />;
}
