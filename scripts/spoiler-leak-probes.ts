/**
 * Builds the probe list the spoiler-leak matrix checks against.
 *
 * Reads the registry itself rather than the rendered page: a probe derived from
 * what is printed can only find what is printed. Every probe is a contiguous
 * slice of a real string that belongs to one module, scene reading, evidence
 * record or article section, tagged with that thing's own spoiler level.
 *
 * Run:  npx tsx scripts/spoiler-leak-probes.ts the-truman-show > /tmp/probes.json
 */
import { filmPackages } from "../src/data/film-registry";
import type { SpoilerLevel } from "../src/lib/spoilers";

type Probe = { kind: string; level: SpoilerLevel; text: string };
type Record_ = Record<string, unknown>;

/** A distinctive slice long enough that an accidental match is impossible. */
function slice(text: string | undefined, min = 45, max = 70): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length < min) return null;
  return clean.slice(0, Math.min(max, clean.length));
}

const slug = process.argv[2] ?? "the-truman-show";
const pkg = filmPackages.find((candidate) => candidate.film.slug === slug);
if (!pkg) throw new Error(`unknown film slug: ${slug}`);

const probes: Probe[] = [];

for (const record of pkg.evidence ?? []) {
  const text = slice(record.observation) ?? slice(record.label);
  if (text) probes.push({ kind: `evidence:${record.id}`, level: record.spoilerLevel, text });
}

for (const scene of pkg.scenes ?? []) {
  for (const reading of scene.lensReadings ?? []) {
    const typed = reading as Record_ & { claim?: string; observation?: string; spoilerLevel?: SpoilerLevel };
    const text = slice(typed.claim) ?? slice(typed.observation);
    if (text) probes.push({ kind: `scene/${scene.id}/${reading.lens}`, level: typed.spoilerLevel ?? scene.spoilerLevel, text });
  }
}

for (const filmModule of pkg.modules) {
  const typed = filmModule as unknown as Record_;
  const candidates = ["summary", "claim", "thesis", "verdict", "observation", "editorialJudgment"];
  for (const key of candidates) {
    const value = typed[key];
    const text = typeof value === "string" ? value : (value as { text?: string } | undefined)?.text;
    const prepared = slice(text);
    if (prepared) probes.push({ kind: `module:${filmModule.id}/${key}`, level: filmModule.spoilerLevel, text: prepared });
  }
}

for (const section of pkg.article?.sections ?? []) {
  const typed = section as unknown as Record_;
  const body = typed.body as { text?: string }[] | undefined;
  const paragraphs = typed.paragraphs as { text?: string }[] | undefined;
  const text = slice(body?.[0]?.text) ?? slice(paragraphs?.[0]?.text);
  if (text) probes.push({ kind: `article:${section.id}`, level: section.spoilerLevel, text });
}

process.stdout.write(JSON.stringify({ slug, probed: probes.length, probes }));
