import { readerSource } from "./reader-source";
import { requireFilmPackageBySlug } from "@/data/film-registry";
import { projectFilmModules } from "@/lib/film-module-projection";

// Editorial prompts are paired deliberately. A new film does not silently
// inherit the previous film's argument, staging, or publishing permissions.
const race = {
  title: "За кого мы болеем?",
  lead: "У Брайана нет двух тысяч долларов на ставку. Он предлагает собственную машину. Посмотрим на ту же гонку с двух мест.",
  views: [
    {
      id: "wheel",
      label: "За рулём",
      heading: "Дотянет ли до финиша?",
      text: "На экране ноутбука в машине Брайана появляется предупреждение. Пора бы сбросить скорость. А я ловлю себя на том, что прошу мотор продержаться ещё несколько секунд.",
    },
    {
      id: "road",
      label: "У обочины",
      heading: "А кто согласился рисковать?",
      text: "Представьте, что вы едете с работы и сворачиваете на эту улицу. Вам тоже важно, насколько хорош Брайан за рулём. Только теперь вы надеетесь, что он успеет затормозить. Такого водителя мы мысленно добавили в сцену.",
    },
  ],
  conclusion:
    "Свою машину Брайан поставил на кон сам. А кто дал ему право распорядиться безопасностью тех, кто оказался рядом?",
};

// These are editorial illustrations, never stills or evidence.
const trust = {
  "the-truman-show": {
    instrument: "camera",
    illustration: "/art/morning-letter.webp",
    loyaltyArt: ["/art/truman-caric-friend-1200.jpg", "/art/truman-caric-window-1200.jpg", "/art/truman-caric-row-1200.jpg"],
    pairTitle: "Труман и Марлон",
    care: { image: "camera", prompt: "Трумана хотят уберечь от опасности. А кто спросил его, какой жизни он хочет?" },
    sympathy: { image: "cocoa", prompt: "Труман пытается поговорить с женой. Кому из двоих вы поверите сначала?" },
    dilemma: [
      "Труман делится с другом мечтой об отъезде. Кому ещё, кроме Трумана, адресован жест Марлона?",
      "Друг обещает говорить правду. Чего стоит обещание, когда за разговором наблюдает целая студия?",
      "Одно и то же событие можно увидеть с моста и из аппаратной. Что теряется, когда мы смотрим глазами режиссёра?",
    ],
    subject:
      "Труман живёт в тихом приморском городке. Он один не знает, что за его жизнью следят телезрители.",
    heading: "Утреннее приветствие",
    evidence: ["truman-ev-daycount", "truman-ev-greeting", "truman-ev-light", "truman-ev-light-explanation"],
    readings: [
      "Труман здоровается с соседями. Привычные слова звучат так, словно завтра все снова встретятся на этой улице.",
      "Когда Труман поднимает прожектор, зритель уже видел титр «День 10 909». Мы можем связать эти две детали. Сам Труман титра не видел.",
      "Кто обязан объяснить Труману, что случилось? Если соседи хотят уберечь его от тревоги, даёт ли забота право решать за него, что он может знать?",
    ],
  },
  "the-fast-and-the-furious": {
    instrument: "dial",
    illustration: "/art/counter-at-dusk.webp",
    loyaltyArt: ["/movie/decisions/garage.webp", "/movie/booth/dial-detail.webp", "/movie/decisions/wrench.webp"],
    pairTitle: "Брайан и Доминик",
    care: { image: "wrench", prompt: "Брайану хочется выручить друга. Перед кем ещё он в ответе?" },
    sympathy: { image: "garage", prompt: "Доминик рассказывает о своём прошлом. Какую подробность легко упустить, когда жалеешь рассказчика?" },
    dilemma: [
      "У Брайана есть служебное задание и возможность помочь гонщику. Можно ли в одном поступке увидеть два мотива?",
      "Доминик готов доверить Брайану семейную историю. А что он сам знает о человеке, который его слушает?",
      "До сих пор речь шла о доверии двоих. Что изменится, если от решения Брайана будет зависеть жизнь третьего?",
    ],
    subject:
      "Полицейский Брайан под чужим именем входит в круг уличных гонщиков, чтобы раскрыть серию ограблений.",
    essay: race,
    prompts: [
      "Брайан ставит на кон свою машину. Почему нам так хочется, чтобы он выиграл уличную гонку?",
      "Стрелка у красной черты. Мы следим за оборотами. А кто сейчас думает о людях на дороге?",
    ],
    heading: "Заказ без корок",
    evidence: ["ff-ev-cover", "ff-ev-team"],
    readings: [
      "За прилавком лавки Торетто стоит Мия. Брайан приходит сюда каждый день и просит сэндвич с тунцом без корок. Сколько таких разговоров нужно, чтобы стать своим?",
      "Мия знает, как приготовить ему сэндвич. А мы знаем, зачем он приходит в эту лавку под чужим именем. Для Брайана разговор с ней ещё и часть полицейской работы.",
      "Что именно Мия вправе узнать о Брайане? Можно ли оберегать тайну расследования, когда другой человек начинает доверять тебе как другу?",
    ],
    comparison: {
      partner: "the-truman-show",
      title: "Чем различаются эти тайны?",
      judgment:
        "От Трумана скрывают, кто распоряжается его жизнью. Брайан скрывает своё имя, расследуя преступление. Но если Мия доверится ему как другу, где закончится его служебное задание и начнётся личное обязательство перед ней?",
    },
  },
} as const;

// Short descriptions of precisely the details used in the comparison.
const details: Record<string, [string, string]> = {
  "truman-ev-daycount": ["Один день из многих", "Зрителю показывают титр «День 10 909». Сам Труман этого титра не видит."],
  "truman-ev-greeting": ["Приветствие", "Труман заранее желает соседям доброго дня, вечера и ночи на случай, если они сегодня больше не увидятся."],
  "truman-ev-light": ["На улице", "С неба падает прожектор. На крупном плане видна часть наклейки с надписью «Sirius»."],
  "truman-ev-light-explanation": ["Объяснение", "В английских субтитрах речь идёт об обломках самолёта. Зритель уже видел прожектор. Поверит ли он такому объяснению?"],
  "ff-ev-cover": ["Постоянный посетитель", "Брайан каждый день заказывает один и тот же сэндвич. В лавке его знают под чужой фамилией."],
  "ff-ev-team": ["Семья", "За прилавком работает Мия, сестра Доминика. В лавке Брайан знакомится и с людьми из его команды."],
  "ff-ev-race": ["Ставка", "На старт выходят четыре машины. Брайан ставит свой автомобиль. Во время заезда на экране появляется предупреждение о неисправности."],
};

export function projectParallel(slug: string) {
  if (!Object.hasOwn(trust, slug)) return;
  const item = trust[slug as keyof typeof trust];
  const pkg = requireFilmPackageBySlug(slug);
  const act = pkg.investigation?.acts.find((a) => a.spoilerLevel === "NONE");
  if (!act) return;
  const sources = projectFilmModules(pkg.modules, "NONE").flatMap((m) =>
    m.kind === "sources-method" ? m.sources : [],
  );
  // Only include reviewed, opening-safe sources attached to this particular
  // scene. Keep the outcome of the race out of both the shop and the exercise.
  function references(ids: readonly string[]) {
    const cited = new Set<string>();
    const notes = ids.map((id) => {
      const record = pkg.evidence?.find((e) => e.id === id && e.spoilerLevel === "NONE");
      if (!record || !pkg.scenes?.some((s) => s.id === record.sceneId && s.spoilerLevel === "NONE"))
        throw Error("Missing spoiler-free observation: " + id);
      record.sourceIds?.forEach((source) => cited.add(source));
      const [label, text] = details[id] ?? [record.label, record.readerText ?? record.observation];
      return { id, label, text };
    });
    const links = sources.filter(s => cited.has(s.id))
      .map(s => ({ id: s.id, label: readerSource(s, pkg.film), href: s.href }));
    return { notes, links };
  }
  return {
    ...("essay" in item
      ? {
          essay: { ...item.essay, ...references(["ff-ev-race"]) },
          prompts: item.prompts,
          comparison: item.comparison,
        }
      : {}),
    topic: "trust",
    illustration: item.illustration,
    subject: item.subject,
    dilemma: item.dilemma,
    loyaltyArt: item.loyaltyArt,
    sympathy: item.sympathy,
    care: item.care,
    instrument: item.instrument,
    pairTitle: item.pairTitle,
    heading: item.heading,
    readings: item.readings,
    ...references(item.evidence),
    director: pkg.film.director,
    dive: "/films/" + slug + "/dive?act=" + act.slug,
    provisional: pkg.research?.state === "SECONDARY_SOURCES",
  };
}
