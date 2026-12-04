import { useSyncExternalStore } from "react";

/** The kept start-screen design: "arch" (the owner's Gemini locked-off cover,
 * the main screen) or "depth" (the Kling caustic column). The choice is an
 * external preference persisted in localStorage and shared across tabs, read
 * through useSyncExternalStore so the server renders the default and the client
 * hydrates without a mismatch — the same pattern the experience-quality
 * provider uses for its own preferences. */
export type HeroScene = "arch" | "depth";

const KEY = "caustics-hero-scene";
const EVENT = "caustics-hero-scene-change";
let volatile: HeroScene = "arch";

function readScene(): HeroScene {
  if (typeof window === "undefined") return volatile;
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "arch" || stored === "depth") return stored;
  } catch {
    // Private mode: the current-page choice still works.
  }
  return volatile;
}

export function setHeroScene(next: HeroScene) {
  volatile = next;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    // Persistence unavailable; the in-memory choice still applies.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribeScene(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const handle = () => callback();
  window.addEventListener("storage", handle);
  window.addEventListener(EVENT, handle);
  return () => {
    window.removeEventListener("storage", handle);
    window.removeEventListener(EVENT, handle);
  };
}

export function useHeroScene(): HeroScene {
  return useSyncExternalStore(subscribeScene, readScene, () => "arch" as HeroScene);
}
