"use client";

import { useCallback, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { InvestigationData } from "@/lib/truman-investigation";
import { INVESTIGATION_STORAGE_KEY } from "@/lib/truman-investigation";
import { WitnessLedger } from "./witness-ledger";
import { LedgerFigure } from "./ledger-figure";
import { CrossExamination } from "./cross-examination";
import { TwoDossiers } from "./two-dossiers";
import { InvestigationFinale } from "./investigation-finale";

type DecisiveState = { id: string | null; correct: boolean };

const MOVEMENTS = [
  { href: "#m-witness", label: "I · Утро за стеклом" },
  { href: "#m-cross", label: "II · Допрос на свету" },
  { href: "#m-dossiers", label: "III · Две папки" },
  { href: "#m-threshold", label: "Порог" },
] as const;

const subscribe = () => () => {};
const getSnapshot = () => readStored();
const getServerSnapshot = () => null;
function readStored(): string | null {
  try {
    return window.localStorage.getItem(INVESTIGATION_STORAGE_KEY);
  } catch {
    return null;
  }
}
const formatSavedAt = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : null;

function parseCompletion(raw: string | null): { at?: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { done?: boolean; at?: string };
    return parsed?.done ? { at: parsed.at } : null;
  } catch {
    return null;
  }
}

export function InvestigationRoot({ data, stills = false }: { data: InvestigationData; stills?: boolean }) {
  const [decisive, setDecisive] = useState<DecisiveState>({ id: null, correct: false });
  // A bump re-reads the external store snapshot; no other consumer needs the value.
  const [, forceReread] = useReducer((value: number) => value + 1, 0);
  const [sessionCompletion, setSessionCompletion] = useState<{ at?: string } | null>(null);
  const [runId, setRunId] = useState(0);
  const finaleRef = useRef<HTMLElement>(null);

  // localStorage is an external store: read it via useSyncExternalStore so the
  // server render (unsaved) and the first client render cannot disagree.
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const storedCompletion = parseCompletion(stored);
  const completion = storedCompletion ?? sessionCompletion;
  const saved = completion !== null;
  const savedAt = completion ? formatSavedAt(completion.at) : null;

  const handleDecisive = useCallback((id: string | null, correct: boolean) => {
    setDecisive({ id, correct });
  }, []);

  const complete = useCallback(() => {
    const at = new Date().toISOString();
    try {
      window.localStorage.setItem(INVESTIGATION_STORAGE_KEY, JSON.stringify({ done: true, at }));
    } catch {
      // Storage may be unavailable (private mode, quota); completion shows for this session.
      setSessionCompletion({ at });
    }
    forceReread();
    finaleRef.current?.focus({ preventScroll: true });
    finaleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const restart = useCallback(() => {
    try {
      window.localStorage.removeItem(INVESTIGATION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSessionCompletion(null);
    setDecisive({ id: null, correct: false });
    setRunId((value) => value + 1);
    forceReread();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div className="investigation" key={runId}>
      <nav className="invProgress" aria-label="Ход исследования">
        {MOVEMENTS.map((movement) => (
          <a key={movement.href} href={movement.href}>{movement.label}</a>
        ))}
      </nav>

      <section className="invMovement sectionShell sectionRule" id="m-witness" aria-labelledby="inv-m1-title">
        <p className="invFigureKicker">Движение I · без спойлеров</p>
        <h2 id="inv-m1-title">Утро за стеклом</h2>
        <p className="invMovementLead">
          Первое утро героя — ровно то, что видит любой зритель, не читавший разборов.
          Слева — такты утра; справа — два прочтения одного и того же кадра.
          Ничто здесь не требует «правильного ответа»: здесь тренируется наблюдение.
        </p>
        <LedgerFigure />
        <WitnessLedger cards={data.cards} still={stills ? data.still : null} />
      </section>

      <section className="invMovement sectionShell sectionRule" id="m-cross" aria-labelledby="inv-m2-title">
        <p className="invFigureKicker">Движение II · без спойлеров</p>
        <h2 id="inv-m2-title">Допрос на свету</h2>
        <p className="invMovementLead">
          Половина силы этого фильма — в том, что он даёт виды сведений разного качества
          и не говорит вам об этом вслух. Проверьте каждое из шести: что видно, что сказано, что достроено.
        </p>
        <CrossExamination cards={data.cards} onDecisive={handleDecisive} />
      </section>

      <section className="invMovement sectionShell sectionRule" id="m-dossiers" aria-labelledby="inv-m3-title">
        <p className="invFigureKicker">Движение III · без спойлеров</p>
        <h2 id="inv-m3-title">Две папки одного утра</h2>
        <p className="invMovementLead">
          На столе — две версии этого дня: она может быть просто странным утром незнакомого человека —
          или первым шансом увидеть, как утро устроено. Разложите опоры так, как вам честно кажется.
        </p>
        <TwoDossiers cards={data.cards} />
      </section>

      <InvestigationFinale
        ref={finaleRef}
        ready={decisive.id !== null}
        saved={saved}
        savedAt={savedAt}
        decisiveCorrect={decisive.correct}
        onComplete={complete}
        onRestart={restart}
      />
    </div>
  );
}
