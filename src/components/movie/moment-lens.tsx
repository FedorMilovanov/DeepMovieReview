"use client";

import { useState } from "react";
import type { PeopleStudy } from "@/data/movie/people";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";

type Lens = NonNullable<NonNullable<PeopleStudy["moments"]>[number]["lens"]>;

// The monitor is editorial furniture. The still remains a single, uncropped
// photograph. Nothing here reconstructs a second camera angle or the audio.
export function MomentLens({ lens, revealed, onChange }: {
  lens: Lens;
  revealed: boolean;
  onChange: () => void;
}) {
  const { reducedMotion, ambientMedia } = useExperienceQuality();
  const [failed, setFailed] = useState(false);
  const photo = lens.kind === "monitor" && !failed ? lens.still : undefined;
  const label = lens.kind === "subtitle" ? "Строка субтитров" : photo ? "Кадр" : "Описание кадра";
  return (
    <figure className="momentLens" data-reveal={revealed} data-motion={!reducedMotion && ambientMedia}>
      {lens.kind === "monitor" ? (
        <div className="boothWindow">
          <div className="boothMonitor">
            <div className="boothGlass">
              {photo ? (
                <picture><img src={photo.src} alt={photo.alt} onError={() => setFailed(true)} /></picture>
              ) : <p>Труман обнимает отца у перил моста.</p>}
            </div>
            <div className="boothKeys" aria-hidden="true"><i /><i /><i /><b /></div>
          </div>
        </div>
      ) : (
        <div className="pledgeWindow">
          <div className="pledgeCopy" aria-hidden="true"><span>Обещание повторяется</span></div>
          <div className="pledgeLine"><p>«{lens.excerpt}»</p></div>
        </div>
      )}
      <figcaption>
        <button type="button" aria-expanded={revealed} onClick={onChange}>
          {revealed ? lens.kind === "monitor" ? "Вернуться на мост" : "К первой строке" : lens.action}
          <span aria-hidden="true">{revealed ? "↶" : "↗"}</span>
        </button>
        <div aria-live="polite" aria-atomic="true">
          <span>{label} · {lens.kind === "monitor" && "около "}{lens.time}</span>
          <p>{revealed ? lens.after : lens.before}</p>
        </div>
        {lens.kind === "monitor" && revealed && (
          <small>{photo ? "Рисунок монитора с тем же кадром моста." : "Рисунок монитора."}</small>
        )}
        {photo && <small>{photo.credit}</small>}
      </figcaption>
    </figure>
  );
}
