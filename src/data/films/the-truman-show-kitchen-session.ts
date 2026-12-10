import type { FilmSessionDefinition } from "@/lib/film-session";
import { trumanArticleStills } from "./the-truman-show-stills";

/**
 * Second session: the kitchen at 54:25. It exists to test one question the
 * first session deliberately leaves open — who a gesture in this film is
 * addressed to. Every claim below is a reading of an existing record; the
 * records themselves say what a frame and a subtitle cannot establish.
 */
export const trumanKitchenSession: FilmSessionDefinition = {
  id: "truman-session-02",
  filmSlug: "the-truman-show",
  number: "Сеанс 02",
  chapterLabel: "Глава 04 · Отношения",
  title: "Упаковка",
  standfirst:
    "Мэрил показывает кухонный набор. Вопрос не в том, что она чувствует, а в том, кому адресован жест — и что об этом вообще позволяют сказать кадр и субтитры.",
  minSpoilerLevel: "MAJOR",
  opening: {
    timecodeSeconds: 3265.943,
    line: "Кадр 54:25 · Мэрил держит инструменты перед собой",
    question: "Кому адресован жест: Труману, камере или самой Мэрил?",
  },
  plate: {
    label: "Кадр 54:25 · инструменты в руках Мэрил",
    stillKey: "meryl-tools",
    alt: "Мэрил держит кухонные инструменты перед собой в кухонной сцене",
    credit: "Кадр приведён для критического разбора",
    sourceLine:
      "Отметка 3265 с из журнала визуальной проверки; в записи она помечена как приблизительная: точный PTS исходного мастера не установлен.",
    markers: [
      {
        id: "k-tools",
        label: "Инструменты в руках",
        x: 50,
        y: 62,
        register: "apparatus",
        observation: "Мэрил держит кухонные инструменты перед собой, на уровне груди.",
        establishes: "Жест показан в кадре, а не только описан субтитрами.",
        uncertainty: "Намерение жеста по отдельным кадрам не определяется.",
        evidenceIds: ["truman-ev-knife-tools"],
      },
      {
        id: "k-package",
        label: "Упаковка «Chef's Pal»",
        x: 81,
        y: 74,
        register: "apparatus",
        observation: "На столе лежит упаковка «Chef's Pal» с кухонным инструментом; рядом видна рука.",
        establishes: "Предмет рекламы находится в сцене, а не только в субтитрах.",
        uncertainty: "Отдельный кадр не показывает Мэрил с поднятыми инструментами.",
        evidenceIds: ["truman-ev-knife"],
      },
      {
        id: "k-face",
        label: "Лицо Мэрил",
        x: 47,
        y: 34,
        register: "world",
        observation: "Мэрил в кадре; её лицо обращено к тому, кто находится рядом.",
        establishes: "В сцене есть второй человек, к которому может быть обращён жест.",
        uncertainty: "Куда именно направлен взгляд, по записи не устанавливается.",
        evidenceIds: ["truman-ev-mococoa"],
      },
      {
        id: "k-subtitles",
        label: "Рекламный текст",
        // A subtitle has no position in the image: it stays in the list below.
        register: "apparatus",
        observation:
          "В субтитрах записан рекламный текст о какао и строка «Dice me, slice me or peel me? There's so many choices».",
        establishes: "Текст рекламы существует и произносится внутри сцены.",
        uncertainty: "Субтитры не устанавливают говорящего, адресата и интонацию.",
        evidenceIds: ["truman-ev-mococoa", "truman-ev-tools-subtitles"],
      },
      {
        id: "k-call",
        label: "«Do something!»",
        // A subtitle has no position in the image: it stays in the list below.
        register: "world",
        observation:
          "В субтитрах записана просьба «Do something!»; независимая проверка звуковой дорожки подтвердила фразу.",
        establishes: "Просьба звучит в сцене и подтверждена отдельно от субтитров.",
        uncertainty: "Кто произносит просьбу и кому она адресована, дорожкой и SRT не установлено.",
        evidenceIds: ["truman-ev-knife-call"],
      },
    ],
    findings: {
      title: "Что видно, если не спешить",
      text: "Кухня даёт сразу два слоя: предмет рекламы в руках персонажа и рекламный текст в субтитрах. Они совпадают по времени, но не совпадают по автору: кадр показывает жест, текст показывает продажу.",
      caveat:
        "Ни один из пяти предметов не говорит, что Мэрил чувствует и кому именно она показывает набор. Это остаётся вопросом, а не выводом.",
    },
  },
  vantage: {
    eyebrow: "Поле зрения",
    title: "Три адресата одного жеста",
    intro:
      "Поставьте каждого туда, откуда он действительно видит этот жест. Выбор — не тест: он показывает, на чём держится ваша версия.",
    plates: [
      {
        id: "k-plate-frame",
        kind: "frame",
        label: "Кадр · 54:25",
        timecodeSeconds: 3265.943,
        stillKey: "meryl-tools",
        registerLine: "Изображение: жест и предмет",
        note: "Кадр показывает позу и предмет; намерения он не показывает.",
        uncertainty: "Отметка приблизительная; точный PTS мастера не установлен.",
        evidenceIds: ["truman-ev-knife-tools"],
      },
      {
        id: "k-plate-cocoa",
        kind: "subtitle",
        label: "Реклама какао · 53:46",
        timecodeSeconds: 3226.152,
        registerLine: "Субтитры: рекламный текст",
        note: "Текст о Mococoa записан в субтитрах этой сцены.",
        uncertainty: "Говорящий, адресат и интонация текстом не устанавливаются.",
        evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles"],
      },
      {
        id: "k-plate-call",
        kind: "subtitle",
        label: "«Do something!» · 54:32",
        timecodeSeconds: 3272.199,
        registerLine: "Субтитры и звук: просьба",
        note: "Фраза подтверждена офлайн-распознаванием оригинальной дорожки.",
        uncertainty: "Кто говорит и кому адресовано — не установлено.",
        evidenceIds: ["truman-ev-knife-call"],
      },
    ],
    zones: [
      { id: "inside", label: "Внутри сцены", caption: "Видит жест в комнате" },
      { id: "border", label: "На границе эфира", caption: "Видит жест как рекламу" },
      { id: "outside", label: "За аппаратом", caption: "Видит кадр, субтитры и монтаж" },
    ],
    witnesses: [
      {
        id: "truman",
        label: "Труман",
        question: "Что он видит в этот момент?",
        zone: "inside",
        argument:
          "Труман находится в комнате: жест адресован ему как человеку рядом. Всё, что он может знать, — поза, предмет и просьба, а не рекламный замысел.",
        objection:
          "Внутри сцены он тоже зритель: с детства его научили принимать происходящее за обычную жизнь, поэтому «адресовано мне» — не то же самое, что «понято мной».",
        evidenceIds: ["truman-ev-knife-tools", "truman-ev-knife-call"],
      },
      {
        id: "audience",
        label: "Аудитория шоу",
        question: "Что видит она?",
        zone: "border",
        argument:
          "Аудитория получает эфир: для неё тот же жест — часть рекламной паузы, где товар показывают в бытовой сцене.",
        objection:
          "Аудитория видит монтаж, но не видит, что Мэрил знает о камере; рекламный текст в субтитрах мог быть добавлен позже и не принадлежать ей.",
        evidenceIds: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles"],
      },
      {
        id: "viewer",
        label: "Зритель фильма — вы",
        question: "Что видите вы?",
        zone: "outside",
        argument:
          "Вы видите и жест, и рекламный текст, и то, что субтитры не называют говорящего. Ваша позиция даёт больше, но не отменяет пробел.",
        objection:
          "Больше видеть не значит понимать: кадр и текст не устанавливают намерения, поэтому вывод о мотиве остаётся вашим, а не фильма.",
        evidenceIds: ["truman-ev-tools-subtitles", "truman-ev-knife-tools"],
      },
    ],
    synthesis:
      "Один жест, три адресата: внутри комнаты — человеку, на границе эфира — покупателю, за аппаратом — вам. Различие между этими взглядами и есть предмет разбора.",
    caveat:
      "Расстановка проверяется записями, но знания аудитории и намерения участников фильм прямо не устанавливает. Это граница вывода, а не недоработка инструмента.",
  },
  threshold: {
    eyebrow: "Цена",
    title: "Кому адресован жест?",
    intro:
      "Выберите версию, которая кажется вам самой сильной. Инструмент покажет её аргумент, самое сильное возражение и то, чего источник установить не позволяет.",
    questions: [
      {
        id: "k-to-truman",
        title: "Труману",
        question: "Жест адресован человеку в комнате — попытка удержать его в обычном дне.",
        argument:
          "Мэрил показывает инструменты тому, кто стоит рядом, и просит «Do something!». Внутри сцены это выглядит как бытовая просьба, а не как эфир.",
        objection:
          "Субтитры не называют ни говорящего, ни адресата; просьба может быть обращена к другому человеку в комнате, а жест — к камере.",
        uncertainty:
          "Намерение жеста и адресат реплики по кадру и SRT не устанавливаются. Это версия читателя, а не утверждение фильма.",
        articleAnchor: "truman-article-bonds",
        articleAnchorLabel: "Глава 05 · Любовь, дружба и родство, в которых нельзя сказать правду",
        evidenceIds: ["truman-ev-knife-tools", "truman-ev-knife-call"],
      },
      {
        id: "k-to-camera",
        title: "Камере",
        question: "Жест адресован эфиру: набор показывают как товар внутри бытовой сцены.",
        argument:
          "Рекламный текст о Mococoa звучит в той же сцене, а упаковка «Chef's Pal» лежит на столе. Для аудитории шоу это рекламная пауза.",
        objection:
          "Текст в субтитрах не доказывает, что Мэрил его произносит; реклама могла быть вставлена монтажом, а её жест остаётся бытовым.",
        uncertainty:
          "Кому принадлежит рекламный текст и знает ли Мэрил о камере, источник не устанавливает.",
        articleAnchor: "truman-article-props",
        articleAnchorLabel: "Глава 06 · Мир как реквизит: три предмета, которые не объясняют ничего",
        evidenceIds: ["truman-ev-mococoa", "truman-ev-knife"],
      },
      {
        id: "k-to-herself",
        title: "Самой Мэрил",
        question: "Жест никому не адресован: она делает свою работу хорошо, потому что иначе не умеет.",
        argument:
          "Инструменты в руках — её профессиональный навык; в кадре она держит их уверенно, как человек, для которого это привычка.",
        objection:
          "Уверенность позы — наша интерпретация: запись фиксирует положение рук, а не удовольствие или привычку.",
        uncertainty:
          "Внутреннее состояние персонажа недоступно: ни кадр, ни субтитры не дают к нему прямого доступа.",
        articleAnchor: "truman-article-bonds",
        articleAnchorLabel: "Глава 05 · Любовь, дружба и родство, в которых нельзя сказать правду",
        evidenceIds: ["truman-ev-knife-tools", "truman-ev-meryl-held"],
      },
    ],
    closing:
      "Ни одна из трёх версий не отменяет остальные. Фильм силён тем, что показывает жест и не выдаёт намерение; разбор начинается там, где мы признаём эту разницу.",
  },
  protocol: {
    title: "Протокол сеанса",
    readingCaveat:
      "Протокол фиксирует только ваши действия в этом сеансе. Он не оценивает Мэрил, Трумана или вас и не является выводом о фильме.",
    articleHref: "/films/the-truman-show#truman-article-bonds",
    articleLabel: "Читать главу 04 целиком",
    nextSession: {
      label: "Дальше",
      text: "Вернитесь к первому сеансу — кадр 35:10 показывает, откуда в этом мире берётся право снимать.",
    },
  },
};

export const trumanKitchenSessionStills = {
  "meryl-tools": trumanArticleStills.merylTools,
};
