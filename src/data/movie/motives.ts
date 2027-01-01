import type { Silhouette } from "@/lib/movie/silhouettes";

// Each face needs a specific observation. Neither is a transcript of the
// character's thoughts. Keep the two interpretations on the server until FULL.
export type Motive = {
  label: string;
  figure: Silhouette;
  reading: string;
  evidence: string[];
};
type Pair = { question: string; views: [Motive, Motive] };

export const motives: Record<string, Pair> = {
  "truman-ch-truman": {
    question: "Зачем Труман повторяет приветствие у двери?",
    views: [
      {
        label: "Привычка",
        figure: "sun",
        reading: "Одни и те же слова годами выручали Трумана у порога дома. Может быть, у последней двери ему особенно нужна эта маленькая привычка.",
        evidence: ["truman-ev-greeting", "truman-ev-exit"],
      },
      {
        label: "Прощание",
        figure: "door",
        reading: "У двери Труман уже знает о зрителях за пределами Сихейвена. Поклон превращает привычную шутку в прощание со зрителями передачи.",
        evidence: ["truman-ev-nocamera", "truman-ev-dialog", "truman-ev-exit"],
      },
    ],
  },
  "truman-ch-christof": {
    question: "Зачем Кристоф удерживает Трумана?",
    views: [
      {
        label: "Убежище",
        figure: "home",
        reading: "За пределами Сихейвена люди тоже лгут. Что, если Кристоф и правда думает, что построил для Трумана самый безопасный город на свете?",
        evidence: ["truman-ev-seahaven-design", "truman-ev-dialog"],
      },
      {
        label: "Власть",
        figure: "lock",
        reading: "Когда в аппаратной требуют остановить бурю, Кристоф напоминает, что Труман родился в прямом эфире. Почему он заговорил об эфире именно сейчас?",
        evidence: ["truman-ev-storm", "truman-ev-born-live"],
      },
    ],
  },
  "truman-ch-meryl": {
    question: "Почему Мэрил вдруг заговорила о какао?",
    views: [
      {
        label: "Работа",
        figure: "cup",
        reading: "Мэрил отлично помнит, как показать товар. Возможно, куда труднее ей понять, что сказать мужу, когда реклама кончится.",
        evidence: ["truman-ev-mococoa", "truman-ev-cocoa-subtitles"],
      },
      {
        label: "Страх",
        figure: "alarm",
        reading: "А если знакомые слова дают ей несколько секунд, чтобы собраться с мыслями? Позже мы увидим, что ей есть чего бояться. Но когда она испугалась?",
        evidence: ["truman-ev-meryl-held", "truman-ev-knife-call"],
      },
    ],
  },
  "truman-ch-marlon": {
    question: "Кого Марлон пытается успокоить?",
    views: [
      {
        label: "Друга",
        figure: "heart",
        reading: "Рядом с Труманом сидит человек, который помнит его ещё мальчишкой. Возможно, Марлон и сам хотел бы на минуту забыть, что их снимают.",
        evidence: ["truman-ev-marlon", "truman-ev-reunion"],
      },
      {
        label: "Студию",
        figure: "tower",
        reading: "Даже на мосту Марлон умеет повернуть банку пива этикеткой к камере. В его обещании заинтересованы и те, кому важно, чтобы назавтра Труман вернулся к обычной жизни.",
        evidence: ["truman-ev-beer", "truman-ev-marlon-retake"],
      },
    ],
  },
  "truman-ch-sylvia": {
    question: "Чего Сильвия добивается за эти несколько секунд?",
    views: [
      {
        label: "Близости",
        figure: "heart",
        reading: "Их сейчас разлучат. Может быть, ей особенно важно, чтобы Труман знал, что хотя бы эта встреча была настоящей.",
        evidence: ["truman-ev-sylvia", "truman-ev-fiji"],
      },
      {
        label: "Правды",
        figure: "horn",
        reading: "Даже если они никогда больше не увидятся, у Трумана останутся её слова. В следующий раз он сможет иначе взглянуть на странности своего города.",
        evidence: ["truman-ev-sylvia"],
      },
    ],
  },
  "truman-ch-mother": {
    question: "Зачем сейчас открывать альбом?",
    views: [
      {
        label: "Утешить",
        figure: "book",
        reading: "Мало кто помнит, как тебя звали дома, когда ты был маленьким. Иногда достаточно такой мелочи, чтобы почувствовать себя в безопасности.",
        evidence: ["truman-ev-album"],
      },
      {
        label: "Отвлечь",
        figure: "wave",
        reading: "Стоит перевернуть страницу, и у разговора уже другая тема. А кто решает, сколько времени задержаться на каждом воспоминании?",
        evidence: ["truman-ev-drowning", "truman-ev-album"],
      },
    ],
  },
  "ff-ch-dom": {
    question: "Что Доминик доверил Брайану в гараже?",
    views: [
      {
        label: "Память",
        figure: "wheel",
        reading: "Показать Брайану отцовскую машину — способ познакомить его с человеком, которого уже нельзя пригласить за стол.",
        evidence: ["ff-ev-charger", "ff-ev-bbq"],
      },
      {
        label: "Признание",
        figure: "wrench",
        reading: "Об избиении гонщика можно было и промолчать. Возможно, Доминику важно узнать, останется ли Брайан рядом, когда услышит и эту часть истории.",
        evidence: ["ff-ev-father"],
      },
    ],
  },
  "ff-ch-brian": {
    question: "Зачем Брайан протягивает ключи?",
    views: [
      {
        label: "Вернуть долг",
        figure: "key",
        reading: "Брайан обещал Доминику машину. Теперь у него есть шанс хотя бы в этом сдержать слово перед человеком, от которого он долго скрывал правду.",
        evidence: ["ff-ev-cover", "ff-ev-keys"],
      },
      {
        label: "Спасти друга",
        figure: "road",
        reading: "Машину можно вернуть и завтра. Только сегодня ключи дают Доминику ещё и возможность уехать до прибытия полиции.",
        evidence: ["ff-ev-reveal", "ff-ev-keys"],
      },
    ],
  },
  "ff-ch-mia": {
    question: "Что для Мии значит согласиться на свидание?",
    views: [
      {
        label: "Довериться",
        figure: "heart",
        reading: "Сколько раз Брайан заходил к ней в лавку? У Мии было время к нему присмотреться. Но и у него было время решить, что ей о себе рассказывать.",
        evidence: ["ff-ev-date", "ff-ev-cover", "ff-ev-team"],
      },
      {
        label: "Решить самой",
        figure: "door",
        reading: "Доминик готов заступиться за сестру. Только вот выбирать, с кем ей встречаться, она брату не поручала.",
        evidence: ["ff-ev-date", "ff-ev-heart"],
      },
    ],
  },
  "ff-ch-jesse": {
    question: "Почему он не отказывается от заезда?",
    views: [
      {
        label: "Уверенность",
        figure: "wheel",
        reading: "Джесси знает свою машину. Возможно, поэтому совет со стороны кажется ему лишним.",
        evidence: ["ff-ev-racewars"],
      },
      {
        label: "Самолюбие",
        figure: "crown",
        reading: "До старта ещё можно отступить. Но тогда все увидят, как знаток машин забирает своё слово обратно.",
        evidence: ["ff-ev-racewars"],
      },
    ],
  },
  "ff-ch-letty": {
    question: "Зачем Летти заговорила о богах машин?",
    views: [
      {
        label: "Шутка",
        figure: "quip",
        reading: "Летти может поддеть одного из своих именно потому, что сама так хорошо знает эту страсть к машинам.",
        evidence: ["ff-ev-letty", "ff-ev-grace"],
      },
      {
        label: "Замечание",
        figure: "ear",
        reading: "Джесси перечисляет детали двигателя, и молитва всё больше напоминает разговор в гараже. Возможно, Летти первой услышала, как это звучит со стороны.",
        evidence: ["ff-ev-grace"],
      },
    ],
  },
};
