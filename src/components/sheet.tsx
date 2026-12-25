"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

import { reducedMotion } from "./hooks";

const CloseSheet = createContext<() => void>(() => {});
/** Closes the surrounding sheet with its animation. */
export const useCloseSheet = () => useContext(CloseSheet);

/** A page that slides up from the bottom, or a centered window on large screens. */
export function Sheet({ title, leading, trailing, locked = false, onClose, children }: {
  title: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Unsaved changes: only an explicit button may close the sheet. */
  locked?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ y: number; time: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Not the first button, which would get a focus ring.
    element?.focus();
    return () => element?.close();
  }, []);

  // The on-screen keyboard covers the page instead of shrinking it, and the iPhone
  // moves the page out of place. The sheet ends above the keyboard instead.
  useEffect(() => {
    const element = dialog.current;
    const view = window.visualViewport;
    if (!element || !view) return;
    const top = window.scrollY;
    function fit() {
      if (!element || !view || view.scale > 1.01) return;
      const hidden = element.offsetTop + element.offsetHeight - view.height;
      const field = hidden > 120 && element.contains(document.activeElement) ? document.activeElement : null;
      element.style.setProperty("--keyboard", field ? `${hidden}px` : "0px");
      if (!field) return;
      window.scrollTo(0, top);
      field.scrollIntoView({ block: "nearest" });
    }
    view.addEventListener("resize", fit);
    return () => view.removeEventListener("resize", fit);
  }, []);

  function close() {
    if (reducedMotion()) onClose();
    else setClosing(true);
  }

  function release(event: React.PointerEvent) {
    if (!drag.current || !dialog.current) return;
    const distance = event.clientY - drag.current.y;
    const speed = distance / Math.max(1, event.timeStamp - drag.current.time);
    drag.current = null;
    if (!locked && (distance > 140 || (distance > 30 && speed > 0.5))) return close();
    dialog.current.style.translate = "";
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={closing ? "sheet closing" : "sheet"}
      aria-labelledby={titleId}
      onCancel={event => {
        if (event.target !== dialog.current) return;
        event.preventDefault();
        if (!locked) close();
      }}
      onClose={() => {
        // Browsers may skip onCancel when Escape is pressed again.
        if (dialog.current?.open !== false) return;
        if (locked) dialog.current.showModal();
        else onClose();
      }}
      onClick={event => { if (event.target === dialog.current && !locked) close(); }}
      onAnimationEnd={event => { if (closing && event.target === dialog.current) onClose(); }}
    >
      <CloseSheet value={close}>
        <div className="sheet-body">
          <header
            className="bar"
            onPointerDown={event => {
              if (event.pointerType === "mouse" || (event.target as Element).closest("button")) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { y: event.clientY, time: event.timeStamp };
            }}
            onPointerMove={event => {
              if (!drag.current || !dialog.current) return;
              const distance = Math.max(0, event.clientY - drag.current.y);
              dialog.current.style.translate = `0 ${locked ? distance / 6 : distance}px`;
            }}
            onPointerUp={release}
            onPointerCancel={release}
          >
            <div>{leading}</div>
            <h2 id={titleId}>{title}</h2>
            <div>{trailing}</div>
          </header>
          <div className="scroll">{children}</div>
        </div>
      </CloseSheet>
    </dialog>
  );
}

export function CloseButton({ children, disabled }: { children: string; disabled?: boolean }) {
  const close = useCloseSheet();
  return <button type="button" className="glass" disabled={disabled} onClick={close}>{children}</button>;
}

/** A titled card of rows, like a section of an iOS list. */
export function Group({ title, footer, children }: { title?: string; footer?: string; children: React.ReactNode }) {
  return (
    <section className="group">
      {title && <h3>{title}</h3>}
      <div className="rows">{children}</div>
      {footer && <p>{footer}</p>}
    </section>
  );
}
