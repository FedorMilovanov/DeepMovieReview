import Link from "next/link";
import styles from "./session.module.css";

export type SessionInvite = {
  href: string;
  number: string;
  title: string;
  line: string;
  note: string;
  /** The mark the invitation stands on. A session is anchored to a moment, not to a template. */
  timecode: string;
};

/**
 * A quiet stop inside the article, at the paragraph that describes the door.
 * It is a link, not a widget: the session is a separate instrument and the
 * reading keeps its own pace.
 */
export function SessionInvitation({ invite }: { invite: SessionInvite }) {
  return (
    <aside className={styles.invitation} aria-label={`${invite.number}: ${invite.title}`}>
      <p className={styles.invitationKicker}>{invite.number} · {invite.timecode}</p>
      <div className={styles.invitationBody}>
        <div>
          <h3>{invite.title}</h3>
          <p>{invite.line}</p>
        </div>
        <div className={styles.invitationAction}>
          <Link className={styles.invitationLink} href={invite.href}>
            Войти в сеанс <span aria-hidden="true">→</span>
          </Link>
          <small>{invite.note}</small>
        </div>
      </div>
    </aside>
  );
}
