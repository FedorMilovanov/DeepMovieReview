import { Fragment } from "react";
import { chapterUrl } from "@/lib/scripture";

export function ChapterLink({ reference, label }: { reference: string; label?: string }) {
  const url = chapterUrl(reference);
  if (!url) return <>{label ?? reference}</>;
  return (
    <a
      className="scriptureLink"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={reference + " · Читать главу целиком в Синодальном переводе, в новой вкладке"}
    >
      {label ?? reference}
    </a>
  );
}

// Only the author's declared references are links. A timecode or a possible
// allusion in a prop is never enough to infer a Bible passage.
export function ScriptureText({ text, references }: { text: string; references?: readonly string[] }) {
  if (!references?.length) return <>{text}</>;
  const matches = references
    .map((ref) => ({ ref, start: text.indexOf(ref) }))
    .filter(({ start }) => start >= 0)
    .sort((a, b) => a.start - b.start);
  const fragments = [];
  let pos = 0;
  for (const { ref, start } of matches) {
    if (start < pos) continue;
    fragments.push(text.slice(pos, start), <ChapterLink key={start} reference={ref} />);
    pos = start + ref.length;
  }
  return (
    <>
      {fragments}
      {text.slice(pos)}
    </>
  );
}

export function ChapterList({ references }: { references: readonly string[] }) {
  return (
    <>
      {references.map((ref, i) => (
        <Fragment key={ref}>
          {i > 0 && " · "}
          <ChapterLink reference={ref} />
        </Fragment>
      ))}
    </>
  );
}
