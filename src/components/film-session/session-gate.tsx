import Link from "next/link";
import type { SpoilerLevel } from "@/lib/spoilers";
import styles from "./session.module.css";

type GateSession = {
  number: string;
  chapterLabel: string;
  minSpoilerLevel: SpoilerLevel;
};

/**
 * The gate is server-rendered and carries no plate, no record and no question.
 * A reader who has not opened the level should not receive the instrument's
 * payload at all — a hidden panel is still a leak. For the same reason the gate
 * does not print the session's title or standfirst: at "без спойлеров" the
 * scene at 00:35:10 is not yet available anywhere on the site, and a teaser
 * that names it would be the same spoiler in a smaller typeface.
 */
export function SessionGate({
  session,
  levelLabel,
  requiredLabel,
  chapterClosed,
  unlockHref,
  backHref,
}: {
  session: GateSession;
  levelLabel: string;
  requiredLabel: string;
  chapterClosed: boolean;
  unlockHref: string;
  backHref: string;
}) {
  return (
    <main className={styles.gate} id="session-gate">
      <div className={styles.gateInner}>
        <p className={styles.eyebrow}>
          {session.number} · {session.chapterLabel}
        </p>
        <h1 className={styles.gateTitle}>{session.number}</h1>
        <p className={styles.gateStandfirst}>
          {chapterClosed
            ? `Сеанс работает с материалом главы: ${session.chapterLabel}. На уровне «${levelLabel}» эта глава закрыта — открыть сеанс здесь значит открыть и главу, и кадр.`
            : "Сеанс работает с одним кадром и вопросом, у которого нет удобного ответа."}
        </p>
        <div className={styles.gateRule} aria-hidden="true" />
        <p className={styles.gateNotice}>
          Уровень сеанса — «{requiredLabel}». До этого порога инструмент не показывает ни кадр, ни
          опоры: иначе предупреждение было бы только надписью. Выбор остаётся за вами.
        </p>
        <dl className={styles.gatePlan}>
          <div>
            <dt>01</dt>
            <dd>Один кадр и пять предметов в нём</dd>
          </div>
          <div>
            <dt>02</dt>
            <dd>Три свидетеля одного события</dd>
          </div>
          <div>
            <dt>03</dt>
            <dd>Один вопрос, у которого нет удобного ответа</dd>
          </div>
        </dl>
        <div className={styles.gateActions}>
          <Link className={styles.primaryAction} href={unlockHref}>
            {chapterClosed ? "Открыть главу и сеанс" : `Открыть сеанс: ${requiredLabel}`}
          </Link>
          <Link className={styles.secondaryAction} href={backHref}>
            Вернуться к разбору на уровне «{levelLabel}»
          </Link>
        </div>
        <p className={styles.gateFootnote}>
          Уровень спойлеров сохраняется в адресе страницы. Его можно изменить в любой момент.
        </p>
      </div>
    </main>
  );
}
