import { useRef, useSyncExternalStore, type RefObject } from "react";

/**
 * "Is this element close to the viewport?" as an external store.
 *
 * Two plates on the site ask the same question before they load a video: the
 * cover and the threshold on the film index. The answer has to come from
 * `useSyncExternalStore` rather than an effect writing state, because the server
 * renders "not visible" and a state write from an effect would flash on
 * hydration — that is why this lives in one place instead of being copied.
 */
const MARGIN = "200px 0px";

const hasObserver = typeof IntersectionObserver !== "undefined";

export function useNearViewport(ref: RefObject<HTMLElement | null>): boolean {
  const visible = useRef(false);

  return useSyncExternalStore(
    (notify) => {
      const element = ref.current;
      if (!element || !hasObserver) return () => {};
      const observer = new IntersectionObserver(
        (entries) => {
          visible.current = entries.some((entry) => entry.isIntersecting);
          notify();
        },
        { rootMargin: MARGIN },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
    () => (hasObserver ? visible.current : true),
    () => false,
  );
}
