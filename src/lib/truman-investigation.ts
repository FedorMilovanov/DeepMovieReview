/**
 * Исследование № 1 — «День 10 909».
 *
 * The first interactive investigation of the journal: one morning, six NONE-tier
 * canonical records, two surviving readings of the same evidence. Everything the
 * reader manipulates here is drawn from the canonical locked evidence graph —
 * no scene is invented, no timestamp is rounded more than the registry allows,
 * and nothing on this page reveals more than the NONE spoiler ceiling.
 *
 * Two editorial layers are added on top of the records, and both are labelled
 * in the UI:
 *   - «глаза Трумана / глаза свидетеля» — a reading aid, not a claim about
 *     what any character knows;
 *   - the two dossiers in Movement III — editorial hypotheses, never evidence.
 */

import { trumanCanonicalEvidence } from "@/data/films/the-truman-show-canonical-evidence";
import { formatTimecode } from "@/lib/timecode";
import type { EvidenceRecord } from "@/lib/film-package";

export type SupportKind = "observation" | "message" | "inference";
export type DossierLean = "both" | "design";

export type InvestigationCard = {
  /** Canonical record id. */
  id: string;
  /** Short editorial label for the beat (not the registry label verbatim). */
  beat: string;
  time: string;
  timecodeSeconds: number;
  observation: string;
  /** What the visible frame / heard line establishes on its own. */
  observationNote: string;
  material: string;
  /** «Глазами Трумана» — the reading the morning was designed to produce. */
  trumanView: string;
  /** «Глазами свидетеля» — the reading that notices the seam. */
  witnessView: string;
  /** Editorial classification the reader must discover. */
  support: SupportKind;
  supportWhy: string;
  dossier: DossierLean;
  dossierWhy: string;
};

const REQUIRED_IDS = [
  "truman-ev-daycount",
  "truman-ev-greeting",
  "truman-ev-routine",
  "truman-ev-light",
  "truman-ev-light-explanation",
  "truman-ev-kaiser",
] as const;

const EDITORIAL: Record<string, Omit<InvestigationCard, "id" | "time" | "timecodeSeconds" | "observation">> = {
  "truman-ev-daycount": {
    beat: "Титр «День 10 909»",
    observationNote: "Текст в кадре: титр. Его видно — это непересказываемое наблюдение.",
    material: "кадр / титр",
    trumanView: "Обычное утро. Титр просто сообщает, какой сегодня день.",
    witnessView: "День 10 909. Чьи-то часы идут вместе с его жизнью — и идут публично.",
    support: "observation",
    supportWhy: "Титр виден в кадре: это наблюдение, а не гипотеза и не чьё-то объяснение.",
    dossier: "both",
    dossierWhy: "Титр честен в обеих версиях мира: и в обычном городе есть табло, и в постановке есть счётчик.",
  },
  "truman-ev-greeting": {
    beat: "Формула приветствия",
    observationNote: "Реплика Трумана, записанная в английских субтитрах и отмеченная в кадре.",
    material: "реплика / кадр",
    trumanView: "Доброе утро, как всегда. Те же слова — ну так принято.",
    witnessView: "Одна формула, один и тот же круг людей, один и тот же день. Привычка — или выпуск?",
    support: "observation",
    supportWhy: "Мы слышим/видим саму реплику; что она означает — отдельный вопрос толкования.",
    dossier: "both",
    dossierWhy: "Формула совместима с обеими версиями: в обеих люди здороваются. Отличается только причина, по которой слова не меняются.",
  },
  "truman-ev-routine": {
    beat: "Мир по расписанию",
    observationNote: "Повторение порядка действий — вывод по нескольким сценам, не по одному кадру.",
    material: "паттерн / вывод",
    trumanView: "Мир идёт своим чередом. Всё как всегда — и ладно.",
    witnessView: "Собака, машина, соседи, реплики — в одном и том же порядке. Случай не держит ритм; ритм кто-то держит.",
    support: "inference",
    supportWhy: "Мы видим отдельные повторы; «мир по расписанию» — вывод, достроенный из них. Сильный вывод, но это вывод.",
    dossier: "design",
    dossierWhy: "Случай не удерживает расписание годами. Паттерн — единственная запись этого утра, которую не списать на совпадение.",
  },
  "truman-ev-light": {
    beat: "Прибор с надписью «Sirius»",
    observationNote: "Крупный план: видна надпись, её продолжение закрыто; номинальная отметка кадра приблизительна.",
    material: "кадр / предмет",
    trumanView: "Откуда-то с неба упал осветительный прибор. Бывает. Видимо, самолёт.",
    witnessView: "Светильник с именем. Единственная вещь в кадре, у которой есть имя. Мир, который назван, — уже не просто фон.",
    support: "observation",
    supportWhy: "Предмет и надпись видны. Откуда он упал и почему — не видны; это разные вопросы.",
    dossier: "both",
    dossierWhy: "Одно падение света не различает версии: оно объясняется и «ошибкой декорации», и «случайной случайностью». Дело не в приборе, а в том, что его падение кто-то объяснит.",
  },
  "truman-ev-light-explanation": {
    beat: "«Детали самолёта» в субтитрах",
    observationNote: "Только текст субтитров: говорящий, интонация и звук по этой записи не проверены.",
    material: "субтитры",
    trumanView: "По радио сказали: самолёт сбросил детали. Хорошо, что объяснили.",
    witnessView: "Объяснение прибыло как текст, а не как событие. Кадр его не подтверждает — и не опровергает.",
    support: "message",
    supportWhy: "Подтверждено лишь наличие объяснения в субтитрах. Истинность объяснения этим не устанавливается.",
    dossier: "both",
    dossierWhy: "Сообщение существует в обеих версиях: в одной оно правда, в другой — обслуживание. Сама запись не различает.",
  },
  "truman-ev-kaiser": {
    beat: "«Kaiser Chicken» на щите",
    observationNote: "Кадр: двух прохожих прижимают героя спиной к щиту с логотипом.",
    material: "кадр / сцена",
    trumanView: "Kaiser Chicken. Как у всех. Где поесть — вопрос решённый.",
    witnessView: "Два незнакомца делают героя частью рекламы — телами, а не словами. Кто написал этот сценарий улицы?",
    support: "observation",
    supportWhy: "Сцена и логотип видны в кадре. Что это значит для устройства мира — следующий вопрос.",
    dossier: "both",
    dossierWhy: "Реклама есть в любом городе — и в постановке. Совместимо с обеими версиями; красноречиво, но не решающе.",
  },
};

export type InvestigationData = {
  cards: InvestigationCard[];
  /** Convenience: canonical records in the same order, for rendering basis rows. */
  records: EvidenceRecord[];
  still: {
    src: string;
    avifSrc: string;
    width: number;
    height: number;
    alt: string;
    caption: string;
    note: string;
    credit: string;
  };
};

/** Build the investigation strictly from the locked evidence graph. */
export function getInvestigationData(): InvestigationData | undefined {
  const byId = new Map(trumanCanonicalEvidence.map((record) => [record.id, record]));
  const records = REQUIRED_IDS.map((id) => byId.get(id));
  if (records.some((record) => !record || record.spoilerLevel !== "NONE" || typeof record.timestampSeconds !== "number")) {
    return undefined;
  }

  const cards: InvestigationCard[] = REQUIRED_IDS.map((id) => {
    const record = byId.get(id)!;
    const seconds = record.timestampSeconds as number;
    const editorial = EDITORIAL[id];
    if (!editorial) throw new Error(`Missing editorial overlay for ${id}`);
    return {
      id,
      beat: editorial.beat,
      time: formatTimecode(seconds),
      timecodeSeconds: seconds,
      observation: record.observation,
      observationNote: editorial.observationNote,
      material: editorial.material,
      trumanView: editorial.trumanView,
      witnessView: editorial.witnessView,
      support: editorial.support,
      supportWhy: editorial.supportWhy,
      dossier: editorial.dossier,
      dossierWhy: editorial.dossierWhy,
    };
  });

  return {
    cards,
    records: records as EvidenceRecord[],
    still: {
      src: "/film-stills/truman-light-210.jpg",
      avifSrc: "/film-stills/truman-light-210.avif",
      width: 800,
      height: 450,
      alt: "Труман со спины перед синим осветительным прибором; на наклейке видна надпись Sirius, её продолжение закрыто.",
      caption: "Крупный план прибора: видна часть надписи Sirius.",
      note: "Кадр из записанного издания · сетка 30 с, номинальная отметка 210 с; время исходного кадра может отличаться",
      credit: "«Шоу Трумана» (1998), реж. Питер Уир. Кадр приведён для критического разбора.",
    },
  };
}

/** The finding a reader carries out of the room; never a diagnosis, never a score. */
export const INVESTIGATION_FINDINGS = [
  "Наблюдение, сообщение и вывод — три разных вида сведений; фильм даёт все три, но никогда не смешивает их бесплатно.",
  "Пять из шести опор этого утра совместимы с любой версией мира; разделяет их расписание.",
  "Первое открытие фильма — не «кто следит», а «что именно объясняют этому объяснению».",
] as const;

export const INVESTIGATION_STORAGE_KEY = "dmr:investigation:001-day-10909:v1";
