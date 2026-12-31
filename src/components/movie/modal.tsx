import { useLayoutEffect, useRef, type KeyboardEventHandler, type ReactNode } from "react";
import { I } from "./icons";

// In-memory only. Store positions and open notes, never the reader's text.
export type Bookmark = { top: number; open: number[]; long: boolean };
export function Modal({
  label,
  close,
  children,
  toolbar,
  onKeyDown,
  variant,
  mark,
  remember,
}: {
  label: string;
  close: () => void;
  children: ReactNode;
  toolbar?: ReactNode;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
  variant: string;
  mark?: Bookmark;
  remember?: (mark: Bookmark) => void;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = element.current!;
    const prior = document.activeElement;
    dialog.showModal();
    if (variant === "index") {
      const current = dialog.querySelector<HTMLElement>(".contents [aria-current=step]");
      if (current) {
        const row = current.getBoundingClientRect();
        const bounds = dialog.getBoundingClientRect();
        const edge = dialog.querySelector(".panelHead")?.getBoundingClientRect().bottom ?? bounds.top;
        if (row.top < edge || row.bottom > bounds.bottom)
          dialog.scrollTop += row.top + row.height / 2 - (edge + bounds.bottom) / 2;
        current.focus({ preventScroll: true });
      }
    }
    if (mark) {
      dialog.querySelectorAll("details").forEach((detail, i) => {
        detail.open = mark.open.includes(i);
      });
      dialog.scrollTop = mark.top;
    }
    return () => {
      dialog.close();
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true });
    };
  }, [mark, variant]);
  const dismiss = () => {
    const dialog = element.current;
    if (dialog && remember) {
      const open = Array.from(dialog.querySelectorAll("details")).flatMap((detail, i) =>
        detail.open ? [i] : [],
      );
      remember({ top: dialog.scrollTop, open, long: dialog.querySelector("[data-length=full]") !== null });
    }
    close();
  };
  return (
    <dialog
      ref={element}
      className={"panel " + variant}
      aria-label={label}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="paper">
        <div className="panelHead">
          {toolbar ?? <p>{label}</p>}
          <button className="icon" aria-label="Закрыть" onClick={dismiss}>
            <I name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
