"use client";

import { useState } from "react";
import { studyHash, type StudyBookmark } from "@/lib/movie/bookmark";

/** Personal impressions and the spoiler permission belong to this session only. */
export function StudyLink({ place }: { place: StudyBookmark }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const hash = studyHash(place);
  async function copy() {
    const local = location.protocol === "file:";
    const link = local ? hash : new URL("/" + hash, location.origin).href;
    try {
      if (local || !navigator.clipboard) throw new Error("Manual bookmark");
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setManual(link);
    }
  }
  return (
    <div className="studyLink">
      <button type="button" onClick={copy} aria-live="polite">
        {copied ? "Ссылка скопирована" : "Ссылка на этот разбор"}
      </button>
      {manual && (
        <label>
          {manual.startsWith("#")
            ? "Закладка для этого файла. Добавьте её в конец адреса открытого HTML."
            : "Выделите и скопируйте адрес"}
          <input readOnly value={manual} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
