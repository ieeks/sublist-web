"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { useLogos } from "./badge";
import { reducedMotion, useDark } from "./hooks";
import { billingDays, dateIn, dayOf, label, monthOf, type Plan } from "@/lib/calendar";
import { cell, curlMargin, drawCurl, drawSheet, sheetHeight, type SheetColors, type SheetContent } from "@/lib/paper";
import { formatCurrency } from "@/lib/utils";

const DURATION = 780;

const pixelRatio = () => Math.min(3, window.devicePixelRatio || 1);

function prepare(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  const scale = pixelRatio();
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx?.scale(canvas.width / width, canvas.height / height);
  return ctx;
}

function paint(canvas: HTMLCanvasElement, width: number, height: number, content: SheetContent, colors: SheetColors) {
  const ctx = prepare(canvas, width, height);
  if (ctx) drawSheet(ctx, width, height, pixelRatio(), content, colors);
}

/** A wall calendar with ring binding. Months turn like paper, by arrow or by swiping sideways. */
export function Calendar({ month, plans, today, currency, selected, bookRef, onMonth, onSelect }: {
  month: number;
  plans: Plan[];
  today: string;
  currency: string;
  selected?: string;
  bookRef: React.RefObject<HTMLDivElement | null>;
  onMonth: (month: number) => void;
  onSelect: (date: string) => void;
}) {
  const base = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const reverse = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [width, setWidth] = useState(0);
  const [started, setTurn] = useState<{ from: number; to: number } | null>(null);
  // Any other change of the month ends the turn.
  const turn = started?.from === month ? started : null;
  const forward = turn !== null && turn.to > turn.from;
  const shown = turn && forward ? turn.to : month;
  const height = sheetHeight(month);
  const dark = useDark();
  const logos = useLogos(plans);
  const colors = useMemo<SheetColors>(() => dark
    ? { ink: "#fff", quiet: "rgb(235 235 245 / 0.6)", paper: "#1c1c1e", dark }
    : { ink: "#000", quiet: "rgb(60 60 67 / 0.64)", paper: "#fff", dark }, [dark]);

  useLayoutEffect(() => {
    const book = bookRef.current;
    if (!book) return;
    const observer = new ResizeObserver(() => setWidth(book.clientWidth));
    observer.observe(book);
    return () => observer.disconnect();
  }, [bookRef]);

  useLayoutEffect(() => {
    if (base.current && width) paint(base.current, width, height, { month: shown, plans, today, selected }, colors);
  }, [width, height, shown, plans, today, selected, colors, logos]);

  useLayoutEffect(() => {
    if (!turn || !front.current || !width) return;
    // The moving sheet is painted once and only bent in every frame.
    const page = document.createElement("canvas");
    paint(page, width, height, { month: Math.min(turn.from, turn.to), plans, today }, colors);
    const top = curlMargin.top(height);
    const ctx = prepare(front.current, width + 2 * curlMargin.side, height + top + curlMargin.bottom);
    if (!ctx) return;
    let request = 0;
    let begin: number | undefined;
    const bend = (progress: number) => {
      const back = drawCurl(ctx, page, width, height, forward ? progress : 1 - progress);
      const style = reverse.current?.style;
      if (!style) return;
      const radius = Math.min(18, back.rise / 3);
      style.opacity = String(Math.min(1, back.rise / 12));
      style.height = `${back.rise}px`;
      style.inset = `${back.top}px ${-back.overhang}px auto`;
      style.borderRadius = `${radius}px ${radius}px 4px 4px`;
      style.transform = `rotate(${back.angle}rad)`;
    };
    const frame = (now: number) => {
      begin ??= now;
      const progress = Math.min(1, (now - begin) / DURATION);
      bend(progress);
      if (progress < 1) request = requestAnimationFrame(frame);
      else { onMonth(turn.to); setTurn(null); }
    };
    bend(0);
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
    // A logo or theme that changes within the 0.8 seconds does not restart the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  function move(step: number) {
    if (turn) return;
    if (reducedMotion()) onMonth(month + step);
    else setTurn({ from: month, to: month + step });
  }

  return (
    <div
      ref={bookRef}
      className="book"
      style={{ height }}
      onPointerDown={event => { swipe.current = { x: event.clientX, y: event.clientY }; swiped.current = false; }}
      onPointerCancel={() => { swipe.current = null; }}
      onPointerUp={event => {
        if (!swipe.current) return;
        const x = event.clientX - swipe.current.x, y = event.clientY - swipe.current.y;
        swipe.current = null;
        if (Math.abs(x) <= 45 || Math.abs(x) <= Math.abs(y) * 1.3) return;
        swiped.current = true;
        move(x < 0 ? 1 : -1);
      }}
      onClickCapture={event => { if (swiped.current) event.stopPropagation(); swiped.current = false; }}
    >
      {[8, 5, 2].map(depth => <div key={depth} className="leaf" style={{ inset: `${depth}px ${depth * 0.45}px ${-depth}px` }} />)}
      <canvas ref={base} aria-hidden />
      {turn && (
        <canvas ref={front} aria-hidden style={{
          left: -curlMargin.side, top: -curlMargin.top(height),
          width: width + 2 * curlMargin.side, height: height + curlMargin.top(height) + curlMargin.bottom,
        }} />
      )}
      <div className="rings" aria-hidden>{Array.from({ length: 12 }, (_, index) => <i key={index} />)}</div>
      {turn && <div ref={reverse} className="reverse" aria-hidden />}
      <h2 className="hidden" aria-live="polite">{label(dateIn(month, 1), "month")} {label(dateIn(month, 1), "year")}</h2>
      <button type="button" className="page-arrow" style={{ right: 47 }} aria-label="Vormonat" onClick={() => move(-1)} />
      <button type="button" className="page-arrow" style={{ right: 3 }} aria-label="Folgemonat" onClick={() => move(1)} />
      {monthOf(today) === month && <span className="hidden">Heute, {label(today, "weekday")}</span>}
      {width > 0 && !turn && billingDays(plans, month).map(day => {
        const { x, y, columnWidth, rowHeight } = cell(width, height, month, dayOf(day.date));
        return (
          <button
            key={day.date}
            type="button"
            className="day-button"
            style={{ left: x - columnWidth / 2, top: y - rowHeight / 2, width: columnWidth, height: rowHeight }}
            aria-label={`${day.date === today ? "Heute, " : ""}${label(day.date, "weekday")}, ${day.plans.map(plan => plan.name).join(", ")}, ${formatCurrency(day.total, currency)}`}
            onClick={() => onSelect(day.date)}
          />
        );
      })}
    </div>
  );
}
