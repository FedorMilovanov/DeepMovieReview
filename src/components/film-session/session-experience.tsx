"use client";

import { HashTarget } from "@/components/hash-target";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FilmSessionProjection, SessionWitnessId, SessionZoneId } from "@/lib/film-session";
import { SessionPlate } from "./session-plate";
import { SessionThreshold } from "./session-threshold";
import { SessionVantage } from "./session-vantage";
import styles from "./session.module.css";

type StoredState = {
  marked: string[];
  zones: Partial<Record<SessionWitnessId, SessionZoneId>>;
  question: string | null;
};

const EMPTY: StoredState = { marked: [], zones: {}, question: null };

function timecode(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

type Store = { snapshot: StoredState; listeners: Set<() => void> };
const stores = new Map<string, Store>();

function readStored(key: string): StoredState {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    return {
      marked: Array.isArray(parsed.marked) ? parsed.marked.filter((id): id is string => typeof id === "string") : [],
      zones: parsed.zones && typeof parsed.zones === "object" ? parsed.zones : {},
      question: typeof parsed.question === "string" ? parsed.question : null,
    };
  } catch {
    return EMPTY;
  }
}

function getStore(key: string): Store {
  const existing = stores.get(key);
  if (existing) return existing;
  const created: Store = { snapshot: readStored(key), listeners: new Set() };
  stores.set(key, created);
  return created;
}

function subscribeTo(key: string, listener: () => void) {
  const store = getStore(key);
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

/**
 * Session progress is an external store, not a mirror of React state: it is
 * read on the client only, written synchronously, and never part of the
 * server-rendered markup. `getServerSnapshot` keeps hydration deterministic.
 */
function writeStore(key: string, next: StoredState) {
  const store = getStore(key);
  store.snapshot = next;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* Private mode or a full quota: the session still works. */
  }
  store.listeners.forEach((listener) => listener());
}

export function SessionExperience({
  session,
  articleHref,
  backHref,
  skipHref,
  filmSlug,
  sectionLevels,
  nextSession,
}: {
  session: FilmSessionProjection;
  articleHref: string;
  backHref: string;
  skipHref: string;
  filmSlug: string;
  sectionLevels: Record<string, FilmSessionProjection["spoilerLevel"]>;
  nextSession?: { href: string; label: string; raisesTo?: string; ariaLabel?: string };
}) {
  const [activeMarker, setActiveMarker] = useState<string | null>(session.plate.markers[0]?.id ?? null);
  const masthead = useRef<HTMLHeadingElement>(null);
  // Progress belongs to this device and this spoiler level only: a different
  // level is a different instrument, so its answers are never transplanted.
  // The key carries the film, the session and the level. All three are needed:
  // the level keeps two readings of one session apart (the page promises this
  // in words — «прогресс остаётся на этом устройстве и не смешивается с другими
  // уровнями спойлеров»), and the film is not redundant with the session id.
  // Today `truman-session-01` happens to be unique across the whole registry,
  // but nothing enforces that: a second film defining `session-01` would inherit
  // the first film's marks, and the reader would open a session already finished.
  const storageKey = `dmr:session:${session.filmSlug}:${session.id}:${session.spoilerLevel}`;
  const subscribe = useCallback((listener: () => void) => subscribeTo(storageKey, listener), [storageKey]);
  const snapshot = useCallback(() => getStore(storageKey).snapshot, [storageKey]);
  const serverSnapshot = useCallback(() => EMPTY, []);
  const state = useSyncExternalStore(subscribe, snapshot, serverSnapshot);

  const mutate = useCallback(
    (updater: (previous: StoredState) => StoredState) => {
      writeStore(storageKey, updater(getStore(storageKey).snapshot));
    },
    [storageKey],
  );

  const toggleMarker = useCallback(
    (id: string) => {
      mutate((previous) => ({
        ...previous,
        marked: previous.marked.includes(id)
          ? previous.marked.filter((entry) => entry !== id)
          : [...previous.marked, id],
      }));
    },
    [mutate],
  );

  const assignZone = useCallback(
    (witness: SessionWitnessId, zone: SessionZoneId) => {
      mutate((previous) => ({ ...previous, zones: { ...previous.zones, [witness]: zone } }));
    },
    [mutate],
  );

  const clearZone = useCallback(
    (witness: SessionWitnessId) => {
      mutate((previous) => {
        const next = { ...previous.zones };
        delete next[witness];
        return { ...previous, zones: next };
      });
    },
    [mutate],
  );

  const selectQuestion = useCallback(
    (id: string) => {
      mutate((previous) => ({ ...previous, question: previous.question === id ? null : id }));
    },
    [mutate],
  );

  const reset = useCallback(() => {
    writeStore(storageKey, EMPTY);
    setActiveMarker(session.plate.markers[0]?.id ?? null);
    masthead.current?.focus({ preventScroll: true });
  }, [session.plate.markers, storageKey]);

  const selectedQuestion = useMemo(
    () => session.threshold.questions.find((question) => question.id === state.question),
    [session.threshold.questions, state.question],
  );
  const markedCount = state.marked.length;
  const zoneCount = Object.keys(state.zones).length;
  const zoneLabel = (id: SessionZoneId) => session.vantage.zones.find((zone) => zone.id === id)?.label ?? id;

  return (
    <div className={styles.session} id="session-top">
      {/* Without scripting the instrument is dead on arrival, so the reader is
          told at the door rather than at the foot of the page. */}
      <noscript>
        <p className={styles.noScript}>
          Инструмент сеанса работает только с JavaScript — без него полотна и
          отметки не двигаются. Разбор главы открыт и без него:{" "}
          <a href={articleHref}>читать в режиме чтения</a>.
        </p>
      </noscript>
      {/* A jump to #vantage or #threshold must hand the focus over, the same way
          the article does; the browser already scrolls this page correctly. */}
      <HashTarget />
      <div className={styles.topBar}>
        <nav className={styles.crumb} aria-label="Навигация по сеансу">
          <Link href={backHref}>{session.filmTitle}</Link>
          <span aria-hidden="true">/</span>
          <span>{session.number}</span>
        </nav>
        <Link className={styles.exitLink} href={articleHref}>
          К чтению <span aria-hidden="true">→</span>
        </Link>
      </div>

      <header className={styles.masthead}>
        <p className={styles.instrumentStrip}>
          {/* The masthead sits right above this line in the site header; the
              instrument strip names the instrument, not the publication, so a
              rename never has to find this file. */}
          <span>ОБСЕРВАТОРИЯ</span>
          <span>{session.number}</span>
          <span>{session.chapterLabel}</span>
          <span>{timecode(session.opening.timecodeSeconds)}</span>
        </p>
        <h1 ref={masthead} tabIndex={-1} className={styles.title}>
          {session.title}
        </h1>
        <p className={styles.standfirst}>{session.standfirst}</p>
        <div className={styles.openingLine}>
          <span>{session.opening.line}</span>
          <strong>{session.opening.question}</strong>
        </div>
        <nav className={styles.movements} aria-label="Ходы сеанса">
          <a href="#plate">01 · Наблюдение</a>
          <a href="#vantage">02 · Поле зрения</a>
          <a href="#threshold">03 · Цена</a>
          <a href="#protocol">Протокол</a>
        </nav>
        <p className={styles.durationLine}>
          Около десяти минут. Прогресс остаётся на этом устройстве и не смешивается с другими
          уровнями спойлеров.
        </p>
        <p className={styles.durationLine}>
          <Link className={styles.skipLink} href={skipHref}>
            Пропустить исследование — сразу к главе, которую разбирает сеанс →
          </Link>
        </p>
      </header>

      <SessionPlate
        plate={session.plate}
        marked={state.marked}
        active={activeMarker}
        onToggle={toggleMarker}
        onActivate={setActiveMarker}
      />

      <SessionVantage
        vantage={session.vantage}
        zones={state.zones}
        onAssign={assignZone}
        onClear={clearZone}
      />

      <SessionThreshold
        threshold={session.threshold}
        spoilerLevel={session.spoilerLevel}
        filmSlug={filmSlug}
        sectionLevels={sectionLevels}
        selected={state.question}
        onSelect={selectQuestion}
      />

      <section className={styles.movement} id="protocol" aria-labelledby="session-protocol-title">
        <header className={styles.movementHead}>
          <p className={styles.eyebrow}>Протокол</p>
          <h2 id="session-protocol-title">{session.protocol.title}</h2>
        </header>
        <div className={styles.protocolSheet}>
          <dl className={styles.protocolFields}>
            <div>
              <dt>Отмечено в кадре</dt>
              <dd>
                {markedCount} из {session.plate.markers.length}
              </dd>
            </div>
            <div>
              <dt>Расставлено свидетелей</dt>
              <dd>
                {zoneCount} из {session.vantage.witnesses.length}
              </dd>
            </div>
            <div>
              <dt>Выбранный вопрос</dt>
              <dd>{selectedQuestion ? selectedQuestion.title : "не выбран"}</dd>
            </div>
          </dl>
          <ul className={styles.protocolZones}>
            {session.vantage.witnesses.map((witness) => (
              <li key={witness.id}>
                <span>{witness.label}</span>
                <strong>{state.zones[witness.id] ? zoneLabel(state.zones[witness.id]!) : "—"}</strong>
              </li>
            ))}
          </ul>
          <p className={styles.caveat}>{session.protocol.readingCaveat}</p>
          <div className={styles.protocolActions}>
            <Link className={styles.primaryAction} href={articleHref}>
              {session.protocol.articleLabel}
            </Link>
            <button type="button" className={styles.secondaryAction} onClick={reset}>
              Начать сеанс заново
            </button>
            <button
              type="button"
              className={styles.printAction}
              onClick={() => window.print()}
            >
              Распечатать протокол
            </button>
          </div>
        </div>
        <aside className={styles.nextSession} aria-label={nextSession?.ariaLabel ?? "Следующий сеанс"}>
          <span>{nextSession ? nextSession.label : session.protocol.nextSession.label}</span>
          <p>{session.protocol.nextSession.text}</p>
          {nextSession ? <Link href={nextSession.href}>Перейти к сеансу →</Link> : null}
          {nextSession?.raisesTo ? (
            <small className={styles.nextSessionNote}>
              Ссылка поднимает уровень до «{nextSession.raisesTo}» — это ваш выбор, а не переход в пустоту.
            </small>
          ) : null}
        </aside>
      </section>
    </div>
  );
}
