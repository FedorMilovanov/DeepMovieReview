import type { EvidenceRecord, FilmPackage, FilmSceneReading } from "@/lib/film-package";
import { reviewBasis } from "../../lib/evidence-review";
import { trumanMasterSegmentation } from "./the-truman-show-master-segmentation";
import {
  trumanCanonicalEvidence,
  trumanCanonicalEvidenceSummary,
} from "./the-truman-show-canonical-evidence";
import {
  trumanPostLockEvidenceVerifications,
  trumanVisualVerifications,
} from "./the-truman-show-visual-verification";
import { trumanCanonicalScenes } from "./the-truman-show-scene-inventory";
import { theTrumanShowArticle } from "./the-truman-show-article";
import { trumanComparison } from "./the-truman-show-comparison";
import { theTrumanShowInvestigation } from "./the-truman-show-investigation";

/**
 * «Шоу Трумана» (The Truman Show, 1998, Питер Уир) — canonical edition.
 *
 * This package is the promoted counterpart of the research draft. The edition is
 * LOCKED in the existing registry: evidence records cite the declared viewing
 * master (SHA-256 E8543F61…B3B575, 6177.792 s) as provenance. The later audit
 * independently inspected selected frames and clips, not the full master or its
 * sound; the registry state is not proof of a new continuous viewing.
 *
 * The edition is `status: "published"` as of 2026-10-30, so the reader can reach
 * the page without a preview flag. Indexing is separate: outside a Vercel preview,
 * a configured host or explicit flag requests it, and preview content must be off.
 * Publication and crawling are not the same decision.
 *
 * See docs/47-FILM-001-VISUAL-VERIFICATION.md for the original verification
 * ledger, docs/48-FILM-001-EDITION-LOCK.md for promotion and docs/63 for the
 * limits of the later clip and frame audit.
 */
/**
 * A ledger summary or an explicitly documented later check says *how* a record
 * was examined. Keeping that basis next to the claim distinguishes a subtitle
 * cue from a sampled frame instead of making «VERIFIED» an unqualified promise.
 * Explicit bases supersede a mixed research-era ledger when a later check uses
 * different material or separates observations that were previously combined.
 */
const verificationById = new Map(
  [...trumanVisualVerifications, ...trumanPostLockEvidenceVerifications].map((record) => [
    record.evidenceId,
    record,
  ]),
);

/**
 * Split records without their own documented basis may inherit their parent's
 * ledger entry, with its limits and shared provenance. A later explicit basis
 * takes precedence; a child's own ledger must not be overwritten by its parent.
 */
const splitParentById = new Map<string, string>();
for (const [researchId, replacements] of Object.entries(trumanCanonicalEvidenceSummary.split)) {
  const entry = verificationById.get(researchId);
  if (!entry) continue;
  for (const replacementId of replacements) {
    if (replacementId !== researchId && verificationById.has(replacementId)) continue;
    verificationById.set(replacementId, entry);
    splitParentById.set(replacementId, researchId);
  }
}

const trumanEvidenceWithReviewBasis: EvidenceRecord[] = trumanCanonicalEvidence.map((record) => {
  if (record.basis) return record;
  const basis = reviewBasis(verificationById.get(record.id), record.timestampSeconds);
  if (!basis) return record;

  const parent = splitParentById.get(record.id);
  if (!parent) return { ...record, basis };

  // A split shares its parent's check. A range enclosing the cited second does
  // not mean that second was seen: reviewBasis compares the individual ledger
  // timestamps, so the boat's 4840s stays pending between 4830s and 4850s.
  // If the anchor is outside the parent range, keep the individual times as
  // provenance but do not present that range as the child's own window.
  const inside =
    basis.window === undefined ||
    record.timestampSeconds === undefined ||
    (record.timestampSeconds >= basis.window.from && record.timestampSeconds <= basis.window.to);
  return {
    ...record,
    basis: inside
      ? { ...basis, inheritedFrom: parent }
      : { ...basis, inheritedFrom: parent, window: undefined, outcome: "pending" },
  };
});

/**
 * Rewritten records carry their refusal with them. The ledger's contradicted entry
 * is not deleted — it is the record of a check that said no — so the replacement
 * names it and the map can state that the original was refused rather than
 * quietly showing a success where a refusal happened.
 */
const rewrittenAncestorById = new Map<string, string>();
for (const [researchId, replacements] of Object.entries(trumanCanonicalEvidenceSummary.rewritten)) {
  if (verificationById.get(researchId)?.status !== "CONTRADICTED") continue;
  for (const id of replacements) rewrittenAncestorById.set(id, researchId);
}

const trumanEvidenceWithHistory: EvidenceRecord[] = trumanEvidenceWithReviewBasis.map((record) => {
  const ancestor = rewrittenAncestorById.get(record.id);
  if (!ancestor || !record.basis) return record;
  return { ...record, basis: { ...record.basis, refusedAncestor: ancestor } };
});

// Six bounded readings of one early scene. These are part of the scene record,
// not a separate homepage review; each points to evidence in the same scene.
const spotlightReadings: FilmSceneReading[] = [
  {
    lens: "story", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light", "truman-ev-light-explanation"] },
    text: "Осветительный прибор оказывается на улице, а в тексте субтитров появляется объяснение обломками самолёта. Кадр и текст проверены отдельно; звук не сверялся.",
  },
  {
    lens: "people", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light"] },
    text: "Кадр помещает нас за спиной Трумана: прибор находится перед ним и перед зрителем. Это сближает наши точки зрения, но не позволяет узнать его мысли или степень страха.",
  },
  {
    lens: "relationships", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light"] },
    text: "В выбранном кадре человек и предмет рядом, но собеседников не видно. О доверии к близким по нему не судят: для отношений нужны другие эпизоды.",
  },
  {
    lens: "ideas", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light"] },
    text: "Неуместный прибор можно прочитать как след устроенного мира. Из отдельного кадра нельзя вывести, почему предмет оказался на улице или кто за это ответственен.",
  },
  {
    lens: "moral-world", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light", "truman-ev-light-explanation"] },
    text: "Увиденное и предложенное в субтитрах объяснение ставят вопрос: вправе ли другие решать, какую версию мира получит человек? Сам кадр не устанавливает чей-либо мотив.",
  },
  {
    lens: "craft", spoilerLevel: "NONE", support: { evidenceIds: ["truman-ev-light"] },
    text: "Крупный план выделяет слово Sirius; продолжение наклейки закрыто. По одному изображению нельзя проверить длительность, монтаж или звук.",
  },
];

// Bounded 6-lens readings for the three further dramatic pivot scenes across
// Acts 02–04 (MINOR, MAJOR, ENDING). Every reading cites only evidence inside
// the same scene and explicitly names its verification boundary.
const paranoiaSceneReadings: FilmSceneReading[] = [
  {
    lens: "story", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-radio", "truman-ev-europe", "truman-ev-elevator"] },
    text: "В одной главе сходятся три сбоя быта: текст субтитров с координацией маршрута, газетная полоса о зачистке бездомных и лифт, за дверью которого открывается служебный коридор. Каждый элемент проверен отдельно; звук радио по кадру не сверялся.",
  },
  {
    lens: "people", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-radio", "truman-ev-elevator"] },
    text: "Труман переходит от пассивного удивления к проверке пространства на прочность — он открывает служебную дверь и видит съёмочную изнанку. По отдельным кадрам нельзя определить его внутреннее состояние помимо видимого действия.",
  },
  {
    lens: "relationships", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-radio", "truman-ev-elevator"] },
    text: "Город впервые проявляется как скоординированная массовка: в тексте субтитров появляется команда «Stand by, all extras», а за дверью лифта стоят люди со съёмочной площадки. Реакцию близких из этих кадров вывести нельзя.",
  },
  {
    lens: "ideas", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-europe", "truman-ev-elevator"] },
    text: "Декорация держится не на запретах, а на правдоподобных объяснениях в газетах и привычных границах маршрута. Как только человек сходит с привычной траектории, за дверью видна конструкция.",
  },
  {
    lens: "moral-world", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-radio", "truman-ev-europe"] },
    text: "Печать и наблюдение работают на удержание прежней картины мира; при этом по одному кадру газеты нельзя установить, тот ли самый бездомный снят рядом с полицейским.",
  },
  {
    lens: "craft", spoilerLevel: "MINOR", support: { evidenceIds: ["truman-ev-elevator", "truman-ev-radio"] },
    text: "Пространственный сдвиг показан буквально — вместо кабины за створками открывается глубина съёмочного коридора. Длительность прохода и звучание частоты отдельными кадрами и SRT не доказываются.",
  },
];

const mococoaSceneReadings: FilmSceneReading[] = [
  {
    lens: "story", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles", "truman-ev-knife", "truman-ev-knife-tools", "truman-ev-meryl-held"] },
    text: "Домашний разговор распадается на рекламную вставку о какао, эпизод с кухонными инструментами «Chef's Pal» и физическое удержание Мэрил. Визуальные кадры и текстовая дорожка субтитров проверены раздельно.",
  },
  {
    lens: "people", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-knife-tools", "truman-ev-meryl-held", "truman-ev-knife-call"] },
    text: "Срыв делает обоих участников уязвимыми: Мэрил держит кухонные инструменты перед собой, Труман удерживает её, в субтитрах и проверенной дорожке звучит «Do something!». Отдельные кадры и аудио без привязки говорящего не устанавливают ничьих намерений.",
  },
  {
    lens: "relationships", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles", "truman-ev-meryl-held"] },
    text: "Именно внутри брака контрактная речь и интимный конфликт сталкиваются лоб в лоб: реклама врывается в минуту, когда человек ждёт ответа от жены. Кто именно адресат просьбы «Do something!», по SRT и одной дорожке не установлено.",
  },
  {
    lens: "ideas", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-cocoa-subtitles", "truman-ev-tools-subtitles"] },
    text: "Язык потребления вытесняет язык близости: реплики о «натуральных бобах» и выборе «dice me, slice me or peel me» подменяют разговор на товарную витрину. Интонация этих реплик отдельно не сверялась.",
  },
  {
    lens: "moral-world", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-knife-tools", "truman-ev-meryl-held"] },
    text: "Сцена не позволяет свести конфликт к схеме «герой против злодейки»: обман разрушает доверие Трумана, но удержание человека на кухне тоже показано без оправдания. Объяснение давления роли не равно оправданию поступка.",
  },
  {
    lens: "craft", spoilerLevel: "MAJOR", support: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-meryl-held"] },
    text: "Реквизит «Chef's Pal» сначала лежит в упаковке на столе, затем оказывается в руках Мэрил, а точка наблюдения в кадре с удержанием показывает кухню через экран трансляции. Монтажный ритм между этими кадрами здесь не измеряется.",
  },
];

const finalActSceneReadings: FilmSceneReading[] = [
  {
    lens: "story", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-wall", "truman-ev-dialog", "truman-ev-nocamera", "truman-ev-exit"] },
    text: "Труман доходит до плоской панели неба с лестницей, в субтитрах фиксируется разговор с создателем и реплика об отсутствии камеры в голове, после чего герой кланяется в проёме двери EXIT.",
  },
  {
    lens: "people", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-nocamera", "truman-ev-exit"] },
    text: "Даже в полностью просматриваемом мире Труман сохраняет внутреннюю непрозрачность («У вас никогда не было камеры в моей голове»); в записи финала зафиксирована прощальная формула, а на кадре виден поклон у двери. Интонация не установлена.",
  },
  {
    lens: "relationships", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-dialog", "truman-ev-nocamera"] },
    text: "В финальном разговоре сталкиваются две позиции: один предлагает защищённость внутри павильона, другой отказывается оставаться объектом заботы без согласия. Голоса и интонации диалога по тексту субтитров не сверялись.",
  },
  {
    lens: "ideas", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-wall", "truman-ev-dialog"] },
    text: "Лестница упирается в нарисованный горизонт, а вопрос «Ничего не было настоящим?» получает ответ «Настоящим был ты» — граница между подлинной личностью и искусственной средой становится видимой буквально.",
  },
  {
    lens: "moral-world", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-dialog", "truman-ev-exit"] },
    text: "Финал сталкивает безопасность без свободы и шаг в неизвестность без гарантий. Кадр с дверью EXIT показывает выбор ухода, но не обещает, что внешний мир окажется лёгким или чистым.",
  },
  {
    lens: "craft", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-wall", "truman-ev-exit"] },
    text: "Оптическая иллюзия горизонта разбирается в одном пространстве: небо оказывается плоской стенкой, а проём двери EXIT образует тёмный прямоугольник, в который уходит фигура героя.",
  },
];

const trumanSceneLensReadingsById: Record<string, FilmSceneReading[]> = {
  "truman-sc-day-10909": spotlightReadings,
  "truman-sc-paranoia": paranoiaSceneReadings,
  "truman-sc-mococoa": mococoaSceneReadings,
  "truman-sc-final-act": finalActSceneReadings,
};

export const theTrumanShowCanonicalPackage: FilmPackage = {
  schemaVersion: 1,
  comparison: trumanComparison,
  film: {
    slug: "the-truman-show",
    title: "Шоу Трумана",
    originalTitle: "The Truman Show",
    year: 1998,
    director: "Питер Уир",
    runtime: "103 мин",
    genre: ["драма", "комедия", "антиутопия"],
    premise:
      "Труман живёт в тихом Сихейвене и не знает, что его город — декорация телешоу. Первые сбои дают ему повод усомниться в привычном мире.",
    catalogTeaser: "Каждое утро Труман здоровается с соседями. Что заставляет нас всматриваться в этот обыкновенный ритуал?",
    thesisQuestion:
      "Что дороже: безопасная клетка, где всё устроено, — или истина, за которую придётся заплатить всем, что имеешь?",
    status: "published",
  },
  ingest: {
    edition: {
      state: "LOCKED",
      sourceId: "truman-src-master-bdrip",
      editionIdentity: "The Truman Show (1998) BDRip.mkv; Matroska; 13,099,008,485 bytes; SHA-256 E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575",
      measuredRuntimeSeconds: 6177.792,
      timestampConvention: "Matroska presentation timeline from 00:00:00.000; timestamps are elapsed PTS seconds including all opening material present in this file.",
      verifiedAt: "2026-10-28",
      frameRate: "24000/1001",
      audioTrack: "English Original DTS 5.1, 1536 kb/s (stream 5)",
      subtitleTrack: "Embedded English SubRip (stream 8)",
      masterDigest: "sha256:E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575",
    },
    masterSegmentation: trumanMasterSegmentation,
  },
  scenes: trumanCanonicalScenes.map((scene) => ({
    id: scene.id,
    lensReadings: trumanSceneLensReadingsById[scene.id],
    sequenceIndex: scene.sequenceIndex,
    shortLabel: scene.shortLabel,
    summary: scene.summary,
    startTimestampSeconds: scene.startTimestampSeconds,
    endTimestampSeconds: scene.endTimestampSeconds,
    // The inventory decides. A scene it has not checked yet is DRAFT here, so a
    // future PENDING shows as «черновая» instead of being promoted by this file.
    verificationState: scene.verificationState === "VERIFIED" ? "VERIFIED" : "DRAFT",
    spoilerLevel:
      scene.endTimestampSeconds >= 5264.092
        ? ("ENDING" as const)
        : scene.endTimestampSeconds >= 3176.631
          ? ("MAJOR" as const)
          : scene.endTimestampSeconds >= 1769.225
            ? ("MINOR" as const)
            : ("NONE" as const),
    // The scene level above answers «where in the film», and a timestamp is the
    // right source for that. It is the wrong source for the name: the index is
    // rendered outside the article's own projection, so a label that reveals
    // more than its timestamp does reaches the reader directly. The inventory
    // carries that separate answer; it is passed through unchanged, and the
    // render layer withholds the name until the reader reaches its level.
    labelSpoilerLevel: scene.labelSpoilerLevel,
  })),
  evidence: trumanEvidenceWithHistory,
  /**
   * The readable layer of the same edition. Validated against the evidence
   * graph above and the measured timing dataset, so neither a timestamp nor a
   * number can be typed in by hand.
   */
  article: theTrumanShowArticle,
  investigation: theTrumanShowInvestigation,
  modules: [
    {
      id: "truman-mod-story",
      kind: "story",
      eyebrow: "01 / История",
      heading: "Как устроена история",
      spoilerLevel: "NONE",
      summary:
        "Тридцать лет тележизни одного человека, уложенные в один день катастрофы: мир, построенный как реклама, начинает давать сбои — и герой проверяет его на прочность.",
      summarySupport: { evidenceIds: ["truman-ev-daycount", "truman-ev-routine"] },
      beats: [
        {
          id: "truman-story-morning",
          label: "Идеальное утро",
          summary: "Расписание, приветствия, реклама, работа: жизнь Трумана — отлаженный спектакль, в котором он единственный не знает текста.",
          spoilerLevel: "NONE",
          support: { evidenceIds: ["truman-ev-greeting", "truman-ev-kaiser"] },
        },
        {
          id: "truman-story-crack",
          label: "Трещина",
          summary: "Студийный прожектор оказывается на улице; в субтитрах обломки объясняют деталями самолёта — первая трещина в декорациях. Кадр и текст проверены отдельно.",
          spoilerLevel: "NONE",
          support: { evidenceIds: ["truman-ev-light", "truman-ev-light-explanation"] },
        },
        {
          id: "truman-story-interference",
          label: "Помехи",
          summary: "В субтитрах появляется маршрут и команда статистам; на отдельном кадре виден Труман в машине. Первая полоса о «погроме бездомных» предлагает объяснение другой ситуации. Связь эпизодов со слежкой — интерпретация, а звук этой проверкой не установлен.",
          spoilerLevel: "MINOR",
          support: { evidenceIds: ["truman-ev-radio", "truman-ev-europe", "truman-ev-elevator"] },
        },
        {
          id: "truman-story-wound",
          label: "Живая рана",
          summary: "Воспоминание о «утонувшем» отце и образ Сильвии — две точки настоящей боли и настоящей любви, вокруг которых вращается вся его тоска по Фиджи.",
          spoilerLevel: "MINOR",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-sylvia", "truman-ev-fiji"] },
        },
        {
          id: "truman-story-ghost",
          label: "Призрак",
          summary: "«Погибший» отец оказывается нищим на улице — и его тут же уводит толпа «случайных» прохожих; городская пресса немедленно переобувается в кампанию против бездомных.",
          spoilerLevel: "MINOR",
          support: { evidenceIds: ["truman-ev-ghost", "truman-ev-album", "truman-ev-europe"] },
        },
        {
          id: "truman-story-locked",
          label: "Запертые дороги",
          summary: "Турагентство с плакатами-предупреждениями, паника на мосту, «утечка» на АЭС и полицейский, знающий его по имени: Труман проверяет границы мира — и мир защищается.",
          spoilerLevel: "MAJOR",
          support: { evidenceIds: ["truman-ev-poster", "truman-ev-bridge", "truman-ev-plant"] },
        },
        {
          id: "truman-story-collapse",
          label: "Распад семейного контракта",
          summary: "Срыв Мэрил и успокаивающий разговор Марлона показывают трещины в управляемых отношениях. Возвращение отца показано у ограждения моста и на мониторе аппаратной.",
          spoilerLevel: "MAJOR",
          support: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-fingers", "truman-ev-marlon", "truman-ev-reunion"] },
        },
        {
          id: "truman-story-exit",
          label: "Море, шторм и дверь",
          summary: "Исчезновение из-под камер, первая остановка эфира за тридцать лет, «включённое» солнце, шторм против одного человека, стена под нарисованным небом — и дверь EXIT, в которую Труман уходит с поклоном.",
          spoilerLevel: "ENDING",
          support: { evidenceIds: ["truman-ev-escape", "truman-ev-cuesun", "truman-ev-boat", "truman-ev-storm", "truman-ev-wall", "truman-ev-exit"] },
        },
      ],
    },
    {
      id: "truman-mod-characters",
      kind: "characters",
      eyebrow: "02 / Персонажи",
      heading: "Кто есть кто в Сихейвене",
      spoilerLevel: "NONE",
      characters: [
        {
          id: "truman-ch-truman",
          name: "Труман Бёрбанк",
          presentation: "ASPIRATIONAL",
          identification: "HIGH",
          wants: "В начале он живёт привычным распорядком; его дальнейшие желания раскрываются по ходу истории.",
          fears: "По материалам первого утра его страхи пока нельзя надёжно определить.",
          loyalties: "Приветствия соседям показывают повседневные связи; глубину его привязанностей ещё предстоит разобрать.",
          contradiction: "Зрители следят за его повседневной жизнью, а сам он не знает, что стал героем телешоу.",
          profileSpoilerLevel: "NONE",
          interpretiveSpoilerLevel: "ENDING",
          believes: "Внутренний голос подсказывает ему, что мир можно проверить и что за горизонтом есть настоящее",
          selfDeception: "Годами уговаривает себя, что «всё в порядке»: удобная жизнь заглушает накопившиеся нестыковки",
          arcSummary: "От милого неведения — через страх воды, память об отце и желание найти Сильвию на Фиджи — к проверке мира экспериментом и выбору неизвестного. Эти привязанности не отменяют того, что их глубину мы интерпретируем, а не измеряем.",
          unchanged: "Доверчивость и потребность в близком человеке остаются при нём и после прозрения: он уходит не ожесточившимся, а всё тем же, кто хочет, чтобы рядом был кто-то настоящий.",
          arcCredibility: { level: "HIGH", note: "Поворот накапливается, а не срабатывает: страх воды, сбившееся радио, вернувшийся «отец» и повторяющиеся лица складываются в улику, а не в озарение. Финальный выбор вырастает из уже показанной способности проверять мир делом." },
          roleInArgument: "Доказательство фильма: человек не сводим к навязанной ему роли; даже тридцать лет эфира не отменяют его «я»",
          counterpoint: "Смелость выйти не делает неизвестное безопасным: он принимает риск, не зная, что ждёт за дверью.",
          visual: { assetId: "illu-truman-caric-tag", spoilerLevel: "NONE", caption: "Человек как товар — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-daycount", "truman-ev-greeting", "truman-ev-routine"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-fiji", "truman-ev-sylvia", "truman-ev-drowning", "truman-ev-bridge", "truman-ev-exit"] },
        },
        {
          id: "truman-ch-christof",
          name: "Кристоф",
          presentation: "CAUTIONARY",
          identification: "LOW",
          wants: "Сохранить устроенный им мир и продолжить шоу.",
          fears: "Потеря контроля — главный риск для его замысла.",
          loyalties: "Ставит сохранение проекта выше свободы его героя.",
          contradiction: "Представляет Сихейвен образцовым миром, одновременно ограничивая возможность Трумана покинуть его.",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "ENDING",
          believes: "В интервью звучит убеждение, что Труман предпочитает свою клетку.",
          selfDeception: "В его представлении о благе забота становится основанием для контроля.",
          arcSummary: "От управления Сихейвеном к финальному столкновению с волей человека, которого он привык направлять.",
          unchanged: "До последнего разговора предлагает герою безопасность устроенного мира.",
          arcCredibility: { level: "HIGH", note: "Его падение подготовлено тем же, чем он управлял: шоу держалось на любопытстве Трумана — и проиграло тому же любопытству." },
          roleInArgument: "Образ власти, присвоившей себе право определять чужое благо.",
          counterpoint: "Его желание защитить Трумана может быть искренним. Но забота не устраняет вопрос согласия и не оправдывает принуждение.",
          visual: { assetId: "illu-truman-caric-trophy", spoilerLevel: "MAJOR", caption: "Создатель и его «трофей» — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-interviews", "truman-ev-marlon"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-cuesun", "truman-ev-storm", "truman-ev-dialog"] },
        },
        {
          id: "truman-ch-meryl",
          name: "Мэрил Бёрбанк",
          presentation: "MIXED",
          identification: "LOW",
          wants: "Сохранять роль жены в устроенном шоу.",
          fears: "Кухонный конфликт обнажает уязвимость её положения.",
          loyalties: "Супружеская роль и требования эфира сталкиваются в домашнем разговоре.",
          contradiction: "Вместо взаимной открытости супругов зритель видит соединение семейной жизни и рекламы.",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "Её профессиональная роль ставит вопрос о границах служебной лояльности.",
          selfDeception: "Возможное самооправдание — воспринимать участие в обмане как обычную работу.",
          arcSummary: "Рекламная речь, кухонные инструменты и физическое удержание превращают бытовую сцену в конфликт.",
          unchanged: "Даже семейный разговор остаётся частью телевизионного представления.",
          arcCredibility: { level: "MEDIUM", note: "Ключевые моменты конфликта видны в выборочных кадрах; интонации и непрерывный ход сцены требуют отдельного просмотра." },
          roleInArgument: "Показывает цену системы для «профессионалов»: её положение уязвимо, а реплики написаны другими. Что ложь делает с самим лгущим, по этим материалам не устанавливается",
          counterpoint: "Ответственность за участие в обмане и безопасность человека в конфликте — два самостоятельных нравственных вопроса.",
          visual: { assetId: "illu-truman-caric-grater", spoilerLevel: "MAJOR", caption: "Роль и реклама — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-mococoa", "truman-ev-fingers"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call"] },
        },
        {
          id: "truman-ch-marlon",
          name: "Марлон",
          presentation: "MIXED",
          identification: "PARTIAL",
          wants: "Быть «лучшим другом» — ролью, в которой он прожил всю жизнь рядом с Труманом",
          fears: "Риск провалить роль в прямом эфире; фильм не раскрывает его страхи целиком",
          loyalties: "Верен Труману ровно настолько, насколько это совместимо со служебной ролью: дружба для него — обязанность с расписанием.",
          contradiction: "Его дружба — единственное, что Труман считал настоящим, и именно ею манипулируют сильнее всего",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "Уверяет друга, что не стал бы ему лгать; в контексте управляемого шоу обещание становится нравственно двусмысленным",
          selfDeception: "Возможное оправдание своего участия — верность роли вместо верности другу.",
          arcSummary: "От непринуждённого общения и рекламной реплики о пиве к разговору, в котором обещание честности приобретает особый вес.",
          unchanged: "Продолжает занимать место близкого друга, хотя доверие между ними обслуживает чужой замысел.",
          arcCredibility: { level: "MEDIUM", note: "Сцену дружеской поддержки можно читать и как часть эфира. Повтор в субтитрах сам по себе не доказывает пересъёмку, а чувства Марлона по доступным кадрам не устанавливаются." },
          roleInArgument: "Чем ближе человек, тем тяжелее злоупотребление его доверием",
          counterpoint: "Участие во лжи не доказывает, что все чувства Марлона поддельны. Из субтитров также нельзя вывести, кто и зачем повторяет обещание.",
          visual: { assetId: "illu-truman-caric-friend", spoilerLevel: "MAJOR", caption: "Дружба как роль — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-beer"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-marlon", "truman-ev-reunion"] },
        },
        {
          id: "truman-ch-sylvia",
          name: "Сильвия / «Лорен»",
          presentation: "ASPIRATIONAL",
          identification: "PARTIAL",
          wants: "Вырвать Трумана из эфира: сказать правду и добиться закрытия шоу",
          fears: "Что её голос утонет в машине развлечений и Труман останется «звездой» навсегда",
          loyalties: "Верна правде о Трумане и своей любви к нему — и не соглашается обменять ни то, ни другое на эфир.",
          contradiction: "Внутри устроенного представления появляется человек, который пытается раскрыть его тайну, — и шоу стремится убрать его из жизни героя.",
          profileSpoilerLevel: "MINOR",
          interpretiveSpoilerLevel: "MINOR",
          believes: "Человек не может быть контентом: правда, сказанная один раз, стоит больше тридцати лет эфира",
          selfDeception: "Недооценивает силу удобной лжи: правда, сказанная один раз, была нейтрализована за минуты",
          arcSummary: "Попытка Сильвии сказать правду оставляет след в жизни Трумана: её образ связан с его мечтой о Фиджи.",
          unchanged: "Готовность спорить с создателем публично: её протест не слабеет с годами.",
          arcCredibility: { level: "MEDIUM", note: "Выборочные материалы не дают полной картины её жизни между знакомством с Труманом и публичным протестом." },
          roleInArgument: "Голос правды изнутри шоу: её протест адресован человеку, а не образу, и это противопоставляет её аудитории, для которой Труман — зрелище. Насколько это чувство взаимно и как его называть, по выборочным материалам не устанавливается",
          counterpoint: "Её позиция показана фрагментарно: решимость сказать правду не раскрывает всех мотивов и не делает её всесильной.",
          profileSupport: { evidenceIds: ["truman-ev-sylvia"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-fiji"] },
        },
        {
          id: "truman-ch-mother",
          name: "Мать Трумана",
          presentation: "MIXED",
          identification: "LOW",
          wants: "Сохранять привычный семейный уклад.",
          fears: "Вопросы о прошлом ставят привычные семейные объяснения под сомнение.",
          loyalties: "Материнская роль существует внутри устроенной жизни Трумана.",
          contradiction: "Семейный альбом, обычно хранящий общую память, становится частью мира с неравным доступом к правде.",
          profileSpoilerLevel: "MINOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "Обращается к семейной памяти как к источнику близости.",
          selfDeception: "Возможное оправдание участия в шоу — сохранение спокойствия в семье.",
          arcSummary: "Эпизод с альбомом раскрывает значение семейной памяти для устроенного мира героя.",
          unchanged: "Обращается к привычной форме материнской близости.",
          arcCredibility: { level: "MEDIUM", note: "Оценка участия в обмане оставляет отдельным вопрос о её личных чувствах." },
          roleInArgument: "Семейное доверие требует правды.",
          counterpoint: "Оценка участия в обмане оставляет отдельным вопрос о её личных чувствах.",
          profileSupport: { evidenceIds: ["truman-ev-album"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-album", "truman-ev-conception"] },
        },
      ],
    },
    {
      id: "truman-mod-relationship",
      kind: "relationship",
      eyebrow: "03 / Отношения",
      heading: "Труман и Мэрил: брак внутри шоу",
      spoilerLevel: "MAJOR",
      label: "Семейная жизнь в эфире",
      summary:
        "Семейная жизнь Трумана и Мэрил устроена внутри шоу: интимность соседствует с рекламой. Фильм делает это видимым; вопрос, какую цену платит обманывающая сторона, остаётся открытым — доступа к её внутренней жизни кадры не дают.",
      summarySupport: { evidenceIds: ["truman-ev-fingers", "truman-ev-mococoa"] },
      participantCharacterIds: ["truman-ch-truman", "truman-ch-meryl"],
      events: [
        {
          id: "truman-rel-ad-break",
          label: "Брак как рекламная пауза",
          change: "В субтитрах ссоры есть рекламный текст о какао и просьба «Сделай же что-нибудь!». На отдельных кадрах видны упаковка на столе и инструменты в руках Мэрил; автора и адресата просьбы по этим материалам не установить.",
          tone: "fracture",
          dimensions: [
            { dimension: "TRUTHFULNESS", before: "Труман верит, что его брак — частная жизнь", after: "Брак оказывается рекламной паузой с реквизитом из магазина" },
            { dimension: "TRUST", before: "Полное доверие к жене", after: "Сомнение, которое уже не рассосётся" },
          ],
          support: { evidenceIds: ["truman-ev-cocoa-subtitles", "truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-rel-ads",
          label: "Кухня как рекламная площадка",
          change: "Мэрил между репликами жены вставляет рекламные тексты; интимное пространство семьи продано спонсорам",
          tone: "pressure",
          dimensions: [{ dimension: "BOUNDARIES", before: "Дом — личное пространство", after: "Каждая кухня — эфирная площадка" }],
          support: { evidenceIds: ["truman-ev-mococoa"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-rel-knife",
          label: "Инструменты и «Сделай же что-нибудь!»",
          change: "Кадры с инструментами и удержанием показывают конфликт, а субтитры записывают просьбу; по ним нельзя установить её автора, адресата или внутреннее состояние Мэрил.",
          tone: "fracture",
          dimensions: [
            { dimension: "TRUST", before: "Иллюзия команды «мы»", after: "Доверие оказывается под вопросом; автор и адресат просьбы не установлены" },
            { dimension: "POWER", before: "Труман — «глава дома» по сценарию", after: "Видно, кто на самом деле держит сценарий" },
          ],
          support: { evidenceIds: ["truman-ev-knife-tools", "truman-ev-knife-call", "truman-ev-meryl-held"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-rel-end",
          label: "Конец контракта",
          change: "С исчезновением Трумана из эфира фиктивный брак прекращается сам собой: не будет героя — не будет и «жены»",
          tone: "repair",
          dimensions: [{ dimension: "RESPONSIBILITY", before: "Мэрил «несёт» фиктивную семью за гонорар", after: "Возможность выйти из лжи и начать свою жизнь" }],
          support: { evidenceIds: ["truman-ev-escape"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-friendship",
      kind: "relationship",
      eyebrow: "03 / Отношения",
      heading: "Труман и Марлон: дружба внутри шоу",
      spoilerLevel: "MAJOR",
      label: "Дружба в прямом эфире",
      summary:
        "Дружба Трумана с Марлоном существует внутри оплачиваемого представления. Её можно прочитать как настоящую привязанность, скомпрометированную работой, или как убедительную профессиональную роль. Проверенные кадры и субтитры не позволяют установить чувства Марлона; для Трумана же неравенство знания делает доверие уязвимым.",
      summarySupport: { evidenceIds: ["truman-ev-beer", "truman-ev-marlon"] },
      participantCharacterIds: ["truman-ch-truman", "truman-ch-marlon"],
      events: [
        {
          id: "truman-friend-beer",
          label: "Мост, пиво и Фиджи",
          change: "После сорванной попытки уехать разговор о Фиджи соседствует с рекламой пива. Сцену можно читать как жест дружбы и одновременно как часть шоу; искренность участников по субтитрам не измерить.",
          tone: "trust",
          dimensions: [
            { dimension: "TRUST", before: "Ритуал дружбы", after: "Возможная близость существует внутри эфира" },
          ],
          support: { evidenceIds: ["truman-ev-beer"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-friend-earpiece",
          label: "Обещание, записанное дважды",
          change: "Во встроенных субтитрах обещание не лгать записано дважды, почти одинаково. По субтитрам нельзя установить, кто произнёс повтор и почему; сцена ставит доверие друга в контекст управляемого шоу",
          tone: "fracture",
          dimensions: [
            { dimension: "TRUTHFULNESS", before: "«Марлон не может мне врать»", after: "Повтор виден в субтитрах; тон и происхождение повтора требуют проверки звука" },
            { dimension: "TRUST", before: "Друг как опора", after: "Возможное противоречие между дружбой и обязанностью перед шоу" },
          ],
          support: { evidenceIds: ["truman-ev-marlon", "truman-ev-marlon-retake"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-friend-reunion",
          label: "«Возвращение отца»",
          change: "Возвращение отца описывается как часть управления Труманом. Конкретную роль Марлона в непрерывной сцене ещё нужно проверить; доступная запись этого не устанавливает.",
          tone: "fracture",
          dimensions: [
            { dimension: "RESPONSIBILITY", before: "Друг рядом в трудную минуту", after: "Шоу управляет обстоятельствами; участие Марлона в самом возвращении остаётся на проверке" },
          ],
          support: { evidenceIds: ["truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
      ],
    },
    {
      id: "truman-mod-creator",
      kind: "relationship",
      eyebrow: "03 / Отношения",
      heading: "Труман и Кристоф: звезда и создатель",
      spoilerLevel: "ENDING",
      label: "Звезда и создатель",
      summary:
        "Главная связь фильма — односторонняя и тридцатилетняя: Кристоф знает о Трумане всё, Труман о Кристофе — ничего. Отцовство и управление соединены в одном лице: забота без согласия и без личной встречи. Называть эту заботу любовью — интерпретация, а не установленный факт.",
      summarySupport: { evidenceIds: ["truman-ev-interviews", "truman-ev-dialog"] },
      participantCharacterIds: ["truman-ch-truman", "truman-ch-christof"],
      events: [
        {
          id: "truman-creator-nursery",
          label: "Колыбель под камерами",
          change: "С рождения героя создатель наблюдает каждый шаг: первое слово, первый страх — всё записано и смонтировано; «отцовство» без знакомства",
          tone: "pressure",
          dimensions: [{ dimension: "POWER", before: "Младенец и невидимый взрослый", after: "Взрослый человек, чья жизнь — чужой черновик" }],
          support: { evidenceIds: ["truman-ev-daycount"] },
          spoilerLevel: "NONE",
        },
        {
          id: "truman-creator-cell",
          label: "«Он предпочитает клетку»",
          change: "В интервью TruTalk Кристоф публично уверен в своей звезде: если бы Труман всерьёз хотел правды — его бы не удержать; звонок Сильвии превращает уверенность в спор",
          tone: "pressure",
          dimensions: [{ dimension: "TRUTHFULNESS", before: "Создатель «знает» героя лучше, чем тот себя", after: "Сильвия публично оспаривает право Кристофа говорить от имени Трумана" }],
          support: { evidenceIds: ["truman-ev-trutalk"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-creator-storm",
          label: "«Тебе придётся меня убить»",
          change: "Спор доходит до шторма: создатель поднимает волны на собственного «сына». По проверенным кадрам дальше видно, что воля героя оказывается вне его управления; что при этом происходит с самим Кристофом, кадры не устанавливают.",
          tone: "fracture",
          dimensions: [
            { dimension: "POWER", before: "Погодой и городом владеет он", after: "Волей владеет не он" },
            { dimension: "RESPONSIBILITY", before: "«Я дал ему нормальную жизнь»", after: "«Он родился в прямом эфире» — признание, что человек был форматом" },
          ],
          support: { evidenceIds: ["truman-ev-storm", "truman-ev-born-live"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-creator-door",
          label: "Диалог у двери",
          change: "Первый и последний разговор в жизни: «Кто вы?» — «Я — создатель…» — «Тогда кто я?» — «Звезда». Отношения выяснены за минуту: один — человек, другой — эфир",
          tone: "fracture",
          dimensions: [{ dimension: "TRUTHFULNESS", before: "Тридцать лет немого «отцовства»", after: "Правда названа: «настоящим был ты»" }],
          support: { evidenceIds: ["truman-ev-dialog"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-creator-bow",
          label: "Поклон вместо прощения",
          change: "В записи финала есть прощальная формула, поклон и дверь. Читать это как прощание «с декорацией» — интерпретация: текста проклятия в проверенных кадрах нет, но и мотив прощения по ним не устанавливается.",
          tone: "repair",
          dimensions: [{ dimension: "REPAIR", before: "Тиран и жертва", after: "Взрослый, закрывающий детство, — и старик, потерявший смысл" }],
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-family",
      kind: "family-youth",
      eyebrow: "04 / Семья и молодость",
      heading: "Детство, собранное в студии",
      spoilerLevel: "MINOR",
      summary:
        "Детство героя устроено как инженерный проект: по проверенным сценам видно, что события детства отбирались и монтировались — страх воды привит постановкой, «нормальность» поддерживается сценарием. Действительно ли за этим стоит воспитание-технология или забота с расчётом, кадры сами не решают.",
      summarySupport: { evidenceIds: ["truman-ev-drowning", "truman-ev-quota"] },
      observations: [
        {
          id: "truman-fam-father",
          domain: "PARENTAL_PRESENCE",
          subject: "Труман и «отец» Кирк",
          claim: "Единственное сильное мужское присутствие в детстве — актёр, чью «смерть» постановили, чтобы привить сыну страх воды и привязать его к острову.",
          counterevidence: "Попытку Кирка приблизиться к Труману можно читать как знак привязанности, но его чувства нельзя полностью установить по доступным материалам.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-ghost", "truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-example",
          domain: "PARENTAL_EXAMPLE",
          subject: "«Мать» и «жена» как образцы",
          claim: "Обе главные женщины в жизни Трумана играют роли по найму: мальчик вырастает, не видя ни одного близкого отношения, которое не было бы постановкой.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-fingers"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-authority",
          domain: "AUTHORITY",
          subject: "Школа Сихейвена",
          claim: "На мечту стать первопроходцем мальчику отвечают: «Исследовать больше нечего» — образовательная система купола гасит горизонт, а не расширяет его.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-nothing-left"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-discipline",
          domain: "DISCIPLINE_BOUNDARIES",
          subject: "Страх как метод",
          claim: "Дисциплиной здесь управляют не правилами, а фобией: «утонувший» отец, плакаты с молниями, телесюжеты об опасностях — границы мира вписаны в нервную систему ребёнка.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-fam-peers",
          domain: "PEER_PRESSURE",
          subject: "Марлон как «лучший друг»",
          claim: "Дружба — главный канал управления: именно близость Марлона используется, чтобы гасить сомнения Трумана («последнее, что я стал бы делать — врать тебе»).",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-marlon"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-mother",
          domain: "PARENTAL_PRESENCE",
          subject: "Мать: нежность по расписанию",
          claim: "Материнское тепло подаётся по команде: Кристоф поручает «маме» уговаривать Трумана завести детей, а семейный альбом пускается в ход как успокоительное после встречи с «призраком» отца.",
          counterevidence: "Нежность матери сыграна убедительно — и, возможно, местами настоящая: система использует человеческие чувства, но не всегда умеет их полностью сфабриковать.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-album", "truman-ev-conception"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-intimacy",
          domain: "SEXUAL_FORMATION",
          subject: "Интимность как сюжетный ход",
          claim: "Сексуальная жизнь Трумана спланирована продюсерами: близость не показывают в эфир, а «зачатие в прямом эфире» стоит в планах шоу — его телом и браком распоряжаются как контентом.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-conception"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-autonomy",
          domain: "REBELLION_AUTONOMY",
          subject: "Тайные планы Трумана",
          claim: "Автономия героя растёт в подполье: вырезки, схемы побега, проверки — взросление Трумана и есть путь от послушания к самостоятельности.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-fiji", "truman-ev-bridge"] },
          spoilerLevel: "MAJOR",
        },
      ],
    },
    {
      id: "truman-mod-meaning",
      kind: "meaning",
      eyebrow: "05 / Смысл",
      heading: "О чём на самом деле этот фильм",
      spoilerLevel: "NONE",
      theme: "Человек как контент — и цена жизни под наблюдением",
      question: "Допустимо ли делать жизнь другого человека развлекательным продуктом — и что победит в человеке: удобная декорация или истина?",
      apparentClaim:
        "Кажется, что фильм — про опасность тотальной слежки: злой продюсер против невинной жертвы.",
      counterevidence:
        "Но сам фильм смотрит на Трумана тем же взглядом, что и его зрители: съёмка «со скрытых камер» не даёт нам точки вне зрелища. Проверьте себя: в какой момент вы перестали подглядывать и начали сопереживать?",
      additionalReading: {
        spoilerLevel: "ENDING",
        text: "Финальный выход фильм превращает в зрелищное освобождение. Это не опровергает критику слежки, но усложняет её: зритель одновременно сочувствует Труману и получает удовольствие от развязки. Это редакционная интерпретация, а не установленный замысел авторов.",
        support: { evidenceIds: ["truman-ev-routine"], counterevidenceIds: ["truman-ev-exit"] },
      },
      confidence: "HIGH",
      support: { evidenceIds: ["truman-ev-interviews", "truman-ev-routine"] },
    },
    {
      id: "truman-mod-teaching",
      kind: "teaching-signals",
      eyebrow: "06 / Чему учит картинка",
      heading: "Обучающие сигналы кадра",
      spoilerLevel: "NONE",
      signals: [
        {
          id: "truman-sig-ads",
          type: "COMIC_NORMALIZATION",
          subject: "Реклама, вшитая в быт",
          interpretation: "Продакт-плейсмент подан как фоновый юмор — но именно он приучает зрителя к мысли, что любое человеческое пространство продаётся.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-kaiser", "truman-ev-mococoa", "truman-ev-beer"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-sig-safety",
          type: "UNCHALLENGED_ASSUMPTION",
          subject: "«Стабильность = счастье»",
          interpretation: "Мир Сихейвена не спорит с формулой «у нас безопасно» — он её просто повторяет, пока герой не начинает проверять. Фильм показывает, как повторяемость подменяет проверку; происходит ли при этом замена мышления, кадры не измеряют.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-greeting", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-cozy",
          type: "COMIC_NORMALIZATION",
          subject: "Эфир как фон жизни",
          interpretation: "Для зрителей внутри фильма шоу Трумана — просто фон: бар, ванна, ночная смена. Повседневность потребления — самый тихий обучающий сигнал картины: чужая жизнь как обои, включённая «просто для компании».",
          counterevidence: "Финальные кадры показывают тех же зрителей: способность переключить канал — не обязательно бесчувственность, но фильм честно оставляет вопрос открытым.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-routine"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-headlines",
          type: "REPEATED_PATTERN",
          subject: "Заголовки как забор",
          interpretation: "Газетный заголовок о бездомности можно прочитать как готовое объяснение события, а городской плакат — как приглашение остаться. Отдельные кадры не устанавливают, что на газетной фотографии тот же человек, которого видел Труман, или какой тон звучит в сцене.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-europe", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-antimodel",
          type: "ANTI_MODEL",
          subject: "Кристоф как «благодетель»",
          interpretation: "Даже если создатель искренне верит в свою миссию, ссылка на заботу не снимает вопроса о принуждении. Это прочтение патернализма, а не установленный по субтитрам факт о его чувствах.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-interviews", "truman-ev-cuesun", "truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-sig-cost",
          type: "COST_OR_PUNISHMENT",
          subject: "Цена пробуждения",
          interpretation: "За каждое движение к правде Труман платит страхом, паникой и изоляцией — фильм честно показывает: выход из ложного мира не бесплатен.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-bridge", "truman-ev-plant"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-sig-romance",
          type: "ROMANTICIZATION",
          subject: "Романтика побега",
          interpretation: "Прощальная формула и поклон придают уходу Трумана торжественность. Привычный жест героя становится жестом выбора, и это меняет то, как зритель оценивает его решение.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-sig-audience",
          type: "ENDING_RESOLUTION",
          subject: "Зрители после финала",
          interpretation: "Реплика охранников «что ещё идёт?» — холодный душ: потребление чужой жизни не делает зрителя лучше; эмпатия в эфире — не то же, что милосердие в жизни.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
      ],
    },
    {
      id: "truman-mod-craft",
      kind: "craft",
      eyebrow: "07 / Ремесло",
      heading: "Как сделан фильм",
      spoilerLevel: "NONE",
      observations: [
        {
          id: "truman-craft-vignette",
          mechanism: "POINT_OF_VIEW",
          observation: "В интервью American Cinematographer Питер Уир и оператор Питер Бизу рассказывают о широкоугольной оптике и виньетках, которыми создавали ощущение наблюдения. Не каждый необычный ракурс обязательно изображает камеру шоу.",
          interpretiveEffect: "Такое обрамление можно читать как приглашение занять позицию наблюдателя; это интерпретация формы, а не доказательство места каждой камеры.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-routine"] },
          contextSourceIds: ["truman-src-asc"],
          detail: {
            summary: "Как сделан взгляд из радиоприёмника",
            screen: "ASC описывает и иллюстрирует ракурс, в котором Труман за рулём виден через обрамление с цифровыми индикаторами радио. Это описание источника; кадр здесь не воспроизводится, исходную сцену со звуком мы не сверяли.",
            production: "По словам Бизу, из автомобиля сняли приборную панель и двигатель, чтобы свободнее разместить камеру. Широкоугольный объектив поставили там, где находился бы радиоприёмник, и перед ним установили маску (gobo).",
            postProduction: "Майк Макалистер добавил при композитинге маленькие жидкокристаллические цифровые индикаторы, чтобы обозначить взгляд изнутри радио.",
            quote: "added a masking gobo in front of the lens",
            attribution: "Питер Бизу, интервью American Cinematographer, 1998",
          },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-craft-seaside",
          mechanism: "PRODUCTION_DESIGN",
          observation: "В записи утреннего маршрута упоминаются соседи и улица. Отдельно статья American Cinematographer называет реальный город Сисайд во Флориде натурой для Сихейвена; это производственный источник, а не вывод из субтитров приветствия.",
          interpretiveEffect: "Использование реального города можно прочитать как сочетание знакомого пространства с ощущением искусственно устроенного мира.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-routine"] },
          contextSourceIds: ["truman-src-asc"],
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-craft-performance",
          mechanism: "PERFORMANCE",
          observation: "Лора Линни играет актрису, играющую жену: рекламные улыбки «в камеру», пластика по каталогам 1950-х и настоящая паника за роль — двойная игра без единого слова «в лоб».",
          interpretiveEffect: "Расхождение между «актрисой» и «женой» — главный измерительный прибор фильма: чем сильнее трещина, тем яснее зритель видит цену лжи.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-knife", "truman-ev-knife-tools"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-craft-light",
          mechanism: "LIGHTING",
          observation: "«Включите солнце» — свет в куполе подчинён кнопке. В ночных поисках по команде поднимается искусственное солнце: для съёмки этого эпизода команда оператора построила поднимающийся источник света, и производственный приём повторяет саму идею сцены.",
          interpretiveEffect: "То, что в обычном мире означает наступление утра, здесь становится распоряжением аппаратной: природное явление оказывается чьим-то решением.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-cuesun"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-craft-music",
          mechanism: "MUSIC",
          observation: "В авторских заметках к альбому Питер Уир объясняет, что выбирал музыку и от собственного лица, и от лица Кристофа: внутри вымышленного шоу звучат записи, а при необходимости музыку создают работающие посменно исполнители.",
          interpretiveEffect: "Музыка становится частью устройства наблюдения: создатель шоу может направлять эмоциональное восприятие чужой жизни, а режиссёр фильма использует тот же приём, чтобы поставить зрителя перед нравственным вопросом.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-storm"] },
          contextSourceIds: ["truman-src-glass-weir"],
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-craft-ending",
          mechanism: "EDITING_RHYTHM",
          observation: "Приветственная формула, с которой зритель познакомился в начале, возвращается в прощальной сцене. Поклон придаёт привычному жесту новое значение.",
          interpretiveEffect: "Возвращение знакомой формулы превращает прощание в точку, где повторяющийся ритуал становится выбором героя.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
      pressureAssessments: [
        {
          id: "truman-craft-empathy",
          kind: "EMPATHY",
          level: "MEDIUM",
          rationale: "Форма устроена так, что зритель смотрит вместе с аудиторией шоу: сопереживание включено, но фильм тут же ловит нас на этом сопереживании («что ещё идёт?»). Это описание эффекта, а не заявленного намерения авторов.",
          craftObservationIds: ["truman-craft-vignette", "truman-craft-performance"],
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-routine", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-craft-imitation",
          kind: "IMITATION",
          level: "LOW",
          rationale: "Мир показан как удушающая нормальность: подражать нечему и некому — герой, достойный подражания, занят выходом из мира, а не жизнью в нём.",
          craftObservationIds: ["truman-craft-vignette", "truman-craft-seaside"],
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-greeting", "truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-autopsy",
      kind: "autopsy",
      eyebrow: "08 / Вскрытие сцены",
      heading: "Стена и дверь",
      spoilerLevel: "ENDING",
      sceneId: "truman-sc-final-act",
      sceneLabel: "Край купола, дверь EXIT",
      act: "III акт, кульминация",
      motive: "Труман ищет край мира: он хочет увидеть границу своими глазами. Читать этот поиск как отказ от тайного побега — интерпретация, а не установленный замысел героя.",
      knowledge: "К моменту финала Труман уже столкнулся с тем, что небо и город устроены: граница найдена, реплики о шоу звучат в субтитрах. Что именно он знает о каждом участнике и что думает о себе без эфира — по выборке не устанавливается.",
      pressure: "Голос «создателя» с неба, миллионы зрителей, тридцать лет привычки и страха; против этого — скромное достоинство человека, у которого «не было камеры в голове».",
      consequence: "В записи финала зафиксированы прощальная формула и поклон у двери; как именно завершается эфир и что делают зрители, выходит за пределы проверенных кадров этого модуля.",
      claim: "Сцена переводит конфликт из плоскости «беглец против охраны» в плоскость «человек против роли»: Труман выигрывает не скорость и не силу, а отказ быть товаром.",
      counterevidence:
        "Кристоф утверждает, что снаружи «та же ложь, тот же обман»; фильм не доказывает его оценку внешнего мира. Но она напоминает о реальном возражении: за дверью Трумана ждёт неопределённость, а не обещанная безопасность.",
      confidence: "HIGH",
      support: { evidenceIds: ["truman-ev-wall", "truman-ev-dialog", "truman-ev-nocamera", "truman-ev-exit"] },
      anchors: [
        {
          id: "truman-anchor-wall",
          label: "Лодка бьёт в нарисованное небо",
          evidenceId: "truman-ev-wall",
          point: { x: 0.5, y: 0.3 },
        },
        {
          id: "truman-anchor-dialog",
          label: "«Я — создатель…» — реплика в субтитрах",
          evidenceId: "truman-ev-dialog",
          point: { x: 0.5, y: 0.45 },
        },
        {
          id: "truman-anchor-nocamera",
          label: "«У вас не было камеры в моей голове»",
          evidenceId: "truman-ev-nocamera",
          point: { x: 0.5, y: 0.6 },
        },
        {
          id: "truman-anchor-bow",
          label: "Поклон и выход в дверь",
          evidenceId: "truman-ev-exit",
          point: { x: 0.5, y: 0.8 },
        },
      ],
    },
    {
      id: "truman-mod-decision",
      kind: "decision",
      eyebrow: "09 / Решение",
      heading: "Уйти или остаться",
      spoilerLevel: "ENDING",
      prompt: "Дверь EXIT открыта. Кристоф предлагает безопасность. Что делает Труман?",
      decidingCharacters: ["truman-ch-truman"],
      options: [
        {
          id: "truman-opt-stay",
          label: "Остаться в Сихейвене",
          description: "Принять предложение «создателя»: безопасность, привычный дом, прежняя роль звезды.",
          availableAtDecisionTime: true,
          support: { evidenceIds: ["truman-ev-dialog"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-opt-leave",
          label: "Уйти в дверь",
          description: "Шагнуть в неизвестное, заплатив всем: домом, прошлым, гарантиями.",
          availableAtDecisionTime: true,
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-opt-bargain",
          label: "Поторговаться с Кристофом",
          description: "Попытаться выторговать условия: пусть Сильвия, пусть поездки — внутри эфира.",
          availableAtDecisionTime: false,
          support: { evidenceIds: ["truman-ev-reunion", "truman-ev-marlon"] },
          spoilerLevel: "ENDING",
        },
      ],
      facts: [
        {
          id: "truman-fact-wall",
          text: "Небо — краска, мир — купол: граница физически найдена и потрогана руками.",
          knowledgeState: "KNOWN_TO_CHARACTER",
          support: { evidenceIds: ["truman-ev-wall"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-fact-weather",
          text: "Кристоф управляет погодой, и шторм, посланный им, поставил жизнь Трумана под угрозу. Умысел убить по выборке не установлен.",
          knowledgeState: "KNOWN_TO_CHARACTER",
          support: { evidenceIds: ["truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-fact-sylvia",
          text: "Где-то в настоящем мире есть Сильвия: её предупреждение — один из немногих голосов правды в его жизни.",
          knowledgeState: "REVEALED_LATER",
          support: { evidenceIds: ["truman-ev-sylvia", "truman-ev-fiji"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-fact-outside",
          text: "«Там, снаружи, не больше правды, чем в моём мире» — слова самого Кристофа о внешнем мире.",
          knowledgeState: "KNOWN_TO_CHARACTER",
          support: { evidenceIds: ["truman-ev-dialog"] },
          spoilerLevel: "ENDING",
        },
      ],
      pressures: [
        {
          id: "truman-pr-threat",
          kind: "THREAT",
          summary: "Только что шторм поставил жизнь героя под угрозу: система уже показала, на что способна, удерживая его в шоу.",
          support: { evidenceIds: ["truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-pr-voice",
          kind: "EMOTIONAL",
          summary: "Слова «создателя» можно прочитать как отцовское обращение после тридцати лет наблюдения. Это интерпретация текста: звук и интонацию мы не проверяли.",
          support: { evidenceIds: ["truman-ev-dialog"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-pr-audience",
          kind: "SOCIAL",
          summary: "Миллионы зрителей смотрят прямо сейчас: любое решение будет «программой».",
          support: { evidenceIds: ["truman-ev-daycount"] },
          spoilerLevel: "NONE",
        },
        {
          id: "truman-pr-unknown",
          kind: "INFORMATIONAL",
          summary: "О внешнем мире у Трумана нет вообще никаких данных — только чужие слова.",
          support: { evidenceIds: ["truman-ev-dialog"] },
          spoilerLevel: "ENDING",
        },
      ],
      dutiesOrGoods: [
        {
          id: "truman-duty-truth",
          label: "Истина",
          summary: "Жить в правде о себе — даже дорогостоящей.",
          support: { evidenceIds: ["truman-ev-nocamera"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-duty-freedom",
          label: "Свобода",
          summary: "Перестать быть товаром: ни один контракт не покрывает человека целиком.",
          support: { evidenceIds: ["truman-ev-escape"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-duty-love",
          label: "Любовь к Сильвии",
          summary: "Чувство к Сильвии — ориентир, оставшийся от подлинного мира; его силу и взаимность по выборке не измерить.",
          support: { evidenceIds: ["truman-ev-fiji"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-duty-safety",
          label: "Безопасность и близкие",
          summary: "Дом, привычка, «семья» — благо, которое приходится взвешивать честно, а не отбрасывать с порога.",
          support: { evidenceIds: ["truman-ev-routine"] },
          spoilerLevel: "NONE",
        },
      ],
      editorialJudgment: {
        claim: "Уход Трумана морально оправдан: когда выбор стоит между правдой и комфортом, достоинство человека требует не соглашаться на ложь. Это оценка, а не утверждение, что иной выбор для героя был невозможен.",
        qualification:
          "Фильм не отменяет цену решения: снаружи Трумана не ждёт гарантированного счастья. Но достоинство не измеряется комфортом — и в этом «Шоу Трумана» солидарно с очень старой этической традицией.",
        confidence: "HIGH",
        support: { evidenceIds: ["truman-ev-nocamera", "truman-ev-exit"], counterevidenceIds: ["truman-ev-dialog"] },
        spoilerLevel: "ENDING",
      },
    },
    {
      id: "truman-mod-moral",
      kind: "moral-analysis",
      eyebrow: "10 / Моральный разбор",
      heading: "Кто и за что в ответе",
      spoilerLevel: "ENDING",
      summary:
        "Устройство шоу ставит вопрос об ответственности за использование человека без его согласия. Степень ответственности зависит от знания и участия, а не только от принадлежности к системе. Труман сам не безупречен: в кухонной сцене видны его физическое удержание Мэрил и её жест с инструментами. Несправедливость обмана не оправдывает произвольного принуждения; отдельные кадры не устанавливают намерения участников и не позволяют назвать жест Мэрил доказанной угрозой.",
      summarySupport: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-meryl-held", "truman-ev-storm", "truman-ev-born-live"] },
      events: [
        {
          id: "truman-moral-drowning",
          actorCharacterIds: ["truman-ch-christof"],
          category: "Инсценировка детской травмы",
          valence: "WRONGDOING",
          act: "Ради удержания героя на острове сценаристы убивают «отца» на глазах ребёнка, прививая ему страх воды.",
          target: "Труман (ребёнок)",
          motive: "Управляемость и рейтинг: страх — самый дешёвый забор.",
          knowledge: "Кристоф как автор идеи знал устройство шоу; записи не показывают, что он заранее просчитывал отдельный эпизод с «утонувшим» отцом и его отдалённые последствия для психики ребёнка.",
          freedom: "Полная: альтернативы существовали всегда (выпустить героя, честный формат).",
          consequence: "Тридцать лет фобии воды и отказ от переезда, который герой прямо объясняет страхом; насколько это деформировало его личность в целом, кадры не измеряют.",
          responsibility: "Весь замысел и исполнение — на создателе и корпорации.",
          severity: "SERIOUS",
          culpability: "HIGH",
          repentance: "NONE",
          narrativeStance: "CONDEMNS",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-storm",
          actorCharacterIds: ["truman-ch-christof"],
          category: "Попытка убийства в прямом эфире",
          valence: "WRONGDOING",
          act: "Кристоф вручную поднимает шторм, способный убить Трумана, и отказывается останавливать его до последнего.",
          target: "Труман",
          motive: "«Он родился в прямом эфире» — защита проекта важнее жизни звезды.",
          knowledge: "Риск гибели был очевиден всей группе.",
          freedom: "Кнопка остановки бури была у него под рукой каждую секунду.",
          consequence: "Труман чуть не гибнет; продюсеры останавливают шоу морально скомпрометированным.",
          responsibility: "Кристоф как исполнитель; корпорация и зрители — как соучастники спросом.",
          severity: "GRAVE",
          culpability: "HIGH",
          narrativeStance: "CONDEMNS",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-storm"], counterevidenceIds: ["truman-ev-sleep"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-moral-meryl",
          actorCharacterIds: ["truman-ch-meryl"],
          category: "Участие в устроенном браке",
          valence: "WRONGDOING",
          act: "Мэрил участвует в устроенном шоу в роли жены; кухонный эпизод связывает личные отношения с рекламой.",
          target: "Труман",
          motive: "Служебная роль может объяснять участие; карьерный расчёт и личные чувства по выборке не установлены.",
          knowledge: "Роль участницы шоу предполагает знание его устройства, но объём её знания в каждом эпизоде не установлен.",
          freedom: "Давление роли возможно; условия контракта и доступные альтернативы не удостоверены.",
          consequence: "Брак поставлен в условия неравного знания и систематического обмана.",
          responsibility: "Участие в обмане нравственно предосудительно. Давление роли не оправдывает ложь; степень личной вины требует подтверждения.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          repentance: "AMBIGUOUS",
          narrativeStance: "QUESTIONS",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles", "truman-ev-knife-tools"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-marlon",
          actorCharacterIds: ["truman-ch-marlon"],
          category: "Ложь дружбы",
          valence: "WRONGDOING",
          act: "Обещание не лгать появляется в субтитрах дважды. Повтор ставит вопрос о доверии, но его причина, говорящий и интонация по тексту не установлены.",
          target: "Труман",
          motive: "Возможная лояльность проекту; внутренние мотивы Марлона не установлены.",
          knowledge: "Разница в знании между участником шоу и Труманом принципиальна; мотивацию конкретной реплики ещё нужно проверить.",
          freedom: "Служебная роль может ограничивать выбор, но не делает обман правомерным; конкретные условия выбора не установлены.",
          consequence: "Обещание не лгать в контексте устроенного шоу ставит вопрос о злоупотреблении доверием.",
          responsibility: "Ответственность за участие в обмане можно обсуждать отдельно от неподтверждённых чувств и конкретной подсказки.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          narrativeStance: "QUESTIONS",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-marlon", "truman-ev-marlon-retake"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-corp",
          // The act is institutional, but a published blaming event may not be
          // anonymous: the person who signs the corporate decision is Кристоф.
          actorCharacterIds: ["truman-ch-christof"],
          category: "Человек как товар",
          valence: "WRONGDOING",
          act: "Корпорация, владеющая шоу, строит бизнес на человеке, взятом в собственность с рождения: эфир круглосуточно, около пяти тысяч камер, спонсоры в каждом кадре.",
          target: "Труман",
          motive: "Прибыль и «надежду миллионам» как рыночная ниша.",
          knowledge: "Полная, институционализированная, юридически прикрытая.",
          freedom: "Никто не мешал закрыть проект в любой из тридцати лет.",
          consequence: "Личность человека целиком экспроприирована: от страхов до свадьбы.",
          responsibility: "Институциональная: решение о системе важнее любого отдельного шторма.",
          severity: "GRAVE",
          culpability: "HIGH",
          narrativeStance: "CONDEMNS",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-interviews", "truman-ev-camera-count"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-knife",
          actorCharacterIds: ["truman-ch-truman", "truman-ch-meryl"],
          category: "Физическое удержание в конфликте",
          valence: "MIXED",
          act: "На отдельных кадрах Мэрил держит инструменты, а Труман удерживает её; просьба о помощи зафиксирована в субтитрах и выборочной сверке. Автор, адресат и намерения не установлены.",
          target: "Мэрил",
          motive: "Отчаяние — возможное прочтение поведения Трумана, не установленный мотив.",
          knowledge: "Труман подозревает обман; намерения обоих участников нельзя полностью восстановить по отдельным кадрам.",
          freedom: "Суженное тотальным обманом, но не отменённое.",
          consequence: "В кадре показано физическое удержание; полный ход конфликта и его последствия не восстановлены.",
          responsibility: "Обман не даёт Труману нравственного права на произвольное принуждение. Он отвечает за собственное действие, а Мэрил — за своё; намерение её жеста, необходимость и соразмерность удержания по выборке не установлены.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          narrativeStance: "AMBIVALENT",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call", "truman-ev-meryl-held", "truman-ev-mococoa"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-audience",
          category: "Соучастие смотрением",
          valence: "MIXED",
          act: "Миллионы людей тридцать лет потребляют жизнь человека без его согласия — и переводят канал, когда она надоедает.",
          target: "Труман",
          motive: "Развлечение и привязанность: Труман — «свой» человек в каждом доме.",
          knowledge: "Зрители знают то, чего не знает сам герой.",
          freedom: "У каждого зрителя под рукой выключатель.",
          consequence: "Спрос рождает предложение: пока смотрят, живёт и купол, и шторм.",
          responsibility: "Распределённая: без зрителей не было бы шоу.",
          narrativeStance: "QUESTIONS",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-moral-sylvia",
          actorCharacterIds: ["truman-ch-sylvia"],
          category: "Правда ценой карьеры",
          valence: "VIRTUE",
          act: "Сильвия дважды говорит правду: лично Труману в библиотеке и в прямом эфире TruTalk — называя Кристофа лжецом и манипулятором перед миллионами.",
          target: "Труман",
          motive: "Совесть и любовь к человеку, которого почти не знала.",
          knowledge: "Знала точно — она видела купол изнутри.",
          freedom: "Полная: каждый раз её немедленно удаляли и запрещали — и она возвращалась к этому снова.",
          consequence: "Правда не освободила Трумана в тот же день, но пережила все блокады: Фиджи, вырезки из журналов, вопрос, который она задала ему в библиотеке, — её работа.",
          responsibility: "Полная — и полностью похвальная.",
          narrativeStance: "CELEBRATES",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-sylvia", "truman-ev-trutalk"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-mother",
          actorCharacterIds: ["truman-ch-mother"],
          category: "Ностальгия как манипуляция",
          valence: "WRONGDOING",
          act: "По команде продюсера использовать тёплые семейные воспоминания (альбом, «мой маленький клоун») для размытия подозрений сына.",
          target: "Труман",
          motive: "Лояльность контракту и покой роли.",
          knowledge: "Понимала, что делает — и зачем.",
          freedom: "Ограниченная контрактом, но выход существовал (Сильвия доказала).",
          consequence: "Труман на время отступает от правды: драгоценные дни клетки куплены дешёвым средством.",
          responsibility: "Частичная: она винтик, но винтик с лицом матери.",
          severity: "MODERATE",
          culpability: "PARTIAL",
          repentance: "AMBIGUOUS",
          narrativeStance: "QUESTIONS",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-album"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-moral-exit",
          actorCharacterIds: ["truman-ch-truman"],
          category: "Отказ быть товаром",
          valence: "VIRTUE",
          act: "Перед лицом «создателя» и миллионов зрителей Труман кланяется и уходит в дверь.",
          motive: "Истина и достоинство выше безопасности.",
          knowledge: "Знал, что теряет всё и не знает, что найдёт.",
          freedom: "Максимальная свобода выбора за весь фильм — и он ею воспользовался.",
          consequence: "Шоу закрыто, человек освобождён, зрители на секунду остались наедине с собой.",
          responsibility: "Полная — и полностью похвальная.",
          narrativeStance: "CELEBRATES",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-nocamera", "truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-permission",
      kind: "permission",
      eyebrow: "11 / Что разрешает фильм",
      heading: "Разрешения и запреты кадра",
      spoilerLevel: "NONE",
      assessments: [
        {
          id: "truman-perm-surveillance",
          subject: "Тотальная слежка ради развлечения",
          state: "CONDEMNED",
          rationale: "Фильм последовательно показывает слежку как насилие: «безобидное» подглядывание вырастает в шторм против человека. Развлечение не оправдывает инструментализации.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-paternalism",
          subject: "Патернализм «во благо»",
          state: "CONDEMNED",
          rationale: "Логика Кристофа («в моём мире тебе нечего бояться») разобрана как манипуляция: тот, кто решает за другого, что есть благо, уже отнял у него главную вещь — самого себя.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-dialog", "truman-ev-cuesun"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-lies",
          subject: "Ложь как забота",
          state: "CONDEMNED",
          rationale: "«Амнезия» отца, обещания Марлона в управляемом разговоре, реклама жены — все виды лжи «ради его же спокойствия» показаны как звенья одной машины; фильм не оставляет лжи «во спасение» никакой легитимности.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-reunion", "truman-ev-marlon"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-perm-voyeur",
          subject: "Зрительское подглядывание как норма",
          state: "QUESTIONED",
          rationale: "Фильм делает подглядывание уютным: мы привыкли к Труману раньше, чем успели спросить себя, на каком основании мы смотрим. Последние кадры отвечают вопросом на вопрос — способность переключить канал не снимает соучастия.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-routine", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-perm-truth",
          subject: "Отказ жить в обмане",
          state: "CELEBRATED",
          rationale: "Поклон у двери завершает путь героя к решению уйти. Фильм придаёт этому выбору особую нравственную силу.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-nocamera", "truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-comfort",
          subject: "Комфорт в обмен на свободу",
          state: "QUESTIONED",
          rationale: "За Труманом оставлено право испугаться: предложение Кристофа «там не больше правды» подано не как абсурд, а как реальное искушение, и выбор от этого весомее. Это эффект сцены, а не заявление авторов о собственной добросовестности.",
          confidence: "HIGH",
          support: { evidenceIds: ["truman-ev-dialog"], counterevidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-biblical",
      kind: "biblical-synthesis",
      eyebrow: "12 / Библейская оптика",
      heading: "Клетка, где всё безопасно и ничего не свято",
      spoilerLevel: "ENDING",
      observation:
        "Фильм пользуется религиозным словарём — и мы не имеем права ни пропустить эту игру, ни выдать её за проповедь. Команда «включите солнце» и образ искусственного неба допускают сопоставление с Бытие 1:3 — это редакционное чтение, а не установленный авторский замысел; его командный центр спрятан в «луне»; Сихейвен выстроен как псевдо-Эдем, сад, насаждённый для одного человека; в финале он идёт вдоль стены, у которой стоит лестница, — то есть у «неба» есть рабочий вход. Но «Шоу Трумана» — светская сатира о медиа: символика здесь приём, а не исповедание. Наша задача обратна аллегории: не искать в Трумане Христа (его там нет — там обычный человек), а оценить мир фильма библейской меркой. И вот что видно. Всевидение Кристофа — вывернутый Псалом 138: «Куда пойду от Духа Твоего?» — но Божие знание сопровождается любовью, которая не продаёт нас рекламодателям и не поднимает шторм. Границы — вывернутая проповедь в афинском Ареопаге: Бог «назначил… пределы жительства, дабы искали Бога» (Деян 17:26–27) — Кристоф строит границы, чтобы Труман не искал. Одно и то же слово «пределы» — противоположные цели: у Бога границы даны для поиска, у Кристофа — от поиска. Ложь «во спасение» — «амнезия» отца, обещания Марлона в управляемом разговоре, альбом матери — прямое нарушение «не произноси ложного свидетельства» (Исх 20:16): Писание не знает милосердной лжи как метода попечения. Сопоставление зрительской толпы с евангельскими сценами приветствия Христа (Матфея 21:9) и требования распятия (Луки 23:21) не означает, что это были одни и те же люди или что судьба героя равнозначна страданиям Христа: потреблять человека, не вникая в него, — древнейший из грехов.",
      principle:
        "Человек — образ Божий, а не контент (Быт 1:26–27): его нельзя сделать средством чужого замысла, даже «благого». Истина — условие свободы (Ин 8:31–32), а комфорт, купленный ложью, Писание называет сообразностью «веку сему» (Рим 12:2). Забота, отнимающая свободу, — не любовь, а идол контроля; свобода же дана «не для угождения плоти» (Гал 5:13) — выход Трумана не бунт ради бунта, а возвращение себе собственного имени; при этом его поступок можно нравственно оценить, не называя его искуплением.",
      scriptureRefs: [
        "Бытие 1:3",
        "Бытие 1:26–27",
        "Бытие 3:1–5",
        "Исход 20:3–4",
        "Исход 20:16",
        "Псалом 113:12–16",
        "Псалом 138:1–12",
        "Матфея 7:1–5",
        "Матфея 21:9",
        "Луки 23:21",
        "Деяния 17:26–27",
        "Иоанна 8:31–32",
        "Римлянам 2:1–4",
        "Римлянам 3:23–26",
        "Римлянам 12:2",
        "2 Коринфянам 6:17",
        "Галатам 5:13",
        "Галатам 6:1–2",
      ],
      application:
        "Каталог грехов мира картины: человек как собственность — кража целой жизни; ложь как метод — от «амнезии» до обещания в управляемом разговоре; гордыня «создателя» — власть, называющая себя любовью; соучастие зрителей — трусость смотреть и не вмешаться; идол покоя — безопасность ценой личности. Каталог доброго: правдивость Сильвии — правда, за которую платят; упорство Трумана в проверке мира — разум как долг; его финальное самообладание — достоинство без мести; даже тоска Кристофа у монитора — остаток настоящего чувства в фальшивой системе. Вопрос картины каждому: какой купол мы согласились населять — комфорт, рейтинг, чужие ожидания? Голос Кристофа внутри нас говорит: «Оставайся, тебе здесь безопасно». Писание отвечает иначе: «Выйди… и не прикасайся» — дверь открывается не для бунта, а для истины.",
      qualification:
        "Осторожность, которой мы обязаны и фильму, и читателю: «Шоу Трумана» — не христианская притча. Его читают по-разному: одни как «бегство от религии» (Кристоф — карикатура на Бога), другие — как историю искупления (Сильвия — заступница). Это расхождение в прочтениях, а не заявленное намерение авторов: прямого авторского комментария о двусмысленности мы не приводим. Питер Чаттауэй разбирает это различие точнее: устройство сюжета напоминает скорее гностическое богословие — демиург запер дух в материальном мире, и Кристоф ближе к ревнивому божеству гностиков, чем к христианскому творцу; возвращение «отца» даёт лишь слабый намёк на спасение изнутри мира. Выбирая одну линию, мы лжём о фильме. Библейская линза здесь — оценка поступков и мира, а не розыск тайного замысла авторов. И последнее: «синдром Трумана» — реальный психиатрический феномен, тема слежки и подлинности болезненна для живых людей — разбор не должен превращать её в проповедь.",
      support: { evidenceIds: ["truman-ev-cuesun", "truman-ev-dialog", "truman-ev-nocamera", "truman-ev-born-live", "truman-ev-album", "truman-ev-manufactured-limits"] },
    },
    {
      id: "truman-mod-final",
      kind: "final-synthesis",
      eyebrow: "13 / Итог",
      heading: "Вердикт",
      spoilerLevel: "FULL",
      thesis:
        "«Шоу Трумана» — притча о человеке, отказавшемся быть товаром: кино, которое само работает как идеальная машина развлечения, показывает цену такой машины на самом зрителе. Фильм ставит зрителя на место скрытой камеры — и в финале не выпускает оттуда без вопроса «что ещё идёте смотреть?».",
      facets: [
        { key: "CRAFT", label: "Ремесло", value: "Высокое: операторская концепция скрытых камер, дизайн-утопия Сисайда, двойная драматургия «шоу внутри кино» — форма неотделима от смысла." },
        { key: "MORAL_CLARITY", label: "Моральная ясность", value: "Редкая для Голливуда: устройство шоу — слежка, ложь и присвоенное право решать за другого — оценено как зло, и насилие героя не ретушировано. Но не всякое участие получает ту же оценку: у кухонной сцены обе стороны показаны смешанно, а вина Мэрил и матери оставлена под вопросом, потому что доступного материала не хватает. Это не релятивизм, а различение по знанию и участию." },
        { key: "DEPICTED_EVIL", label: "Изображённое зло", value: "Показано как система с человеческим лицом: без монстров — только «профессионалы» и довольные зрители; шторм против одного человека — кульминация этой логики." },
        { key: "ROMANTICIZATION", label: "Романтизация", value: "Умеренная: побег подан как триумф, а финальный жест зрителя оставлен без ответа. Здесь фильм вплотную подходит к тому зрелищу, которое критикует; удерживает ли его от этого последняя сцена — вопрос к читателю, а не свойство, установленное авторами." },
        { key: "DECISION_COMPLEXITY", label: "Сложность решений", value: "Высокая: у двери Трумана нет лёгкого варианта, и аргумент Кристофа о «лжи снаружи» не опровергнут в кадре — он остаётся в силе как возражение, которое читателю приходится держать в уме." },
        { key: "REDEMPTIVE_DIRECTION", label: "Искупительная линия", value: "Есть мотив освобождения от обмана и контроля; это нравственно значимый выбор, но не искупление греха в евангельском смысле." },
      ],
      verdict:
        "Обязательный просмотр для взрослого зрителя: редкий случай, когда мейнстрим поднимает вопрос о природе реальности и цене личности и не сбрасывает его в финале. Для размышляющего христианина — почти учебная притча о различении голосов: который зовёт к жизни и который — к рейтингу.",
      qualifications: [
        "Фильм насыщен сценами страха и психологического давления — чувствительному зрителю финальный акт может даться тяжело.",
        "Античность, гностицизм и платоновская пещера — наше сопоставление с фильмом; выборочные материалы и субтитры не заменяют проверку всей картины со звуком.",
        "Тайминги привязаны к указанному в манифесте изданию (SHA-256 E8543F61…B3B575). Исходный файл в этой проверке недоступен, а выборочные кадры и субтитры не заменяют просмотр со звуком.",
      ],
      confidence: "HIGH",
      support: { evidenceIds: ["truman-ev-routine", "truman-ev-knife", "truman-ev-knife-tools", "truman-ev-storm", "truman-ev-dialog", "truman-ev-exit"] },
    },
    {
      id: "truman-mod-sources",
      kind: "sources-method",
      eyebrow: "14 / Метод и источники",
      heading: "Источники и издание — Шоу Трумана",
      spoilerLevel: "NONE",
      methodologyVersion: "editorial-method-v1",
      editorialRevision: "article-v2",
      // Delegated editorial signature (docs/53 §1): the date records an act the
      // editor authorised, so it must never be mistaken for a personal re-read.
      lastReviewedAt: "2026-10-28",
      analyzedEdition:
        "По предоставленной записи об издании: The Truman Show (1998) BDRip.mkv; Matroska; 13,099,008,485 bytes; SHA-256 E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575; 1920×1080 H.264; 24000/1001 fps; 6177.792 s. Издание LOCKED, фильм опубликован; индексация зависит от окружения. Основа отдельных записей — выбранные кадры и субтитры. При последующей независимой проверке 2026-11-04 исходный файл стал доступен: SHA-256 всего MKV и размер повторно измерены и совпали с реестром. Выборочные участки оригинальной DTS-дорожки декодированы и проверены офлайн-распознаванием речи с сопоставлением английских субтитров; это не непрерывное прослушивание фильма и не удостоверение голоса каждого говорящего.",
      sources: [
        {
          id: "truman-src-master-bdrip",
          spoilerLevel: "NONE",
          label: "Viewing master: The Truman Show (1998) BDRip MKV",
          kind: "film-edition",
          locator: "По предоставленным метаданным: Matroska; 13,099,008,485 bytes; 1920×1080 H.264; 24000/1001 fps; 6177.792 s; English Original DTS 5.1 и английские субтитры; SHA-256 E8543F612DA5063D94A11DBC5D434489B8C24718932A30FDD21E78B124B3B575. В последующей проверке 2026-11-04 английская дорожка выборочно декодирована для офлайн-ASR, но полного непрерывного прослушивания со звуком не было; происхождение от конкретного диска или региона независимо не установлено.",
        },
        {
          id: "truman-src-target",
          spoilerLevel: "NONE",
          label: "Ранее выбранный target: The Truman Show 4K UHD (Paramount, 2023)",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Blu-ray.com, издание 337202: ранее выбранная 2160p Dolby Vision цель; не является текущим viewing master.",
          href: "https://www.blu-ray.com/movies/The-Truman-Show-4K-Blu-ray/337202/",
        },
        {
          id: "truman-src-blu-ray",
          spoilerLevel: "NONE",
          label: "Blu-ray.com — карточка издания The Truman Show 4K UHD",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Технические данные целевого издания, 103 мин",
          href: "https://www.blu-ray.com/movies/The-Truman-Show-4K-Blu-ray/337202/",
        },
        {
          id: "truman-src-paramount",
          spoilerLevel: "NONE",
          label: "Paramount Pictures — официальная страница фильма",
          kind: "reference",
          researchRole: "primary-material",
          locator: "Официальная карточка студии: 1998, 104 мин; округлённая длительность карточки не является точным хронометражем мастер-издания.",
          href: "https://www.paramount.com/movies/the-truman-show",
        },
        {
          id: "truman-src-bfi",
          spoilerLevel: "NONE",
          label: "BFI — каталожная карточка The Truman Show",
          kind: "reference",
          researchRole: "institutional-academic",
          locator: "Британский институт кино, 102 мин (вариант хронометража)",
          href: "https://www.bfi.org.uk/film/7678fd69-38bd-5728-b5f7-01ad5f6d8849/the-truman-show",
        },
        {
          id: "truman-src-bfi-interview",
          spoilerLevel: "NONE",
          label: "BFI — «How we made The Truman Show» (интервью к 20-летию)",
          kind: "reference",
          researchRole: "primary-material",
          locator: "Интервью создателей об истории производства",
          href: "https://www.bfi.org.uk/interviews/how-we-made-truman-show-20th-anniversary",
        },
        {
          id: "truman-src-asc",
          spoilerLevel: "NONE",
          label: "American Cinematographer — Eric Rudolph, интервью Питера Уира и Питера Бизу",
          kind: "reference",
          researchRole: "primary-material",
          locator: "This is Your Life: The Truman Show, первоначально июнь 1998: Сисайд, оптика, маска и цифровые индикаторы радио",
          href: "https://theasc.com/article/the-truman-show-cinematography/",
        },
        {
          id: "truman-src-glass-weir",
          spoilerLevel: "NONE",
          label: "The Truman Show soundtrack — авторские заметки Питера Уира к изданию 1998 года",
          kind: "reference",
          researchRole: "primary-material",
          locator: "Заметки Уира к альбому: выбор музыки и от собственного лица, и от лица Кристофа; записи внутри шоу и посменные исполнители",
          href: "https://philipglass.com/recordings/truman_show/",
        },
        {
          id: "truman-src-script",
          label: "Сценарий Эндрю Никкола (ScriptSlug, PDF)",
          kind: "reference",
          researchRole: "primary-material",
          locator: "Опубликованный сценарий: реплики, сцены, тайминг структуры",
          href: "https://assets.scriptslug.com/live/pdf/scripts/the-truman-show-1998.pdf",
        },
        {
          id: "truman-src-imdb",
          spoilerLevel: "NONE",
          label: "The Truman Show — IMDb",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Даты релиза, бюджет $60 млн, сборы $264,1 млн, тривия (День 10 909, 5000 камер)",
          href: "https://www.imdb.com/title/tt0120382/",
        },
        {
          id: "truman-src-imdb-quotes",
          label: "The Truman Show — IMDb, цитаты персонажей",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Дословные реплики: фраза-подпись, «Cue the sun», диалог у двери, «Мококея», «Вот это… пиво»",
          href: "https://www.imdb.com/title/tt0120382/quotes/",
        },
        {
          id: "truman-src-wiki-en",
          label: "The Truman Show — Википедия (EN)",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Прокат, приём, премьеры, синопсис сцен",
          href: "https://en.wikipedia.org/wiki/The_Truman_Show",
        },
        {
          id: "truman-src-wiki-ru",
          label: "Шоу Трумана — Википедия (RU)",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Российская премьера: 5 ноября 1998 года, награды",
          href: "https://ru.wikipedia.org/wiki/%D0%A8%D0%BE%D1%83_%D0%A2%D1%80%D1%83%D0%BC%D0%B0%D0%BD%D0%B0",
        },
        {
          id: "truman-src-wikiquote",
          label: "The Truman Show — Wikiquote",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Реплики Кристофа, Марлона и Трумана в канонической формулировке",
          href: "https://en.wikiquote.org/wiki/The_Truman_Show",
        },
        {
          id: "truman-src-kinomania",
          spoilerLevel: "NONE",
          label: "КиноМания — Шоу Трумана (рус.)",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "Русская прокатная карточка: дата, жанры, сборы",
          href: "https://www.kinomania.ru/movies/shou-trumana",
        },
        {
          id: "truman-src-goldenglobes",
          spoilerLevel: "NONE",
          label: "Golden Globes — The Truman Show",
          kind: "reference",
          researchRole: "primary-material",
          locator: "56-я церемония: победы Керри (драма, актёр), Харриса (второй план), Делвица/Гласса (музыка)",
          href: "https://goldenglobes.com/film/the-truman-show/",
        },
        {
          id: "truman-src-oscars",
          spoilerLevel: "NONE",
          label: "71-я премия «Оскар» — номинации фильма",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Три номинации: режиссура (Уир), сценарий (Никкол), мужская роль второго плана (Харрис)",
          href: "https://oscars.fandom.com/wiki/The_Truman_Show",
        },
        {
          id: "truman-src-ebert",
          spoilerLevel: "NONE",
          label: "Роджер Эберт — рецензия (4/4)",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "«Телевидение превратило знаменитостей в контент» — рецензия 1998 года",
          href: "https://www.rogerebert.com/reviews/the-truman-show-1998",
        },
        {
          id: "truman-src-rt",
          spoilerLevel: "NONE",
          label: "Rotten Tomatoes — The Truman Show",
          kind: "reference",
          researchRole: "database-transcript",
          locator: "94% критиков (консенсус: пророческий взгляд на культуру знаменитостей), Metacritic 90/100",
          href: "https://www.rottentomatoes.com/m/the_truman_show",
        },
        {
          id: "truman-src-atlantic",
          label: "The Atlantic — «The Real Lesson of The Truman Show»",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "Разбор: «он родился в прямом эфире», зрители как соучастники; в источнике также утверждаются подсказки Марлону через наушник — в доступных выборочных материалах это не подтверждено.",
          href: "https://www.theatlantic.com/culture/archive/2023/06/the-truman-show-25-years-later/674456/",
        },
        {
          id: "truman-src-bbc",
          label: "BBC Culture — «Has a film ever predicted the future so accurately?»",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "К 25-летию: 5000 камер, платоновская пещера, предсказание реалити-ТВ и слежки",
          href: "https://www.bbc.com/culture/article/20230531-the-truman-show-has-a-film-ever-predicted-the-future-so-accurately",
        },
        {
          id: "truman-src-acmi",
          label: "ACMI — «How The Truman Show predicted our digital reality»",
          kind: "reference",
          researchRole: "institutional-academic",
          locator: "Виньетирование, «камеры безопасности», 5000 камер, TruTalk",
          href: "https://www.acmi.net.au/stories-and-ideas/truman-show-25-pt-1-prescient-cautionary-film/",
        },
        {
          id: "truman-src-delusion",
          spoilerLevel: "NONE",
          label: "Kirk Tjalas, F.N.P. / Priority Medical Group — обзор «Truman Show Delusion»",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "Вторичный обзор клиники; он ссылается на исследование братьев Gold, но сам не является статьёй Gold & Gold. Описание явления не представляет собой диагноз.",
          href: "https://pmgcare.com/understanding-truman-show-delusion/",
        },
        {
          id: "truman-src-churchsp",
          label: "Church of St. Paul — «Walking on Water in our Time»",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Христианский разбор: страх как инструмент, крест из канатов в шторме, тема воды",
          href: "https://www.churchsp.org/trumanshow/",
        },
        {
          id: "truman-src-filmplothub",
          label: "FilmPlotHub — разбор сюжета и финала",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Пересказ утверждает, что Труман выбрался через подкоп под подвалом. Доступные выборочные наблюдения этого способа не подтверждают, но и не доказывают отсутствия подкопа во всём фильме.",
          href: "https://www.filmplothub.com/movies/the-truman-show-1998/",
        },
        {
          id: "truman-src-screenrant",
          label: "ScreenRant — «The Truman Show Ending, Explained»",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Финал: поклон, дверь, зрители «что ещё идёт?»",
          href: "https://screenrant.com/the-truman-show-ending-explained/",
        },
        {
          id: "truman-src-englishlit",
          label: "Running Sheet по фильму (Adrian D'Ambra)",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Конспект перечисляет заголовки «Who Needs Europe?» и «Crackdown on Homeless». На доступном выборочном кадре читается второй; этот кадр не исключает другого заголовка в фильме.",
          href: "https://englishliteratureteacher.wordpress.com/2015/12/31/the-truman-show-directed-by-peter-weir-1998-running-sheet-by-adrian-dambra-2/",
        },
        {
          id: "truman-src-gradesaver",
          label: "GradeSaver — конспект глав 19–24 (море и финал)",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Шторм, «тебе придётся меня убить», канаты, удар о стену, слёзы",
          href: "https://www.gradesaver.com/the-truman-show/study-guide/summary-chapter-19-setting-sail-chapter-24-credits",
        },
        {
          id: "truman-src-newphilosopher",
          label: "New Philosopher — текст финального диалога",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "«Настоящим был ты» — полная стенограмма разговора у двери",
          href: "https://www.newphilosopher.com/videos/the-truman-show-ending-scene/",
        },
        {
          id: "truman-src-tvtropes",
          label: "TV Tropes — разбор комических сцен",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Плакат с молнией «Это может случиться с вами»; описание дождя в источнике сопоставляется с отдельным кадром узкой струи, но последовательность погоды по нему не установлена",
          href: "https://tvtropes.org/pmwiki/pmwiki.php/Funny/TheTrumanShow",
        },
        {
          id: "truman-src-whatculture",
          label: "WhatCulture — «20 фактов о фильме»",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Деталь: скрытая камера на стойке турагентства, атмосфера агентства",
          href: "https://whatculture.com/film/20-things-you-didnt-know-about-the-truman-show?page=16",
        },
        {
          id: "truman-src-farout",
          label: "Far Out Magazine — Лунная комната и 221-й этаж",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "«Cue the sun», командный центр шоу над куполом",
          href: "https://faroutmagazine.co.uk/rediscovering-the-truman-show-in-the-age-of-main-character-syndrome/",
        },
        {
          id: "truman-src-eslnotes",
          label: "ESL Notes — аннотированный конспект фильма",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Профессия Трумана (страховой агент), возраст 29 лет, мотив Сильвии",
          href: "https://www.eslnotes.com/original/movies/html/the-truman-show.html",
        },
        {
          id: "truman-src-primetimer",
          label: "PrimeTimer — «How does Truman realize the fake world?»",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "Цепочка трещин: служебная частота, лифт с бутафорией, хореография улиц",
          href: "https://www.primetimer.com/features/the-truman-show-ending-explained-how-does-truman-realize-the-fake-world",
        },
        {
          id: "truman-src-ecfr",
          label: "ECFR — «Who Needs Europe!» в «Шоу Трумана»",
          kind: "reference",
          researchRole: "professional-reference",
          locator: "Разбор заголовка как инструмента изоляции: Сихейвен против «внешнего мира»",
          href: "https://ecfr.eu/publication/reality-show-why-europe-must-not-cave-in-trumps-culture-war/",
        },
        {
          id: "truman-src-gradesaver-tt",
          label: "GradeSaver — конспект глав 16–19 (TruTalk и командный центр)",
          kind: "reference",
          researchRole: "tertiary-community",
          locator: "Интервью Кристофа; центр управления спрятан в «луне» над островом",
          href: "https://www.gradesaver.com/the-truman-show/study-guide/summary-chapter-16-trutalk-chapter-19-setting-sail",
        },
        {
          id: "truman-src-note-research",
          spoilerLevel: "NONE",
          label: "Редакционная записка о статусе разбора",
          kind: "editorial-note",
          locator:
            "Манифест называет издание LOCKED: 6177,792 с, SHA-256 E8543F61…B3B575. Исходный файл здесь повторно не проверялся. Статус каждого наблюдения и его материал указаны в реестре; отдельные кадры и субтитры не подтверждают непрерывный просмотр со звуком. Карточка опубликована, а редакционные ограничения остаются видимыми.",
        },
      ],
    },
  ],
};
