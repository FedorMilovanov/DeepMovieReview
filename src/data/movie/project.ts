import { readerSource } from "./reader-source";
import { homeMeetings } from "./meetings";
import { SCREENING_SLUG as slug, SLATE_SCENE } from "@/lib/movie-path";
import { getFilmPackageBySlug } from "@/data/film-registry";
import { getArticleIllustration } from "@/data/film-illustrations";
import { getFilmHomeAsset } from "@/data/film-home-assets";
import { getProductionDossier } from "@/data/films/production-dossiers";
import { filmStillsServable } from "@/data/site-config";
import { projectArticleSections } from "@/lib/film-article";
import { projectFilmModules } from "@/lib/film-module-projection";
import { canRevealSpoiler, SPOILER_LEVELS, type SpoilerLevel } from "@/lib/spoilers";
import { evidenceBasisMaterialLabels, evidenceBasisOutcomeLabels } from "@/lib/presentation-labels";
import { formatTimecode } from "@/lib/timecode";
import { score, diptychs, echoes, details, captions, parallels } from "./score";
import { revisions, selection } from "./selection";

export function hasScreening(candidate: string) {
  if (candidate !== slug) return false;
  const pkg = getFilmPackageBySlug(slug);
  return (
    !!pkg?.article &&
    !!pkg.evidence &&
    pkg.film.status === "published" &&
    pkg.ingest?.edition?.state === "LOCKED"
  );
}
function screening() {
  const pkg = getFilmPackageBySlug(slug);
  if (!pkg?.article || !pkg.evidence || !hasScreening(slug)) throw Error("No canonical edition");
  return { film: pkg.film, article: pkg.article, evidence: pkg.evidence, modules: pkg.modules };
}
export function publication() {
  const { film, article } = screening();
  const levels = article.sections.map((s) => SPOILER_LEVELS.indexOf(s.spoilerLevel));
  if (
    article.sections.length !== score.length ||
    score[SLATE_SCENE - 1]?.object !== "kitchen" ||
    article.sections.some(
      (s, i) => s.id !== "truman-article-" + score[i].section || levels[i] < (levels[i - 1] ?? 0),
    )
  )
    throw Error("Scene ordering does not match the edition");
  return {
    slug,
    catalog: "/#films",
    title: film.title,
    year: film.year,
    director: film.director,
    levels,
    labels: ["Начало", "Первые события", "Повороты сюжета", "Финал фильма", "Весь разбор"],
  };
}
export type Publication = ReturnType<typeof publication>;
// Margin notes belong to viewpoints. Empty cells leave a shot alone.
type Conversation = string | { key: string; label: string; moment: number };
const conversations: Record<string, Conversation[]> = {
  method: ["morning", "morning", "morning"],
  machine: ["", "", "morning"],
  cast: ["album", "beach", "beach"],
  bonds: [{ key: "kitchen", label: "Мэрил", moment: 0 }, "kitchen", "kitchen"],
  props: ["kitchen", "album", ""],
  craft: ["morning", "", "power"],
  decision: [{ key: "power", label: "Кристоф", moment: 0 }, "power*", "power"],
  morality: ["kitchen", { key: "friend", label: "Марлон", moment: 1 }, "power"],
  biblical: ["power", "", ""],
  verdict: ["morning", "power", "morning"],
};
function marginalia(section: string, view: number, level: SpoilerLevel) {
  const ref = conversations[section]?.[view];
  if (!ref) return;
  const key = typeof ref === "string" ? ref.replace("*", "") : ref.key;
  const meeting = homeMeetings.find((m) => m.key === key);
  if (!meeting) throw Error("Unknown character study: " + key);
  if (!canRevealSpoiler(level, meeting.level)) return;
  const citation = typeof ref === "string" && ref.endsWith("*")
    ? meeting.passage?.ref.replace("Ефесянам", "Еф.").replace("Марк", "Мк.")
    : undefined;
  const names = meeting.sides.map((s) => s[1]).join(" и ");
  return { key, names, citation, ...(typeof ref !== "string" && { label: ref.label, moment: ref.moment }) };
}
export function scenePrint(kind: (typeof score)[number]["object"], view: number) {
  return `/movie/objects/${kind === "lamp" ? "sirius" : kind}${view || ""}.webp`;
}

export function project(level: SpoilerLevel, stills = filmStillsServable()) {
  const pkg = screening();
  const { article } = pkg;
  const dossier = getProductionDossier(slug);
  const { visibleSections: sections } = projectArticleSections(article, level, { stills });
  function contextLink(id: string) {
    const item = dossier?.sources.find((t) => t.id === id);
    if (!item) throw Error("Missing contextual source " + id);
    return { url: item.url, label: item.label };
  }
  const evidence = pkg.evidence.filter((e) => canRevealSpoiler(level, e.spoilerLevel));
  const modules = projectFilmModules(pkg.modules, level);
  const synthesis = modules.find((m) => m.kind === "final-synthesis");
  const sources = modules.flatMap((m) => (m.kind === "sources-method" ? m.sources : []));
  const frames = new Map(
    sections.flatMap((s) =>
      s.blocks.flatMap((b) =>
        b.kind === "timeline"
          ? b.items.flatMap((i) => (i.still ? [[i.evidenceId, i.still] as const] : []))
          : [],
      ),
    ),
  );
  const images: Record<string, { src: string; alt: string }> = {};
  const records = Object.fromEntries(
    evidence.map((e) => {
      const still = frames.get(e.id);
      const basis = e.basis;
      const source = sources.find((s) => e.sourceIds?.includes(s.id));
      if (!source || !basis) throw Error("Missing check for " + e.id);
      const detail = still && details[e.id];
      const commentary = detail?.reading ? dossier?.sources.find((t) => t.id === "src-lozier") : undefined;
      if (detail?.reading && !commentary) throw Error("No supporting interpretation for " + e.id);
      if (still) images[e.id] = { src: still.src, alt: still.alt };
      return [
        e.id,
        {
          id: e.id,
          title: e.label,
          caption: captions[e.id],
          time: formatTimecode(e.timestampSeconds),
          observation: e.readerText ?? e.observation,
          material: evidenceBasisMaterialLabels[basis.material],
          outcome: evidenceBasisOutcomeLabels[basis.outcome],
          approximate: !!basis.windowApproximate || !!still,
          note: basis.note,
          source: readerSource(source, pkg.film),
          credit: still?.credit,
          detail,
          commentary: commentary ? { url: commentary.url, label: commentary.label } : undefined,
        },
      ];
    }),
  );
  function checked(ids: string[]) {
    for (const id of ids) if (!records[id]) throw Error("Evidence outside projection: " + id);
    return ids;
  }
  const visibleArt = new Set(
    sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "illustration" ? [b.assetId] : []))),
  );
  function art(name: string) {
    const id = "illu-truman-" + name;
    if (!visibleArt.has(id)) throw Error("Illustration outside projection: " + name);
    const asset = getArticleIllustration(id)!;
    const v = asset.variants.find((t) => t.purpose === "display" && t.width === 1200 && t.format === "jpg")!;
    images[name] ??= { src: v.src, alt: asset.alt };
    return name;
  }
  const street = getFilmHomeAsset(slug)!;
  images.street = {
    src: street.variants.find((t) => t.purpose === "display")!.src,
    alt: street.alt,
  };
  const stops = sections.map((s, index) => {
    const part = score[index];
    if ("truman-article-" + part.section !== s.id) throw Error("Incompatible chapter " + s.id);
    function render(kind: typeof part.object, i: number) {
      const key = kind + i;
      const alt = {
        lamp: [
          "Синий театральный прожектор",
          "На корпусе от руки написано Sirius",
          "Стекло прожектора со стороны зала",
        ],
        rain: ["Дождь падает узкой струёй", "Круги на воде под дождём", "Круг дождя с высоты"],
        globe: ["Австралия и Тихий океан", "Метка Фиджи крупным планом", "Простор Тихого океана"],
        kitchen: [
          "Банка какао и фарфоровая чашка",
          "Этикетка с надписью «Какао» обращена к зрителю",
          "На обратной стороне авторской модели виден объектив",
        ],
        seat: [
          "Пустое кресло в кинозале",
          "Два соседних кресла с красной обивкой",
          "Кресло с поднятым сиденьем и билет в первый ряд на место 08",
        ],
        vessel: [
          "Парусник на волнах внутри закупоренной бутылки",
          "Паруса за узким горлышком",
          "Парусник уходит в открытое море, бутылка осталась позади",
        ],
        mirror: [
          "Объектив в круглой латунной оправе",
          "Альбом с двумя эскизами. Вид на экран и обратный взгляд в зал",
          "В поворотном зеркале отражается зрительный зал",
        ],
        theatre: [
          "Сцена в миниатюре с нарисованным горизонтом",
          "Изнанка декорации и опоры неба",
          "Раздвинутый занавес и свет за сценой",
        ],
        projector: [
          "Проектор с двумя катушками",
          "Киноплёнка проходит между катушками",
          "Остановленный проектор, объектив направлен в зал",
        ],
        television: ["На экране горит 10909", "Помехи на экране", "Погасший экран и красный огонёк"],
      };
      images[key] = { src: scenePrint(kind, i), alt: alt[kind][i] };
      return key;
    }
    const manuscript = s.blocks
      .flatMap((t) => (t.kind === "paragraph" ? [t.id] : []))
      .map((id) => {
        const b = s.blocks.find((b) => b.id === id);
        if (!b || b.kind !== "paragraph") throw Error("Invalid excerpt " + id);
        const context = (b.contextSourceIds ?? []).map(contextLink);
        return {
          id,
          text: b.text,
          scriptureRefs: b.scriptureRefs,
          refs: checked(b.support?.evidenceIds ?? []),
          counters: checked(b.support?.counterevidenceIds ?? []),
          context,
        };
      });
    const prose = selection[s.id].map((id) => {
      const b = manuscript.find((p) => p.id === id);
      if (!b) throw Error("Invalid excerpt " + id);
      return { ...b, text: revisions[id] ?? b.text };
    });
    const duo = diptychs[part.section];
    const pair = duo && stills ? { ...duo, ids: checked(duo.ids.map((x) => "truman-ev-" + x)) } : undefined;
    if (pair && !pair.ids.every((k) => images[k])) throw Error("Missing frame in " + s.id);
    const shots = [
      ...new Set([
        ...s.blocks.flatMap((b) => (b.kind === "timeline" ? b.items.map((i) => i.evidenceId) : [])),
        ...(echoes[part.section] ?? []).map((id) => "truman-ev-" + id),
      ]),
    ];
    const cues = part.cues.map(([label, words, refs, image, scriptureRefs, context], i) => ({
      source: context ? { ...contextLink(context.id), note: context.note } : undefined,
      label,
      words,
      conversation: marginalia(part.section, i, level),
      scriptureRefs,
      refs: checked(refs.map((id) => "truman-ev-" + id)),
      img: render(part.object, i),
      backdrop: part.art ? art(image || part.art) : undefined,
    }));
    const appraisal =
      part.section === "verdict" && synthesis && level === "FULL"
        ? {
            verdict: synthesis.verdict,
            facets: synthesis.facets,
            qualifications: synthesis.qualifications,
            refs: checked(synthesis.support?.evidenceIds ?? []),
            counters: checked(synthesis.support?.counterevidenceIds ?? []),
            closing: article.closing,
          }
        : undefined;
    return {
      id: s.id,
      appraisal,
      title: part.title,
      prompt: part.prompt,
      afterthoughts: part.afterthoughts,
      object: part.object,
      heading: s.heading,
      aside: s.blocks.find((block) => block.kind === "aside"),
      cues,
      prose,
      manuscript,
      pair,
      shots: checked(shots),
    };
  });
  const joins = parallels.flatMap(({ title, question, cuts }) => {
    const points = cuts.map(([section, label]) => {
      const part = score.findIndex((s) => s.section === section);
      const view = score[part]?.cues.findIndex(([name]) => name === label);
      if (part < 0 || view < 0) throw Error("Unknown viewpoint " + section + "/" + label);
      return { part, view };
    });
    if (points.some(({ part }) => !stops[part])) return [];
    return [{ title, question, points }];
  });
  return { stops, images, records, joins };
}
export type Edition = ReturnType<typeof project>;
