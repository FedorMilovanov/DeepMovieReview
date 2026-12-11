/**
 * Reader Path — изолированный прототип навигационного моста
 * «главная → статья → прогресс чтения».
 *
 * Компоненты:
 * - ReaderEntryCTA — primary CTA на главной, прямой вход в статью
 * - SpoilerThreshold — порог спойлеров с кнопкой «Читать всё, включая финал»
 * - ReaderProgress — сохранение прогресса чтения через sessionStorage
 *
 * Не конфликтует с существующим кодом: новые файлы, не меняют
 * page.tsx / article-view.tsx, не требуют новых зависимостей.
 *
 * Версия: omega-w01 / Reader Path prototype
 */

export { ReaderEntryCTA, type ReaderEntryCTAProps } from "./reader-entry-cta";
export {
  SpoilerThreshold,
  type SpoilerThresholdProps,
  type SpoilerSection,
  SPOILER_LABELS,
} from "./spoiler-threshold";
export {
  ReaderProgress,
  useReaderProgress,
  type ReaderProgressProps,
  type ReaderProgressState,
} from "./reader-progress";
