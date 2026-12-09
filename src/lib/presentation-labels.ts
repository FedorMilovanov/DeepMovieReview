import type { NarrativePermissionState } from "@/lib/content";
import type {
  ArcCredibility,
  CharacterPresentation,
  Confidence,
  CraftMechanism,
  EvidenceReviewBasis,
  DecisionKnowledgeState,
  IdentificationStrength,
  DecisionPressureKind,
  MoralCulpability,
  MoralNarrativeStance,
  MoralSeverity,
  MoralValence,
  RepentanceState,
  ResearchSourceRole,
  SocialFormationDomain,
  SourcesMethodModule,
  TeachingSignalType,
} from "@/lib/film-package";

export const confidenceLabels: Record<Confidence, string> = {
  HIGH: "высокая",
  MEDIUM: "средняя",
  LOW: "низкая",
};

export const narrativePermissionLabels: Record<NarrativePermissionState, string> = {
  CONDEMNED: "осуждается",
  COSTLY: "имеет цену",
  QUESTIONED: "ставится под вопрос",
  UNCHALLENGED: "остаётся без вызова",
  NORMALIZED: "нормализуется",
  REWARDED: "вознаграждается",
  CELEBRATED: "прославляется",
  AMBIGUOUS: "неоднозначно",
};

export const socialFormationLabels: Record<SocialFormationDomain, string> = {
  PARENTAL_PRESENCE: "присутствие родителей",
  PARENTAL_EXAMPLE: "пример родителей",
  AUTHORITY: "власть и авторитет",
  DISCIPLINE_BOUNDARIES: "дисциплина и границы",
  PEER_PRESSURE: "давление сверстников",
  REBELLION_AUTONOMY: "бунт и самостоятельность",
  RESPONSIBILITY: "ответственность",
  SEXUAL_FORMATION: "сексуальное формирование",
  SUBSTANCE_RISK: "риск веществ",
  WORK_STUDY: "труд и учёба",
  MATURITY: "зрелость",
  ADULT_ROLE_MODELS: "взрослые образцы",
  OTHER: "другое",
};

export const teachingSignalLabels: Record<TeachingSignalType, string> = {
  EXPLICIT_LESSON: "прямой урок",
  REPEATED_PATTERN: "повторяющийся паттерн",
  ROLE_MODEL: "положительная модель",
  ANTI_MODEL: "отрицательная модель",
  REWARD: "вознаграждение",
  COST_OR_PUNISHMENT: "цена / наказание",
  COMIC_NORMALIZATION: "комическая нормализация",
  ROMANTICIZATION: "романтизация",
  RIDICULE: "высмеивание",
  UNCHALLENGED_ASSUMPTION: "неоспоренное допущение",
  ENDING_RESOLUTION: "разрешение в финале",
  GENRE_CONVENTION: "жанровая конвенция",
  FORMAL_GLAMOUR: "формальный гламур",
  OTHER: "другое",
};

export const craftMechanismLabels: Record<CraftMechanism, string> = {
  CAMERA_DISTANCE: "дистанция камеры",
  POINT_OF_VIEW: "точка зрения",
  CAMERA_MOVEMENT: "движение камеры",
  LIGHTING: "свет",
  COLOR: "цвет",
  MUSIC: "музыка",
  SOUND: "звук",
  EDITING_RHYTHM: "ритм монтажа",
  REACTION_SHOT: "реакционный кадр",
  PERFORMANCE: "актёрская игра",
  COMIC_TIMING: "комический тайминг",
  SLOW_MOTION: "замедление",
  PRODUCTION_DESIGN: "художественное решение",
  COSTUME: "костюм",
  OTHER: "другое",
};

export const decisionKnowledgeLabels: Record<DecisionKnowledgeState, string> = {
  KNOWN_TO_CHARACTER: "известно герою",
  REASONABLY_INFERABLE: "разумно выводимо",
  UNKNOWN_AT_TIME: "неизвестно тогда",
  REVEALED_LATER: "раскрыто позже",
};

export const decisionPressureLabels: Record<DecisionPressureKind, string> = {
  TIME: "время",
  THREAT: "угроза",
  COERCION: "принуждение",
  SOCIAL: "социальное",
  EMOTIONAL: "эмоциональное",
  INFORMATIONAL: "информационное",
  OTHER: "другое",
};

export const moralValenceLabels: Record<MoralValence, string> = {
  WRONGDOING: "проступок",
  VIRTUE: "добродетель",
  MIXED: "смешанное",
  PRUDENTIAL: "благоразумие",
};

export const moralSeverityLabels: Record<MoralSeverity, string> = {
  LOW: "низкая",
  MODERATE: "умеренная",
  SERIOUS: "серьёзная",
  GRAVE: "тяжкая",
};

export const moralCulpabilityLabels: Record<MoralCulpability, string> = {
  LOW: "низкая",
  PARTIAL: "частичная",
  SUBSTANTIAL: "существенная",
  HIGH: "высокая",
  UNCERTAIN: "неопределённая",
};

export const repentanceLabels: Record<RepentanceState, string> = {
  NONE: "нет",
  RECOGNITION: "осознание",
  REMORSE: "сожаление",
  CONFESSION: "признание",
  RESTITUTION: "возмещение",
  REPAIR: "восстановление",
  HARDENING: "ожесточение",
  AMBIGUOUS: "неоднозначно",
};

export const moralNarrativeStanceLabels: Record<MoralNarrativeStance, string> = {
  CONDEMNS: "осуждает",
  QUESTIONS: "ставит под вопрос",
  AMBIVALENT: "двойственно",
  NORMALIZES: "нормализует",
  CELEBRATES: "прославляет",
};

export const characterPresentationLabels: Record<CharacterPresentation, string> = {
  ASPIRATIONAL: "образец",
  CAUTIONARY: "предостережение",
  MIXED: "смешанная подача",
  FOCAL: "фокус истории",
};

export const identificationLabels: Record<IdentificationStrength, string> = {
  HIGH: "сильное приглашение",
  PARTIAL: "частичное приглашение",
  LOW: "слабое приглашение",
};

export const arcCredibilityLabels: Record<ArcCredibility, string> = {
  HIGH: "убедительна",
  MEDIUM: "убедительна с оговорками",
  LOW: "не убедительна",
};

/** Strength is not certainty: use a different vocabulary for the two. */
export const pressureStrengthLabels: Record<Confidence, string> = {
  HIGH: "сильное",
  MEDIUM: "умеренное",
  LOW: "слабое",
};

export const pressureKindLabels = {
  EMPATHY: "эмпатическое",
  IMITATION: "имитационное",
} as const;

export const sourceKindLabels: Record<SourcesMethodModule["sources"][number]["kind"], string> = {
  "film-edition": "издание фильма",
  scripture: "Писание",
  reference: "исследовательский источник",
  "editorial-note": "редакционная заметка",
};

export const researchSourceRoleLabels: Record<ResearchSourceRole, string> = {
  "primary-material": "первичный материал",
  "institutional-academic": "институциональный / академический",
  "professional-reference": "профессиональный источник",
  "database-transcript": "база / каталог / расшифровка",
  "tertiary-community": "третичный / общественный разбор",
};

/**
 * How a check was carried out, in the reader's words. Shared so that a film-page
 * card and an article note cannot describe the same basis differently.
 */
export const evidenceBasisMaterialLabels: Record<EvidenceReviewBasis["material"], string> = {
  frames: "отдельные кадры",
  "clip-frames": "кадры предоставленного фрагмента",
  "subtitle-track": "встроенные субтитры",
  // The three classes of record *about* the film. No current record uses them;
  // the map is keyed by every material, so the type needs a reader's word for
  // each one rather than a lookup that can return undefined at render time.
  interview: "слова участника съёмок",
  secondary: "сторонний разбор или справка",
  "production-doc": "производственный документ",
};

/**
 * What a generated picture must say about itself, to everybody.
 *
 * The site publishes no frames of the film, and every drawing on it carries a
 * visible plate saying so. The plates are chrome and the owner is removing
 * them; the sentence is not chrome, because for a reader using a screen
 * reader the plate was never there in the first place. Measured before this
 * was written: all sixteen generated manifests — thirteen article
 * illustrations, one home asset, two share images — had accessible names that
 * described a photorealistic scene and never said it was a drawing. The
 * provenance lived in four render-time prefixes and in the plates.
 *
 * So the sentence belongs to the asset, and the validator refuses a generated
 * manifest without it. A surface that rewrites its markup cannot drop it, and
 * a sweep that removes the plates cannot take it along.
 */
export const generatedImageProvenance = "Иллюстрация ИИ, не кадр из фильма.";

/** True when an accessible name already denies being a frame, in any wording. */
export function statesNotAFrame(alt: string): boolean {
  return /не кадр|не являе?тся кадром/i.test(alt);
}

/**
 * The accessible name for a picture, with its provenance in front.
 *
 * Idempotent on purpose: the prefix used to be written out at each render
 * site, so the same sentence can arrive from the manifest and from a caller
 * that has not been updated yet, and a reader should hear it once.
 */
export function accessibleImageAlt(alt: string, sourceKind?: string): string {
  if (sourceKind !== undefined && sourceKind !== "generated") return alt;
  if (statesNotAFrame(alt)) return alt;
  return `${generatedImageProvenance} ${alt}`;
}

/**
 * The facts that weaken a basis, one phrase each, for every surface.
 *
 * Each of these was written out by hand wherever it was needed, and the
 * wordings had drifted apart: a refused ancestor was «исходная формулировка
 * отклонена проверкой и переписана» on the dossier card, «исходная запись
 * отклонена и переписана» under an article timeline item, «переписана после
 * отказа» on the evidence map, and nothing at all on the paragraph citation —
 * six article regions cite the one record it applies to. Three of those say
 * different things: the ledger refused a *formulation* and the record was
 * rewritten, which is not the same as the record being refused.
 *
 * Kept here because `presentation-labels` exists so that two surfaces cannot
 * describe the same basis differently, and this is the field where they did.
 */
export const evidenceBasisCaveatLabels = {
  /** The ledger said no to the original wording, and this replaces it. */
  refusedAncestor: "исходная формулировка отклонена проверкой и переписана",
  /** One check, on the compound record; this one did not get its own. */
  inheritedFrom: "общая основа родительской записи, не отдельная проверка",
  /** The cited second sits between observations rather than on one. */
  anchorBetween: "указанный момент между отметками, а не отдельный проверенный кадр",
} as const;

/**
 * What a basis cannot settle, in one phrase, per material.
 *
 * This was a ternary on the basis line: subtitle tracks got «эта основа не
 * проверяет звук и интонацию» and everything else got «не непрерывный
 * просмотр». That second phrase is false for half the axis — an interview, a
 * secondary write-up and a production document are not viewings at all, so
 * «not a continuous viewing» tells a reader the film was watched, just not
 * end to end. A `Record` keyed by material makes the compiler ask the
 * question for every value instead of letting an `else` answer it.
 */
export const evidenceBasisLimitLabels: Record<EvidenceReviewBasis["material"], string> = {
  frames: "не непрерывный просмотр",
  "clip-frames": "не непрерывный просмотр",
  "subtitle-track": "эта основа не проверяет звук и интонацию",
  interview: "рассказ участника съёмок, не наблюдение за фильмом",
  secondary: "чужой разбор, не наблюдение за фильмом",
  "production-doc": "документ производства, не наблюдение за фильмом",
};

/**
 * Outcomes whose own wording already names the material they were reached on.
 *
 * «подтверждено по тексту субтитров» says subtitle track out loud, so a line
 * that printed the material beside it would say the same thing twice. Kept as
 * data rather than as a condition inside the formatter: the day an outcome is
 * added, the question «does this word already name its material?» is answered
 * here, in one place a reviewer can read, instead of inside a ternary.
 */
const outcomeNamesItsMaterial: Partial<Record<EvidenceReviewBasis["outcome"], EvidenceReviewBasis["material"]>> = {
  subtitle: "subtitle-track",
};

/**
 * What a one-line citation must add so the reader is not shown a record about
 * the film as though it were the film.
 *
 * The article's paragraph citation used to decide this inline, and the
 * condition was `material === "clip-frames"`. That covered one of the six
 * materials by name and the rest by accident: the other weak bases happened
 * to carry an outcome that is printed anyway. Three of the six — an
 * interview, a secondary write-up, a production document — are records *about*
 * the film, and with `outcome: "seen"` all three produced a line indis-
 * tinguishable from a frame sampled off the master. Nothing in the data
 * prevents that combination; only the data's current shape did.
 *
 * `frames` + `seen` is the one silent case, and it is silent on purpose: the
 * master was examined and the observation held, so there is nothing to warn a
 * reader about. Everything else says what it rests on.
 */
export function supportLineQualifiers(basis: EvidenceReviewBasis | undefined): string[] {
  if (!basis) return ["основа не записана"];
  const qualifiers: string[] = [];
  if (basis.material !== "frames" && outcomeNamesItsMaterial[basis.outcome] !== basis.material) {
    qualifiers.push(evidenceBasisMaterialLabels[basis.material]);
  }
  if (basis.outcome !== "seen") qualifiers.push(evidenceBasisOutcomeLabels[basis.outcome]);
  // The three recorded weaknesses. They were on the dossier card and on the
  // timeline item and absent from the one line most readers of the article
  // ever see, which made the citation strongest exactly where it was thinnest.
  if (basis.refusedAncestor) qualifiers.push(evidenceBasisCaveatLabels.refusedAncestor);
  if (basis.inheritedFrom) qualifiers.push(evidenceBasisCaveatLabels.inheritedFrom);
  if (basis.anchorRelation === "between") qualifiers.push(evidenceBasisCaveatLabels.anchorBetween);
  return qualifiers;
}

export const evidenceBasisOutcomeLabels: Record<EvidenceReviewBasis["outcome"], string> = {
  seen: "наблюдение подтверждено",
  subtitle: "подтверждено по тексту субтитров",
  refused: "запись не подтвердилась",
  pending: "на этом таймкоде проверка не записана",
};

/**
 * Why a record yields no reading at all — the two states that are unknown
 * rather than weak.
 *
 * One vocabulary, every surface. The evidence card, the study readout and the
 * line beside a claim are three places where the same absence is reported,
 * and three authors wording it independently is how a reader ends up being
 * told that «основа не записана» and «проверка не записана» are different
 * facts. `pending` deliberately reuses the outcome label above instead of
 * paraphrasing it.
 */
export const evidenceUnreadableLabels: Record<"unrecorded" | "pending", string> = {
  unrecorded: "основа проверки не записана в журнале",
  pending: evidenceBasisOutcomeLabels.pending,
};

/** `2026-10-28` → `28.10.2026`. The article's signature line names the revision
 * the reader is actually looking at, with its date in the site's date voice. */
export function formatSignatureDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}
