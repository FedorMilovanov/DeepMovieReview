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
    text: "Даже в полностью просматриваемом мире Труман сохраняет внутреннюю непрозрачность («У вас никогда не было камеры в моей голове») и уходит без крика — прощальной формулой и поклоном.",
  },
  {
    lens: "relationships", spoilerLevel: "ENDING", support: { evidenceIds: ["truman-ev-dialog", "truman-ev-nocamera"] },
    text: "Создатель и подопечный впервые говорят напрямую: один предлагает защищённость внутри павильона, другой отказывается оставаться объектом заботы без согласия. Голоса и интонации диалога по тексту субтитров не сверялись.",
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
          wants: "Продлевать «идеальный мир» — свой шедевр — любой ценой",
          fears: "Потерять контроль: тогда весь проект окажется ошибкой, а жизнь — потраченной",
          loyalties: "Верен своему замыслу — «миру, каким он должен быть», — а не человеку, который в этом мире живёт.",
          contradiction: "Называет Трумана «звездой» и почти сыном — и подвергает его жизнь опасности, чтобы удержать в шоу",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "ENDING",
          believes: "Говорит, что люди принимают предложенную им реальность; этой мыслью он объясняет устройство шоу",
          selfDeception: "Считает себя благодетелем: «Сихейвен — то, каким мир должен быть»; не замечает границы между заботой и собственничеством",
          arcSummary: "От всесильного кукловода — до голоса с неба, проигрывающего спор одному человеку у двери",
          unchanged: "Убеждённость в собственной правоте. К финалу он не меняется: он лишь теряет канал влияния и продолжает говорить в пустоту.",
          arcCredibility: { level: "HIGH", note: "Его падение подготовлено тем же, чем он управлял: шоу держалось на любопытстве Трумана — и проиграло тому же любопытству." },
          roleInArgument: "Карикатура на Творца: власть без любви к свободе другого; его крах — смысловой центр фильма",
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
          wants: "Играть «идеальную жену» и держать контракт: дом, зарплата, роль в шоу, которое смотрит весь мир",
          fears: "Выпасть из роли — потерять всё, чем платит шоу",
          loyalties: "Держится за контракт и роль, даже когда брак превращается в сцену; фильм не раскрывает полностью её чувства за пределами эфира.",
          contradiction: "Каждое «люблю» Труману — реплика по сценарию; но актёрское истощение в ней настоящее",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "«Профессионализм» заменил ей совесть: работа есть работа",
          selfDeception: "Убеждает себя, что фиктивный брак — «всего лишь работа», пока кухонные инструменты в руках не выдают панику",
          arcSummary: "От рекламного образа к конфликту на кухне; говорящий в просьбе «Сделай же что-нибудь!» по одним субтитрам не установлен.",
          unchanged: "Способность играть — и неспособность выйти из роли иначе, чем через срыв.",
          arcCredibility: { level: "HIGH", note: "Перелом укладывается в несколько реплик: рекламная улыбка, раздражение, паника — роль рассыпается ровно там, где от неё требуют настоящего чувства." },
          roleInArgument: "Показывает цену системы для «профессионалов»: ложь деформирует и лгущего",
          counterpoint: "Её страх в конфликте нельзя свести к расчёту или отсутствию чувств: фильм не даёт прямого доступа к её внутренней жизни.",
          visual: { assetId: "illu-truman-caric-grater", spoilerLevel: "MAJOR", caption: "Роль и реклама — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-mococoa", "truman-ev-fingers"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call"] },
        },
        {
          id: "truman-ch-marlon",
          name: "Марлон",
          presentation: "MIXED",
          identification: "PARTIAL",
          wants: "Возможно, ему важно остаться тем, кому Труман доверится в трудную минуту.",
          fears: "Что станет с их дружбой, если Труман поймёт, что у их разговоров есть зрители? Мы можем поставить этот вопрос за Марлона.",
          loyalties: "Поворачивая банку этикеткой к камере, Марлон на мгновение обращается ещё и к зрителю. В разговоре двоих появляется третий.",
          contradiction: "У Трумана есть все основания искать совета у старого друга. А к кому ему идти с сомнениями в самом Марлоне?",
          profileSpoilerLevel: "MAJOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "В разговоре с Марлоном обещание не лгать особенно важно для Трумана. Вопрос в том, может ли друг сдержать такое обещание, участвуя в шоу.",
          selfDeception: "Можно ли сказать себе, что ты сберёг дружбу, если друг по-прежнему ничего не заподозрил? Это возможное оправдание, которого сам Марлон здесь не высказывает.",
          arcSummary: "Чем убедительнее выглядит поддержка Марлона, тем труднее понять, где кончается дружеский разговор и начинается работа на шоу.",
          unchanged: "Продолжает занимать место близкого друга, хотя доверие между ними обслуживает чужой замысел.",
          arcCredibility: { level: "HIGH", note: "Оптика зрителя меняется: сцену дружеской поддержки можно читать и как часть эфира. Повтор в субтитрах сам по себе не доказывает пересъёмку." },
          roleInArgument: "Когда обманывает близкий, человек может потерять и доверие к собственным суждениям.",
          counterpoint: "Участие во лжи не доказывает, что все чувства Марлона поддельны. Из субтитров также нельзя вывести, кто и зачем повторяет обещание.",
          visual: { assetId: "illu-truman-caric-friend", spoilerLevel: "MAJOR", caption: "Дружба как роль — редакционная ИИ-иллюстрация, не кадр." },
          profileSupport: { evidenceIds: ["truman-ev-beer", "truman-ev-marlon"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-marlon-retake", "truman-ev-reunion"] },
        },
        {
          id: "truman-ch-sylvia",
          name: "Сильвия / «Лорен»",
          presentation: "ASPIRATIONAL",
          identification: "PARTIAL",
          wants: "Вырвать Трумана из эфира: сказать правду и добиться закрытия шоу",
          fears: "Что её голос утонет в машине развлечений и Труман останется «звездой» навсегда",
          loyalties: "Верна правде о Трумане и своей любви к нему — и не соглашается обменять ни то, ни другое на эфир.",
          contradiction: "Единственный человек, говорящий Труману правду, — и единственный, кого шоу мгновенно удаляет из его жизни",
          profileSpoilerLevel: "MINOR",
          interpretiveSpoilerLevel: "MINOR",
          believes: "Человек не может быть контентом: правда, сказанная один раз, стоит больше тридцати лет эфира",
          selfDeception: "Недооценивает силу удобной лжи: правда, сказанная один раз, была нейтрализована за минуты",
          arcSummary: "От эпизодической статистки — к совести фильма и лидеру протеста против Кристофа",
          unchanged: "Готовность спорить с создателем публично: её протест не слабеет с годами.",
          arcCredibility: { level: "MEDIUM", note: "Выборочные материалы не дают полной картины её жизни между знакомством с Труманом и публичным протестом." },
          roleInArgument: "Голос настоящей любви: она любит Трумана не как зритель (образ), а как человек (личность)",
          counterpoint: "Её позиция показана фрагментарно: решимость сказать правду не раскрывает всех мотивов и не делает её всесильной.",
          profileSupport: { evidenceIds: ["truman-ev-sylvia"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-fiji"] },
        },
        {
          id: "truman-ch-mother",
          name: "Мать Трумана",
          presentation: "MIXED",
          identification: "LOW",
          wants: "Играть идеальную мать и удерживать «нормальность» любой ценой",
          fears: "Что сын начнёт задавать вопросы, на которые у неё нет сценарного ответа",
          loyalties: "Верна роли матери и указаниям продюсера — причём не различает их.",
          contradiction: "Демонстрирует безусловную материнскую нежность — и по команде продюсера пускает в ход семейный альбом, чтобы размыть подозрения",
          profileSpoilerLevel: "MINOR",
          interpretiveSpoilerLevel: "MAJOR",
          believes: "Прошлое следует хранить в альбоме, а не в сердце: «всё к лучшему»",
          selfDeception: "Убеждена, что участвует в чём-то вроде материнства, — не замечая, что нежность расписана указаниями Кристофа",
          arcSummary: "От эфирной матери к человеку, который пытается успокоить сына, когда тот задаёт неудобные вопросы",
          unchanged: "Способность закрывать вопрос лаской: и в начале, и в конце она гасит тревогу сына прикосновением и семейным альбомом.",
          arcCredibility: { level: "MEDIUM", note: "По доступным выборочным материалам нельзя уверенно судить, кто она за пределами роли матери." },
          roleInArgument: "Предельный случай системы: даже материнская любовь — расходный материал удержания",
          counterpoint: "Она участвует в обмане, но немногие сцены не позволяют уверенно судить, что она чувствует вне своей роли.",
          profileSupport: { evidenceIds: ["truman-ev-album"] },
          interpretiveSupport: { evidenceIds: ["truman-ev-album", "truman-ev-conception"] },
        },
      ],
    },
    {
      id: "truman-mod-relationship",
      kind: "relationship",
      eyebrow: "03 / Отношения",
      heading: "Труман и Мэрил: брак как контракт",
      spoilerLevel: "MAJOR",
      label: "Брак по сценарию",
      summary:
        "Брак Трумана и Мэрил — центральная ложь фильма: интимность, поставленная на поток рекламодателей. Фильм показывает, что делает ложь с обеими сторонами: тот, кого обманывают, теряет реальность; та, что обманывает, — себя.",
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
            { dimension: "TRUTHFULNESS", before: "Доверие к слову друга", after: "Повтор виден в субтитрах; тон и происхождение повтора требуют проверки звука" },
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
        "Главная связь фильма — односторонняя и тридцатилетняя: Кристоф знает о Трумане всё, Труман о Кристофе — ничего. Отцовство и кукловодство в одном лице: забота без встречи, любовь без разрешения быть собой.",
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
          change: "Спор отцовства доходит до шторма: создатель поднимает волны на собственного «сына» — и впервые теряет контроль над ним и над собой",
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
          change: "Труман не проклинает создателя — он прощается с ним, как с декорацией: поклон, фраза-подпись, дверь. Кристоф остаётся у погасшего монитора",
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
        "Сначала мальчик видит, как отца уносит за борт. Годы спустя взрослому Труману дают поручение на другом берегу. Что для его коллеги обычная поездка, для него может оказаться возвращением к тому дню. Кто из близких поможет ему сделать первый шаг?",
      summarySupport: { evidenceIds: ["truman-ev-drowning", "truman-ev-quota"] },
      observations: [
        {
          id: "truman-fam-father",
          domain: "PARENTAL_PRESENCE",
          subject: "Что сын потерял в тот день?",
          claim: "После сцены в лодке мы видим, как на улице от Трумана уводят пожилого человека. Позднее у моста он обнимает отца. В уличной сцене Труману мешают подойти к человеку, который мог бы ответить на его вопросы.",
          counterevidence: "Можно ли по объятию судить, отчего Кирк вернулся? Сыну достаточно узнать отца. Зрителю этого мало, чтобы объяснить поступок Кирка.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-ghost", "truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-example",
          domain: "PARENTAL_EXAMPLE",
          subject: "Как дома отвечают на тревогу",
          claim: "Мать открывает семейный альбом. В другой сцене Мэрил показывает какао. За этими домашними жестами легко пропустить вопрос самого Трумана. Чего он ждал от близких и кто оставил ему время договорить?",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-album", "truman-ev-mococoa"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-authority",
          domain: "AUTHORITY",
          subject: "Когда взрослый уже всё открыл",
          claim: "Мальчик хотел сам стать исследователем. В ответ ему говорят, что исследовать уже нечего. Даже если все берега нанесли на карту до его рождения, разве сам он уже видел хоть один из них?",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-nothing-left"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-discipline",
          domain: "DISCIPLINE_BOUNDARIES",
          subject: "Кому адресовано предупреждение?",
          claim: "В детстве Труман видел, как волна уносит отца. В турагентстве перед ним плакат с горящим самолётом. Предупреждать об опасности бывает заботливо. Что произойдёт, если человеку, который и так боится, показывать только катастрофы?",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-fam-peers",
          domain: "PEER_PRESSURE",
          subject: "Слово старого друга",
          claim: "В разговоре на мосту Труману обещают не лгать. Друг рискует потерять больше, чем случайный собеседник. Если он прикрывает обман, у Трумана отнимают ещё и человека, с которым он мог бы этот обман обсудить.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-marlon", "truman-ev-marlon-retake"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-mother",
          domain: "PARENTAL_PRESENCE",
          subject: "Кто выбирает, что вспоминать?",
          claim: "Мать достаёт семейный альбом и задерживается на странице со словами «Мой маленький клоун». Она предлагает взрослому сыну увидеть себя её глазами. Что мог бы вспомнить Труман, если бы сам выбрал фотографию и первым задал вопрос?",
          counterevidence: "Рассматривать с сыном старые снимки можно из любви. По этой сцене нельзя установить, получила ли мать указание отвлечь его.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-album"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-intimacy",
          domain: "SEXUAL_FORMATION",
          subject: "Чьё решение завести ребёнка?",
          claim: "В передаче зачатие в прямом эфире анонсируют как будущее достижение телевидения. В этой формулировке место матери и отца заняла аудитория. Согласие супругов из самого анонса не следует.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-conception"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-fam-autonomy",
          domain: "REBELLION_AUTONOMY",
          subject: "Может ли самостоятельный человек просить помощи?",
          claim: "Труман собирает из журнальных вырезок лицо Сильвии. Позже он решается пересечь мост, хотя зажмуривается и руль держит Мэрил. Выбрать направление самому иногда удаётся раньше, чем справиться со страхом.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-fiji", "truman-ev-bridge"] },
          spoilerLevel: "MAJOR",
        },
      ],
    },
    {
      id: "truman-mod-meaning",
      kind: "meaning",
      eyebrow: "05 / Смысл",
      heading: "Зачем нам видеть его каждое утро?",
      spoilerLevel: "NONE",
      theme: "Когда чужая жизнь становится привычкой",
      question: "Если мне искренне дорог человек на экране, даёт ли это мне право видеть всё, что с ним происходит?",
      apparentClaim:
        "В начале нам предлагают понятное объяснение успеха передачи. Зрители устали от актёрских эмоций и хотят видеть живого человека.",
      counterevidence:
        "Каждое утро мы встречаем тех же соседей и заранее знаем приветствие. Может быть, нас привлекает ещё и уверенность, что завтра этот человек снова выйдет к нам?",
      additionalReading: {
        spoilerLevel: "ENDING",
        text: "У двери мы в последний раз узнаём знакомое приветствие. Я хочу, чтобы Труман был свободен, и тут же ловлю себя на желании посмотреть, что с ним будет завтра.",
        support: { evidenceIds: ["truman-ev-routine"], counterevidenceIds: ["truman-ev-exit"] },
      },
      confidence: "LOW",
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
          subject: "Где кончается реклама?",
          interpretation: "У щита с рекламой курицы Труман сам попадает в картинку. На кухне появляется какао, на мосту Марлон поворачивает банку этикеткой к камере. В какой из этих сцен реклама мешает нам расслышать собеседника?",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-kaiser", "truman-ev-mococoa", "truman-ev-beer"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-sig-safety",
          type: "UNCHALLENGED_ASSUMPTION",
          subject: "Чего бояться за пределами города?",
          interpretation: "Соседям Труман желает хорошего дня. А в турагентстве его встречает плакат с горящим самолётом. Из такой пары легко составить правило «дома спокойнее». Мы ещё не знаем, насколько сам Труман с ним согласен.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-greeting", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-cozy",
          type: "COMIC_NORMALIZATION",
          subject: "Знакомое утро",
          interpretation: "Соседи, собака, приветствие. Приятно узнать этот порядок прежде, чем он повторится. Как скоро ожидание новой встречи превращается в требование, чтобы человек каждый день был на месте?",
          counterevidence: "Привычный распорядок бывает дорог и самому человеку. Повторение ничего не говорит о том, согласен ли он делиться этим утром со всеми.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-routine"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-headlines",
          type: "REPEATED_PATTERN",
          subject: "Заголовки как забор",
          interpretation: "Газета обещает борьбу с бездомностью. Плакат в турагентстве предупреждает об авиакатастрофе. Оба предлагают заранее решить, кого или чего стоит опасаться. По снимку в газете нельзя уверенно узнать человека, которого встретил Труман.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-europe", "truman-ev-poster"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-sig-antimodel",
          type: "ANTI_MODEL",
          subject: "Предел заботы Кристофа",
          interpretation: "Передача обещает зрителю подлинные чувства. Кристоф может вызвать рассвет по своему слову, а во время шторма Труману приходится отстаивать саму возможность уйти. Насколько свободно можно выражать чувства в таком мире?",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-interviews", "truman-ev-cuesun", "truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-sig-cost",
          type: "COST_OR_PUNISHMENT",
          subject: "На другой стороне моста",
          interpretation: "На мосту Труман закрывает глаза, Мэрил держит руль. За оцеплением незнакомый полицейский называет Трумана по имени. Через мост можно перебраться с помощью жены. А к кому идти с вопросом, откуда незнакомец знает твоё имя?",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-bridge", "truman-ev-plant"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-sig-romance",
          type: "ROMANTICIZATION",
          subject: "Поклон у двери",
          interpretation: "Утреннее приветствие и поклон дают нам возможность проститься с Труманом. За красивым прощанием легко забыть о самом трудном. Мы не знаем, кому он сможет довериться по ту сторону двери.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-sig-audience",
          type: "ENDING_RESOLUTION",
          subject: "Зрители после финала",
          interpretation: "Один из охранников тянется к пульту. Меня задевает, как быстро они спрашивают о следующей передаче. А сколько времени я сам обычно оставляю себе после чужой истории?",
          confidence: "MEDIUM",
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
          interpretiveEffect: "Когда края изображения затемнены, мне хочется понять, откуда я смотрю. Если это чья-то спрятанная камера, с кем я сейчас делю её место?",
          confidence: "MEDIUM",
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
          interpretiveEffect: "Улица кажется вполне пригодной для жизни. Тем тревожнее замечать, как точно изо дня в день здесь повторяется утро.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-routine"] },
          contextSourceIds: ["truman-src-asc"],
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-craft-performance",
          mechanism: "PERFORMANCE",
          observation: "Мэрил появляется в рекламе какао. В другом фрагменте кухонной сцены видна упаковка кухонного инструмента, а позднее Мэрил держит инструменты перед собой.",
          interpretiveEffect: "Сначала хочется спросить, к кому она обращается. Затем — кого она боится. По этим отдельным кадрам я не могу решить, пытается ли она защититься или угрожает.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-knife", "truman-ev-knife-tools"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-craft-light",
          mechanism: "LIGHTING",
          observation: "Кристоф отдаёт команду, и над ночным Сихейвеном раньше времени встаёт солнце.",
          interpretiveEffect: "Рассвет обычно говорит нам, сколько времени прошло. Здесь он выдаёт чью-то волю. Что ещё в этом городе я до сих пор принимал за естественный ход вещей?",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-cuesun"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-craft-music",
          mechanism: "MUSIC",
          observation: "Для момента бури у нас есть строка субтитров с вызовом Трумана. Какая музыка звучит под этими словами и слышат ли её зрители передачи, по строке определить нельзя.",
          interpretiveEffect: "При повторном просмотре стоит вслушаться, меняется ли музыка, когда Труман бросает вызов. С чем мы связываем тревогу в этот момент — с его словами, с шумом воды или с музыкой?",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-craft-ending",
          mechanism: "EDITING_RHYTHM",
          observation: "Перед уходом Труман повторяет знакомое приветствие и кланяется. По отдельному кадру нельзя измерить длину паузы перед выходом.",
          interpretiveEffect: "Мы знаем, как заканчивается эта фраза. И всё же впервые не знаем, услышим ли её завтра. Так повседневное пожелание становится прощанием.",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
      pressureAssessments: [
        {
          id: "truman-craft-empathy",
          kind: "EMPATHY",
          level: "MEDIUM",
          rationale: "Я узнаю порядок утренних встреч Трумана и успеваю к нему привязаться. Вопрос охранников о следующей передаче заставляет проверить, что останется от этой привязанности, когда экран погаснет.",
          craftObservationIds: ["truman-craft-vignette", "truman-craft-performance"],
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-routine", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-craft-imitation",
          kind: "IMITATION",
          level: "LOW",
          rationale: "Поздороваться с соседями так же, как Труман, легко. У двери те же слова означают прощание с привычной жизнью. Чужой выбор повторить куда труднее, чем фразу.",
          craftObservationIds: ["truman-craft-vignette", "truman-craft-seaside"],
          confidence: "LOW",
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
      motive: "У двери Труман спрашивает, было ли в его жизни что-нибудь настоящим. Возможно, понять собственное прошлое ему сейчас так же важно, как выбраться наружу.",
      knowledge: "Перед ним край декорации и лестница. Он узнал, где заканчивается небо Сихейвена. О том, что ждёт его за дверью, он знает мало.",
      pressure: "В разговоре возникает вопрос о мире за дверью. Как оценить предупреждение об опасности от человека, который так долго скрывал от тебя правду?",
      consequence: "Труман повторяет утреннее приветствие, кланяется и уходит. Что он сделает потом, мы не видим.",
      claim: "В ответ на слова о том, каким он был в передаче, Труман напоминает о своих мыслях. Мне кажется, в этот момент он отстаивает право самому рассказать, кем он был все эти годы.",
      counterevidence:
        "Кристоф предупреждает об обмане и за пределами Сихейвена. Фильм не доказывает, что снаружи лгут столько же. Уход даёт Труману возможность решать самому, хотя его и там могут обмануть.",
      confidence: "LOW",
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
          text: "Кристоф управляет даже погодой и уже пытался убить его штормом.",
          knowledgeState: "KNOWN_TO_CHARACTER",
          support: { evidenceIds: ["truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-fact-sylvia",
          text: "Где-то в настоящем мире есть Сильвия — единственная, кто сказал ему правду.",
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
          summary: "Только что шторм едва не убил: система уже показала, на что готова ради рейтинга.",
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
          summary: "Единственное настоящее чувство — ориентир, оставшийся от подлинного мира.",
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
        claim: "Труман вправе уйти. Участие в передаче за него выбрали другие. Чтобы отказаться от этой роли, ему не нужно доказывать Кристофу, что снаружи он будет счастливее.",
        qualification:
          "Если бы страх задержал его у двери, его достоинство осталось бы тем же. Нельзя требовать от обманутого человека ещё и мужества немедленно изменить всю жизнь.",
        confidence: "LOW",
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
        "Сначала я хочу, чтобы Труман наконец получил честный ответ. Потом замечаю, что он держит Мэрил и ей самой может быть страшно. Что я готов простить человеку, за которого болею? Когда Труман оказывается в море, я вспоминаю слова Кристофа о том, чего якобы хочет сам Труман. На каком основании один человек решает за другого?",
      summarySupport: { evidenceIds: ["truman-ev-meryl-held", "truman-ev-knife-tools", "truman-ev-trutalk", "truman-ev-storm"] },
      events: [
        {
          id: "truman-moral-drowning",
          actorCharacterIds: ["truman-ch-christof"],
          category: "Утрата отца как часть представления",
          valence: "WRONGDOING",
          act: "На глазах ребёнка отец исчезает за бортом. Много лет спустя сын обнимает его у моста. За встречей наблюдают в аппаратной.",
          target: "Труман (ребёнок)",
          motive: "Версия о желании удержать Трумана на острове объясняет, кому выгоден его страх. По этим сценам мотив устроителей не установить.",
          knowledge: "Устроители знают о съёмке. Что именно каждый из них предвидел в день выхода в море, эти материалы не показывают.",
          freedom: "Даже если изначальный ход событий установить трудно, у взрослых оставалась возможность сказать сыну правду об отце.",
          consequence: "На мосту через воду взрослый Труман зажмуривается и доверяет руль Мэрил. Воспоминание о потере помогает понять этот страх, но не даёт оснований ставить диагноз.",
          responsibility: "Тот, кто сознательно поддерживает в ребёнке уверенность, что его живой отец погиб, отвечает за этот обман. Степень участия каждого требует отдельной проверки.",
          severity: "SERIOUS",
          culpability: "UNCERTAIN",
          narrativeStance: "CONDEMNS",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-drowning", "truman-ev-bridge", "truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-storm",
          actorCharacterIds: ["truman-ch-christof"],
          category: "Чем рискует тот, кто управляет эфиром?",
          valence: "WRONGDOING",
          act: "Кристоф утверждает, что Труман сам предпочитает свою клетку. Позднее мы видим Кристофа перед огромным экраном «ON AIR». А во время шторма в субтитрах читаем вызов Трумана. Чтобы остановить его, придётся его убить.",
          target: "Труман",
          motive: "Возможно, Кристоф надеется заставить Трумана повернуть. Желание вернуть человека в безопасность тоже может служить оправданием для принуждения.",
          knowledge: "Из вызова Трумана ясно, что для него на кону жизнь. В какой момент каждый в аппаратной понял степень опасности, эти записи не уточняют.",
          freedom: "Человек, которому подчиняется группа, может потребовать, чтобы спасение стало первой задачей. Как именно в аппаратной останавливали шторм, по этой реплике не восстановить.",
          consequence: "Глядя на экран, Кристоф может следить за Сихейвеном. Но какой монитор покажет, чего хочет сам Труман? Его решимость уйти ставит под сомнение слова Кристофа.",
          responsibility: "Поставить чужую жизнь под угрозу ради послушания недопустимо. Из готовности рисковать человеком ещё не следует, что Кристоф хотел его смерти.",
          severity: "GRAVE",
          culpability: "HIGH",
          narrativeStance: "CONDEMNS",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-trutalk", "truman-ev-sleep", "truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-moral-meryl",
          actorCharacterIds: ["truman-ch-meryl"],
          category: "Продажа посреди семейного разговора",
          valence: "WRONGDOING",
          act: "Во время ссоры Мэрил показывает какао. В субтитрах появляется рекламный текст. В разговор, который муж считает личным, входит ещё один адресат.",
          target: "Труман",
          motive: "Возможно, Мэрил пытается вернуться к привычной роли, когда разговор становится слишком трудным. Что ей обещали за рекламу, мы не знаем.",
          knowledge: "Участие в рекламе даёт Мэрил повод учитывать зрителей. Знал ли Труман в эту минуту, к кому она обращается?",
          freedom: "Нужно различать возможность отказаться от роли заранее и возможность безопасно прервать саму ссору. Условия её договора по кадрам не установить.",
          consequence: "Вместо ответа Труман слышит о товаре. Позднее уже Мэрил оказывается в руках Трумана.",
          responsibility: "Использовать доверие супруга для продажи товара дурно. Это не даёт ему права удерживать её силой.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          narrativeStance: "QUESTIONS",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles", "truman-ev-meryl-held"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-marlon",
          actorCharacterIds: ["truman-ch-marlon"],
          category: "Доверие друга на службе у шоу",
          valence: "WRONGDOING",
          act: "Обещание не лгать появляется в субтитрах дважды. Повтор ставит вопрос о доверии, но его причина, говорящий и интонация по тексту не установлены.",
          target: "Труман",
          motive: "Возможная лояльность проекту; внутренние мотивы Марлона не установлены.",
          knowledge: "Разница в знании между участником шоу и Труманом принципиальна; мотивацию конкретной реплики ещё нужно проверить.",
          freedom: "Участие в передаче создаёт конфликт обязанностей. Какими последствиями грозил Марлону отказ, по этим записям не выяснить.",
          consequence: "Если обещание заставляет Трумана умолкнуть, ему становится труднее проверить свои догадки с помощью друга. Последующую встречу с отцом видят и в аппаратной.",
          responsibility: "Ответственность за участие в обмане можно обсуждать отдельно от неподтверждённых чувств и конкретной подсказки.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          narrativeStance: "QUESTIONS",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-marlon-retake", "truman-ev-marlon", "truman-ev-reunion"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-corp",
          // The act is institutional, but a published blaming event may not be
          // anonymous: the person who signs the corporate decision is Кристоф.
          actorCharacterIds: ["truman-ch-christof"],
          category: "Кто распоряжается частной жизнью?",
          valence: "WRONGDOING",
          act: "В титрах указан день 10 909. В студии говорят примерно о пяти тысячах камер. Уже в начале передачи пресыщению зрителя игрой актёров противопоставляют интерес к подлинным переживаниям.",
          target: "Труман",
          motive: "Возможность увидеть неподдельную реакцию человека делает его неведение ценным для устроителей.",
          knowledge: "О числе камер сообщают зрителю. Что рассказали самому Труману о съёмке, этот ответ не проясняет.",
          freedom: "Один из вариантов для устроителей — спросить самого Трумана, согласен ли он жить перед зрителями, даже если отказ обойдётся дорого.",
          consequence: "Тот, за кем наблюдают, не может решать, кого допустить к своим переживаниям, пока о наблюдении знают только другие.",
          responsibility: "Руководитель отвечает и за правила, по которым у тысяч камер есть доступ к одному человеку. Точный подсчёт камер для этой оценки не нужен.",
          severity: "GRAVE",
          culpability: "HIGH",
          narrativeStance: "CONDEMNS",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-interviews", "truman-ev-camera-count"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-knife",
          actorCharacterIds: ["truman-ch-truman", "truman-ch-meryl"],
          category: "Давление правдой",
          valence: "MIXED",
          act: "На отдельных кадрах Мэрил держит инструменты, а Труман удерживает её; в субтитрах есть просьба, но её автор и адресат не установлены. Звук отдельно не прослушан.",
          target: "Мэрил",
          motive: "Возможно, Труман испугался или отчаялся получить ответ. Отдельные кадры не позволяют выбрать между этими объяснениями.",
          knowledge: "Труман подозревает обман; намерения обоих участников нельзя полностью восстановить по отдельным кадрам.",
          freedom: "Суженное тотальным обманом, но не отменённое.",
          consequence: "Семейная ссора становится зрелищем. Зритель видит удержание, но ему трудно оценить, мог ли каждый из супругов безопасно отойти.",
          responsibility: "Раздельная: Труман отвечает за своё физическое удержание, Мэрил — за собственные действия; смысл её жеста остаётся вопросом интерпретации.",
          severity: "MODERATE",
          culpability: "PARTIAL",
          narrativeStance: "AMBIVALENT",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-knife", "truman-ev-knife-tools", "truman-ev-knife-call", "truman-ev-meryl-held", "truman-ev-mococoa"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-audience",
          category: "Что зависит от зрителей передачи",
          valence: "MIXED",
          act: "Двое охранников смотрят финал. Вслед за вопросом о других передачах один из них тянется к пульту.",
          target: "Труман",
          motive: "Возможно, они просто ищут, чем занять оставшееся время на посту. Жест у пульта не выдаёт всего, что они почувствовали.",
          knowledge: "Для них жизнь Трумана была телепередачей. Насколько хорошо они понимали цену этого зрелища для него, мы не знаем.",
          freedom: "Эти двое могут выбрать другую передачу. Сам Труман долгое время не мог решить, показывать ли его жизнь.",
          consequence: "На месте долгой истории, дни которой нумеровали в эфире, за секунды может оказаться другая программа.",
          responsibility: "Зритель передачи может отказаться её смотреть. Право прекратить съёмку остаётся у студии. По одному жесту охранника нельзя судить обо всей аудитории.",
          narrativeStance: "QUESTIONS",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-moral-sylvia",
          actorCharacterIds: ["truman-ch-sylvia"],
          category: "Правда с риском для себя",
          valence: "VIRTUE",
          act: "Сильвия пытается предупредить Трумана об обмане. Позднее она звонит в студию и оспаривает уверенность Кристофа в том, что Труман сам предпочитает оставаться в этом мире.",
          target: "Труман",
          motive: "В её настойчивости можно видеть заботу о Трумане. О том, как в ней соединялись привязанность и чувство долга, остаётся догадываться.",
          knowledge: "Она знает об устройстве шоу то, чего не знает сам Труман.",
          freedom: "Она решается заговорить с ним, хотя не может распоряжаться продолжительностью встречи.",
          consequence: "Разговор обрывается. По дальнейшим поискам Сильвии видно, что Труман её помнит. Какую роль в его решении сыграло именно предупреждение, определить труднее.",
          responsibility: "Она делает доступное ей добро, когда даёт Труману возможность усомниться в обмане и самому проверить услышанное.",
          narrativeStance: "CELEBRATES",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-sylvia", "truman-ev-fiji", "truman-ev-trutalk"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-moral-mother",
          actorCharacterIds: ["truman-ch-mother"],
          category: "Когда воспоминание уводит от вопроса",
          valence: "MIXED",
          act: "Мать достаёт семейный альбом. На одной из страниц она задерживается и вспоминает сына маленьким.",
          target: "Труман",
          motive: "Возможно, ей хочется утешить сына. Есть и другая возможность — увести разговор туда, где отвечать на трудный вопрос уже не придётся.",
          knowledge: "По снимкам не выяснить, что именно мать знает о сомнениях сына.",
          freedom: "Можно предложить сыну самому выбрать, о чём говорить. Сведений о том, какие указания она получила, здесь нет.",
          consequence: "У матери и сына появляется общий предмет разговора. Из этой минуты нельзя узнать, надолго ли изменились его намерения.",
          responsibility: "Утешить встревоженного человека хорошо. Намеренно воспользоваться его привязанностью, чтобы помешать ему узнать правду, было бы обманом. Сам альбом такого умысла не доказывает.",
          severity: "MODERATE",
          culpability: "UNCERTAIN",
          narrativeStance: "QUESTIONS",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-album"] },
          spoilerLevel: "MINOR",
        },
        {
          id: "truman-moral-exit",
          actorCharacterIds: ["truman-ch-truman"],
          category: "Отказ быть товаром",
          valence: "VIRTUE",
          act: "После разговора о камерах Труман у двери с надписью EXIT произносит привычное приветствие и кланяется.",
          motive: "В этом прощании я вижу желание самому решить, что зрители узнают о нём в последний раз.",
          knowledge: "Труман говорит о том, что в его голове камеры не было. Каким окажется мир за дверью, он ещё не видел.",
          freedom: "Он может ответить тому, кто предлагает остаться, и сам выбрать последние слова.",
          consequence: "Приветствие, с которого привыкли начинать день, теперь звучит как прощание. О жизни после выхода этот момент нам не рассказывает.",
          responsibility: "Возможность отказаться от участия в чужом замысле принадлежит самому Труману. Многолетняя привязанность зрителей не обязывает его остаться.",
          narrativeStance: "CELEBRATES",
          confidence: "LOW",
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
          subject: "Жизнь в эфире",
          state: "CONDEMNED",
          rationale: "Поначалу о жизни Трумана можно рассказать одним числом — какой сегодня день эфира. Во время шторма он говорит, что его придётся убить. После этих слов мне трудно считать право на следующий день передачи безобидной зрительской привычкой.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-daycount", "truman-ev-storm"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-paternalism",
          subject: "Власть над тем, кого бережёшь",
          state: "CONDEMNED",
          rationale: "Кристоф может приказать солнцу взойти. Но в разговоре о том, что было настоящим, ему приходится отвечать самому Труману. Устроить для человека целый мир ещё не значит получить его согласие там жить.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-dialog", "truman-ev-cuesun"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-lies",
          subject: "Ложь как забота",
          state: "CONDEMNED",
          rationale: "Сначала другу обещают не лгать. Затем сын обнимает отца, и это объятие появляется на мониторе аппаратной. Можно искренне желать Труману утешения и всё же причинять ему зло, скрывая, кто ещё видит их встречу. Меру участия Марлона в её устройстве кадры не показывают.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-reunion", "truman-ev-marlon"] },
          spoilerLevel: "MAJOR",
        },
        {
          id: "truman-perm-voyeur",
          subject: "Зрительское подглядывание как норма",
          state: "QUESTIONED",
          rationale: "Привычку дожидаться утреннего приветствия легко разделить. Гораздо труднее узнать себя в охранниках, которые уже ищут другую передачу. Что именно я потерял бы с прекращением эфира — близкого человека или любимое занятие?",
          confidence: "MEDIUM",
          support: { evidenceIds: ["truman-ev-routine", "truman-ev-guards"] },
          spoilerLevel: "FULL",
        },
        {
          id: "truman-perm-truth",
          subject: "Отказ от навязанной роли",
          state: "CELEBRATED",
          rationale: "Труман напоминает о мыслях, до которых камера не добралась. У двери он сам выбирает, как попрощаться. Я радуюсь тому, что последнее слово, пусть и давно знакомое, осталось за ним.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-nocamera", "truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
        {
          id: "truman-perm-comfort",
          subject: "Комфорт в обмен на свободу",
          state: "QUESTIONED",
          rationale: "В разговоре у выхода возникает вопрос, что ждёт Трумана снаружи. Вполне можно бояться новой лжи. Но поклон и уход показывают, что для решения ему не понадобилась гарантия счастья.",
          confidence: "LOW",
          support: { evidenceIds: ["truman-ev-dialog"], counterevidenceIds: ["truman-ev-exit"] },
          spoilerLevel: "ENDING",
        },
      ],
    },
    {
      id: "truman-mod-biblical",
      kind: "biblical-synthesis",
      eyebrow: "12 / Библейская оптика",
      heading: "Если я знаю о тебе всё, могу ли я решать за тебя?",
      spoilerLevel: "ENDING",
      observation:
        "Мать задерживается на странице семейного альбома. Кто ещё видел, как рос Труман? Судя по реплике о его рождении в прямом эфире, зрители были с ним с первого дня. В субтитрах есть даже команда включить солнце. Но на слова о том, как хорошо его знают, у Трумана есть ответ. В его голове у студии никогда не было камеры.",
      principle:
        "Бог сотворил мужчину и женщину по Своему образу (Бытие 1:26–27). Достоинство Трумана ничего не потеряло бы, если бы его никто не увидел. А что значит знать человека? В молитве Давид говорит Богу, что Ему знакома каждая его мысль (Псалом 138:1–12). Даже на краю моря Божья рука поведёт и удержит его. У Трумана посреди моря есть все основания бояться тех, кто за ним наблюдает.",
      scriptureRefs: ["Бытие 1:26–27", "Псалом 138:1–12", "Марк 10:35–45"],
      application:
        "Иаков и Иоанн просят дать им почётные места рядом с Иисусом. Христос учит учеников служить и говорит, что Сам отдаст жизнь для искупления многих (Марк 10:35–45). Теперь вернёмся в студию. Когда встаёт вопрос, остановить ли бурю, чьей жизнью готов рискнуть Кристоф ради продолжения шоу?",
      qualification:
        "Мы оцениваем поступок Кристофа с христианской точки зрения. Совпадения с образами псалма не доказывают замысла режиссёра. Выход из телешоу освобождает Трумана от власти студии. Искупление, о котором говорит Христос, совершает Он Сам.",
      support: { evidenceIds: ["truman-ev-cuesun", "truman-ev-dialog", "truman-ev-nocamera", "truman-ev-born-live", "truman-ev-album"] },
    },
    {
      id: "truman-mod-final",
      kind: "final-synthesis",
      eyebrow: "13 / Итог",
      heading: "Вердикт",
      spoilerLevel: "FULL",
      thesis:
        "Утром я жду, что Труман выйдет из дома. В финале я жду, что он выйдет из передачи. Только во второй раз моя радость за него означает, что следующего утра я уже не увижу.",
      facets: [
        { key: "CRAFT", label: "Ремесло", value: "Утром я могу предугадать каждую встречу на улице. В кухонной сцене даже знакомый предмет в руках Мэрил заставляет заново всматриваться в происходящее." },
        { key: "MORAL_CLARITY", label: "Моральная ясность", value: "Яснее всего граница видна в бурю. Нельзя подвергать человека смертельной опасности ради того, чтобы он остался под твоей защитой." },
        { key: "DEPICTED_EVIL", label: "Изображённое зло", value: "В кухне двоим трудно поговорить наедине. В море человек рискует жизнью. Оба раза зрителю доступно то, что герой хотел бы решать сам." },
        { key: "ROMANTICIZATION", label: "Романтизация", value: "Поклон запоминается как победа. За этой ясной точкой легко проглядеть неопределённость первого дня вне передачи." },
        { key: "DECISION_COMPLEXITY", label: "Сложность решений", value: "Труман может отказаться от обмана, с которым уже знаком. Проверить заранее, кому можно доверять за дверью, он не может." },
        { key: "REDEMPTIVE_DIRECTION", label: "Искупительная линия", value: "Уход Трумана прекращает участие в шоу. О том, примирился ли он с близкими и как будет жить дальше, финал молчит." },
      ],
      verdict:
        "Я ждал, что Труман откроет дверь. Когда он ушёл, мне захотелось увидеть, куда он попал. Смогу ли я порадоваться за человека, если теперь он вправе ничего мне не рассказывать?",
      qualifications: [
        "Фильм насыщен сценами страха и психологического давления — чувствительному зрителю финальный акт может даться тяжело.",
        "Античность, гностицизм и платоновская пещера — наше сопоставление с фильмом; выборочные материалы и субтитры не заменяют проверку всей картины со звуком.",
        "Тайминги привязаны к указанному в манифесте изданию (SHA-256 E8543F61…B3B575). Исходный файл в этой проверке недоступен, а выборочные кадры и субтитры не заменяют просмотр со звуком.",
      ],
      confidence: "LOW",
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
