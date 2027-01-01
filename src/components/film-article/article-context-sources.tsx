import type { ProductionSource } from "@/lib/production-dossier";

/** Contextual reading is distinct from scene evidence and visible without input. */
export function ArticleContextSources({ ids, sources }: {
  ids?: readonly string[];
  sources?: ReadonlyMap<string, ProductionSource>;
}) {
  const resolved = [...new Set(ids ?? [])].flatMap(id => {
    const source = sources?.get(id);
    return source ? [source] : [];
  });
  if (!resolved.length) return null;
  return (
    <div className="articleContextSources">
      <strong>Для чтения</strong>{" "}
      {resolved.map(source => <a key={source.id} title={source.publisher} href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>)}
    </div>
  );
}
