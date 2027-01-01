import Link from "next/link";

/** Standalone links always start with the safe edition. The journal can also open its current projection in place. */
export function WatchLink({ href, title, label, inArticle }: {
  href: string; title: string; label?: string; inArticle?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      data-cinema={inArticle ? "" : undefined}
      className="movieWatchLink"
      aria-label={`${label ?? "Разбор по сценам"} — разбор фильма «${title}»`}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3 2.4a1 1 0 0 1 1.53-.85l9 5.6a1 1 0 0 1 0 1.7l-9 5.6A1 1 0 0 1 3 13.6Z"
          fill="currentColor"
        />
      </svg>
      {label ?? (
        <span>
          <span className="movieWatchVerb">Разбор </span>по сценам
        </span>
      )}
    </Link>
  );
}
