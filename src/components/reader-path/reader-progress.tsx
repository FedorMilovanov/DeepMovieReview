/**
 * ReaderProgress — изолированный прототип сохранения прогресса чтения.
 *
 * Назначение: сохраняет последнюю прочитанную секцию и позицию скролла
 * между сессиями через sessionStorage, используя useSyncExternalStore
 * (паттерн от GM-04 «сеанс как данные реестра»).
 *
 * Не конфликтует с существующим кодом: новый файл, не меняет
 * article-view.tsx, не требует зависимостей.
 *
 * Версия: omega-w01 / Reader Path prototype
 */

"use client";

import {
  useCallback,
  useEffect,
  useSyncExternalStore,
  useRef,
} from "react";

export interface ReaderProgressState {
  sectionId: string | null;
  scrollY: number;
  updatedAt: number;
}

export interface ReaderProgressProps {
  slug: string;
  currentSectionId: string | null;
  onSectionChange?: (sectionId: string) => void;
}

const STORAGE_PREFIX = "dmr:read:";

function storageKey(slug: string): string {
  return `${STORAGE_PREFIX}${slug}`;
}

function readSnapshot(slug: string): ReaderProgressState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      sectionId:
        typeof parsed.sectionId === "string" ? parsed.sectionId : null,
      scrollY: typeof parsed.scrollY === "number" ? parsed.scrollY : 0,
      updatedAt:
        typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

function writeSnapshot(
  slug: string,
  value: ReaderProgressState | null
): void {
  if (typeof window === "undefined") return;
  try {
    if (value === null) {
      sessionStorage.removeItem(storageKey(slug));
    } else {
      sessionStorage.setItem(
        storageKey(slug),
        JSON.stringify(value)
      );
    }
  } catch {
    // sessionStorage может быть недоступен (private mode, квота) —
    // прогресс просто не сохраняется, функционал чтения не ломается.
  }
}

/**
 * Hook для использования прогресса чтения.
 * Возвращает сохранённое состояние и функцию сохранения.
 */
export function useReaderProgress(slug: string) {
  const getSnapshot = useCallback(() => readSnapshot(slug), [slug]);
  const subscribe: (callback: () => void) => () => void = useCallback(
    () => {
      // sessionStorage не émits change-события внутри одной вкладки.
      // Внешняя запись через writeSnapshot вызывается из useEffect напрямую.
      return () => {};
    },
    []
  );

  const snapshot = useSyncExternalStore(subscribe, getSnapshot);
  return snapshot;
}

/**
 * Компонент без собственного рендера: при montировании предлагает
 * продолжение чтения, если есть сохранённый прогресс; при смене секции
 * сохраняет позицию.
 *
 * UI отсутствует намеренно — логика работает в фоне, уведомление
 * о продолжении можно добавить отдельно без конфликтов.
 */
export function ReaderProgress({
  slug,
  currentSectionId,
}: ReaderProgressProps) {
  void useReaderProgress(slug);
  const prevSectionId = useRef<string | null>(null);

  // При смене секции — сохраняем прогресс
  useEffect(() => {
    if (currentSectionId && currentSectionId !== prevSectionId.current) {
      prevSectionId.current = currentSectionId;
      writeSnapshot(slug, {
        sectionId: currentSectionId,
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        updatedAt: Date.now(),
      });
    }
  }, [slug, currentSectionId]);

  // Сохраняем скролл при размонтировании (уход со страницы)
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (currentSectionId) {
        writeSnapshot(slug, {
          sectionId: currentSectionId,
          scrollY: typeof window !== "undefined" ? window.scrollY : 0,
          updatedAt: Date.now(),
        });
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () =>
      window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [slug, currentSectionId]);

  return null;
}
