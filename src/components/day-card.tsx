"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Badge } from "./badge";
import { reducedMotion } from "./hooks";
import { dayOf, label, type BillingDay } from "@/lib/calendar";
import { formatCurrency } from "@/lib/utils";

const GAP = 25;
const MARGIN = 10;

/** The payments of one day, in a bubble that grows out of the date in the calendar. */
export function DayCard({ day, currency, anchor, onClose }: {
  day: BillingDay;
  currency: string;
  /** Center of the date in the viewport. */
  anchor: { x: number; y: number };
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number; content: number } | null>(null);
  const [closing, setClosing] = useState(false);

  const screen = viewport?.width ?? 390;
  const nearSide = Math.min(anchor.x, screen - anchor.x) < 80;
  const width = Math.min(screen - (nearSide ? 24 : 70), 410);
  const screenHeight = viewport?.height ?? 0;
  const measured = viewport?.content ?? 0;
  const above = Math.max(0, anchor.y - MARGIN - GAP);
  const below = Math.max(0, screenHeight - MARGIN - anchor.y - GAP);
  const downward = below > above && (measured > above || anchor.y < screenHeight * 0.46);
  const height = Math.min(downward ? below : above, measured);
  // Keep the full pointer within the card, including the first and last column.
  const left = Math.min(anchor.x - 42, Math.max(anchor.x + 42 - width, (screen - width) / 2));

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Not the first button, which would get a focus ring.
    element?.focus();
    return () => element?.close();
  }, []);

  useLayoutEffect(() => {
    // The width only depends on the first two values, so the second pass measures the final height.
    if (content.current) setViewport({ width: innerWidth, height: innerHeight, content: content.current.offsetHeight });
  }, [width]);

  function close() {
    if (reducedMotion()) onClose();
    else setClosing(true);
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`day ${closing ? "closing" : viewport ? "open" : ""}`}
      aria-label={label(day.date, "weekday")}
      onCancel={event => { event.preventDefault(); close(); }}
      onClose={() => { if (dialog.current?.open === false) onClose(); }}
      onAnimationEnd={event => { if (closing && event.target === dialog.current) onClose(); }}
    >
      <div className="dim" onClick={close} />
      <div className="bubble">
        <div className="card" style={{
          left, width, height, top: downward ? anchor.y + GAP : anchor.y - GAP - height,
          transformOrigin: `${anchor.x - left}px ${downward ? "0" : "100%"}`,
        }}>
          <div ref={content} style={{ width }}>
            <h3><span>{label(day.date, "day")}</span><span>{formatCurrency(day.total, currency)}</span></h3>
            <ul>
              {day.plans.map(plan => (
                <li key={plan.id}>
                  <Badge logoKey={plan.logoKey} name={plan.name} size={30} />
                  <span>{plan.name}</span>
                  <span>{formatCurrency(plan.originalCents, plan.originalCurrency)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <svg className="neck" width="82" height="31" viewBox="0 0 82 31" aria-hidden style={{
          left: anchor.x - 41, top: downward ? anchor.y : anchor.y - 31, transform: downward ? "scaleY(-1)" : undefined,
        }}>
          <path d="M0 0C18 0 19 8 19 31H63C63 8 64 0 82 0Z" />
        </svg>
        <button type="button" className="anchor" aria-label="Schließen" onClick={close} style={{ left: anchor.x - 22.5, top: anchor.y - 22.5 }}>
          <span>{dayOf(day.date)}</span>
        </button>
      </div>
    </dialog>
  );
}
