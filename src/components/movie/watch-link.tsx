import Link from "next/link";

/** The reader always starts with the safe edition. Later fragments require consent. */
export function WatchLink({ href, title, label }: { href: string; title: string; label?: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="movieWatchLink"
      aria-label={`${label ?? "Смотреть по сценам"} — разбор фильма «${title}»`}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M3 2.4a1 1 0 0 1 1.53-.85l9 5.6a1 1 0 0 1 0 1.7l-9 5.6A1 1 0 0 1 3 13.6Z"
          fill="currentColor"
        />
      </svg>
      {label ?? (
        <span>
          <span className="movieWatchVerb">Смотреть </span>по сценам
        </span>
      )}
    </Link>
  );
}
