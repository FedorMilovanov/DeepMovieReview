"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ConversationStage } from "@/components/movie/conversation-stage";

// Keep the three native disclosures, their original IDs and their contents
// usable independently of hydration, rendering capability or motion.
export function Conversation({ children }: { children: ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState(0);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const root = section.current!;
    const sync = () => {
      const active = [...root.querySelectorAll("details")].findIndex(item => item.open);
      setPose([1, 2, 4][active] ?? 0);
    };
    root.addEventListener("toggle", sync, true);
    const frame = requestAnimationFrame(sync);
    const observer = typeof IntersectionObserver === "function" ?
      new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "360px" }) : null;
    observer?.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("toggle", sync, true);
      observer?.disconnect();
    };
  }, []);
  return (
    <div className="conversationReading" ref={section}>
      <div className="conversationView">
        {near && <ConversationStage angle={pose} prop="monitor" />}
      </div>
      <p className="conversationHint">{pose ? "Сменить точку зрения" : "Выберите, с чьей стороны посмотреть"}</p>
      {children}
    </div>
  );
}
