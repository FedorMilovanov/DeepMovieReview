import Link from "next/link";
import { notFound } from "next/navigation";
import { SessionExperience } from "@/components/film-session/session-experience";
import { SessionGate } from "@/components/film-session/session-gate";
import {
  filmPackages,
  getFilmPackageBySlug,
  getFilmSessionDefinition,
  getFilmSessions,
  getFilmSessionStills,
} from "@/data/film-registry";
import { filmStillsServable, isPreviewContentEnabled } from "@/data/site-config";
import { projectFilmSession } from "@/lib/film-session";
import { canRevealSpoiler, parseSpoilerLevel, withSpoilerQuery, type SpoilerLevel } from "@/lib/spoilers";

const levelNames: Record<SpoilerLevel, string> = {
  NONE: "без спойлеров",
  MINOR: "ранние повороты",
  MAJOR: "середина фильма",
  ENDING: "финал",
  FULL: "весь фильм",
};

/**
 * A chapter a reader cannot open yet is not a destination. The link is raised to
 * the level that actually contains the paragraph and says so in its own label,
 * instead of dropping the reader into a hidden section or silently downgrading
 * a reader who is already at FULL.
 */
function resolveReadingLink(slug: string, anchor: string, level: SpoilerLevel, sections: Map<string, SpoilerLevel>) {
  const required = sections.get(anchor);
  const raised = required ? !canRevealSpoiler(level, required) : false;
  return {
    href: withSpoilerQuery(`/films/${slug}#${anchor}`, raised && required ? required : level),
    raised,
    required: required ?? level,
  };
}

export function sessionStaticParams() {
  const preview = isPreviewContentEnabled();
  return filmPackages
    .filter((filmPackage) => filmPackage.film.status === "published" || preview)
    .flatMap((filmPackage) =>
      getFilmSessionDefinition(filmPackage.film.slug)
        ? [{ slug: filmPackage.film.slug }]
        : [],
    );
}

export async function SessionScreen({
  slug,
  sessionId,
  spoilers,
}: {
  slug: string;
  sessionId?: string;
  spoilers?: string;
}) {
  const preview = isPreviewContentEnabled();
  const filmPackage = getFilmPackageBySlug(slug);
  const definition = getFilmSessionDefinition(slug, sessionId);
  const stills = getFilmSessionStills(slug);
  if (!filmPackage || !definition || !stills) notFound();
  if (filmPackage.film.status !== "published" && !preview) notFound();

  const spoilerLevel = parseSpoilerLevel(spoilers);
  const sectionLevels = new Map(
    (filmPackage.article?.sections ?? []).map((section) => [section.id, section.spoilerLevel] as const),
  );
  const chapterAnchor = definition.protocol.articleHref.split("#")[1] ?? "truman-article-machine";
  const back = resolveReadingLink(slug, chapterAnchor, spoilerLevel, sectionLevels);
  const unlocked = canRevealSpoiler(spoilerLevel, definition.minSpoilerLevel);
  const sessionPath = sessionId ? `/films/${slug}/session/${sessionId}` : `/films/${slug}/session`;
  const unlockHref = withSpoilerQuery(sessionPath, definition.minSpoilerLevel);

  // A locked session never builds its projection: the plate, the records and the
  // question must not travel to the client before the reader opens them.
  if (!unlocked) {
    return (
      <SessionGate
        session={{
          number: definition.number,
          chapterLabel: definition.chapterLabel,
          minSpoilerLevel: definition.minSpoilerLevel,
        }}
        levelLabel={levelNames[spoilerLevel]}
        requiredLabel={levelNames[definition.minSpoilerLevel]}
        chapterClosed={back.raised}
        unlockHref={unlockHref}
        backHref={withSpoilerQuery(`/films/${slug}`, spoilerLevel)}
      />
    );
  }

  const session = projectFilmSession(definition, filmPackage, {
    spoilerLevel,
    stillsServable: filmStillsServable(),
    stills,
  });
  const articleLink = resolveReadingLink(slug, chapterAnchor, spoilerLevel, sectionLevels);
  const sibling = getFilmSessions(slug).find((candidate) => candidate.id !== definition.id);
  const siblingOpen = sibling ? canRevealSpoiler(spoilerLevel, sibling.minSpoilerLevel) : false;
  const nextSession = sibling
    ? {
        href: withSpoilerQuery(
          `/films/${slug}/session/${sibling.id}`,
          siblingOpen ? spoilerLevel : sibling.minSpoilerLevel,
        ),
        label: siblingOpen
          ? `${sibling.number} · ${sibling.title}`
          : `${sibling.number} · ${sibling.title} — откроется на уровне «${levelNames[sibling.minSpoilerLevel]}»`,
        // A link that raises the reader's level has to say so, the same way the
        // gate does; otherwise the next session looks like a free move.
        raisesTo: siblingOpen ? undefined : levelNames[sibling.minSpoilerLevel],
      }
    : undefined;

  return (
    <>
      <SessionExperience
        session={session}
        articleHref={articleLink.href}
        backHref={articleLink.href}
        skipHref={articleLink.href}
        filmSlug={slug}
        sectionLevels={Object.fromEntries(sectionLevels)}
        nextSession={nextSession}
      />
      <noscript>
        <p>
          Инструмент сеанса требует JavaScript. <Link href={articleLink.href}>Разбор доступен в режиме
          чтения.</Link>
        </p>
      </noscript>
    </>
  );
}
