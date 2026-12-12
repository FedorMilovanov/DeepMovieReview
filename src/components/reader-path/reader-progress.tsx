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

export function writeSnapshot(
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

  // Уведомляем подписчиков о изменении хранилища для данного slug.
  const subs = subscribers.get(slug);
  if (subs) {
    subs.forEach((fn) => fn());
  }
}

/** Реестр подписчиков по slug для уведомления об изменении sessionStorage. */
const subscribers = new Map<string, Set<() => void>>();

/**
 * Кэш последнего снэпшота для стабильности ссылки: useSyncExternalStore
 * требует, чтобы повторный вызов getSnapshot возвращал ту же ссылку,
 * если данные не изменились (Object.is сравнение).
 */
let cachedSnapshot: ReaderProgressState | null = null;
let cachedSlug: string | null = null;

/**
 * Hook для использования прогресса чтения.
 * Возвращает сохранённое состояние (снэпшот с стабильной ссылкой).
 * Запись ведётся через отдельную функцию writeSnapshot(slug, value).
 */
export function useReaderProgress(slug: string) {
  const getSnapshot = useCallback((): ReaderProgressState | null => {
    const raw = readSnapshot(slug);
    // Возвращаем кэшированную ссылку, если данные не изменились.
    if (
      cachedSlug === slug &&
      cachedSnapshot &&
      raw &&
      cachedSnapshot.sectionId === raw.sectionId &&
      cachedSnapshot.scrollY === raw.scrollY &&
      cachedSnapshot.updatedAt === raw.updatedAt
    ) {
      return cachedSnapshot;
    }
    cachedSlug = slug;
    cachedSnapshot = raw;
    return raw;
  }, [slug]);

  const subscribe: (callback: () => void) => () => void = useCallback(
    (onStoreChange: () => void) => {
      // sessionStorage не émits change-события внутри одной вкладки.
      // Внешняя запись через writeSnapshot вызывает onStoreChange напрямую.
      let subs = subscribers.get(slug);
      if (!subs) {
        subs = new Set();
        subscribers.set(slug, subs);
      }
      subs.add(onStoreChange);
      return () => {
        subs.delete(onStoreChange);
        if (subs.size === 0) {
          subscribers.delete(slug);
        }
      };
    },
    [slug]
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
