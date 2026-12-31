import { requireFilmPackageBySlug } from "@/data/film-registry";

// Editorial prompts are paired deliberately. A new film does not silently
// inherit the previous film's argument, staging, or publishing permissions.
const race = {
  title: "За кого мы болеем?",
  lead: "У Брайана нет денег на ставку. Он предлагает собственную машину. Теперь мы можем следить за одной и той же гонкой с двух мест.",
  views: [
    {
      label: "За рулём",
      heading: "Сколько ему осталось?",
      text: "У Брайана есть соперник и есть предел прочности мотора. Стоит принять его цель, и любой признак опасности превращается в спортивный вопрос. Выдержит ли машина ещё несколько секунд?",
    },
    {
      label: "У обочины",
      heading: "А кто согласился рисковать?",
      text: "Представьте на этой улице человека, который просто едет домой. Для него ловкость гонщика важна совсем по другой причине. Он надеется, что тот успеет затормозить. Это мысленный опыт. Мы не утверждаем, что фильм показывает такого прохожего.",
    },
  ],
  conclusion:
    "Ставку Брайан сделал сам. Но кто разрешил ему ставить на кон чужую безопасность? В этом и кроется ловушка для зрителя. Можно восхищаться мастерством водителя и на минуту забыть, что право рисковать за другого из этого мастерства не следует.",
};

const trust = {
  "the-truman-show": {
    instrument: "camera",
    subject: "Право на правду",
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
    subject: "Риск и верность",
    essay: race,
    prompts: [
      "Брайан ставит на кон свою машину. Почему нам так хочется, чтобы он выиграл уличную гонку?",
      "Стрелка у красной черты. Мы следим за оборотами. А кто сейчас думает о людях на дороге?",
    ],
    heading: "Заказ без корок",
    evidence: ["ff-ev-cover", "ff-ev-race"],
    readings: [
      "Брайан снова заходит в лавку Торетто за сэндвичем с тунцом. Каждый день он просит срезать корки. С такого пустяка легко начинается знакомство.",
      "Мия узнаёт посетителя. Мы знаем о нём ещё кое-что. Он полицейский и представился чужим именем. Для него этот разговор ещё и часть работы.",
      "Что именно Мия вправе узнать о Брайане? Можно ли оберегать тайну расследования, когда другой человек начинает доверять тебе как другу?",
    ],
  },
} as const;

export function projectParallel(slug: string) {
  if (!Object.hasOwn(trust, slug)) return;
  const item = trust[slug as keyof typeof trust];
  const pkg = requireFilmPackageBySlug(slug);
  const act = pkg.investigation?.acts.find((a) => a.spoilerLevel === "NONE");
  if (!act) return;
  const notes = item.evidence.map((id) => {
    const record = pkg.evidence?.find((e) => e.id === id && e.spoilerLevel === "NONE");
    if (!record || !pkg.scenes?.some((s) => s.id === record.sceneId && s.spoilerLevel === "NONE"))
      throw Error("Missing spoiler-free observation: " + id);
    return { id, label: record.label, text: record.observation };
  });
  return {
    ...("essay" in item ? { essay: item.essay, prompts: item.prompts } : {}),
    topic: "trust",
    subject: item.subject,
    instrument: item.instrument,
    heading: item.heading,
    readings: item.readings,
    notes,
    director: pkg.film.director,
    dive: "/films/" + slug + "/dive?act=" + act.slug,
    provisional: pkg.research?.state === "SECONDARY_SOURCES",
  };
}
