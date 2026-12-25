"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronRight, List, Settings as Gear } from "lucide-react";

import { useAppData } from "./providers/app-providers";
import { Annual } from "./annual";
import { BadgeStack } from "./badge";
import { Calendar } from "./calendar";
import { DayCard } from "./day-card";
import { useToday } from "./hooks";
import { Settings } from "./settings";
import { SubscriptionList } from "./subscription-list";
import { billingDays, dateIn, dayOf, forecast as makeForecast, label, monthOf } from "@/lib/calendar";
import { cell, sheetHeight } from "@/lib/paper";
import { formatCurrency } from "@/lib/utils";

export function Dashboard() {
  const { data, fx, offline } = useAppData();
  const today = useToday();
  const current = monthOf(today);
  // Null follows the calendar, also when a new month begins.
  const [browsed, setBrowsed] = useState<number | null>(null);
  const month = browsed ?? current;
  const [byPrice, setByPrice] = useState(false);
  const [selected, setSelected] = useState<{ date: string; x: number; y: number } | null>(null);
  const [sheet, setSheet] = useState<"annual" | "list" | "settings" | null>(null);
  const book = useRef<HTMLDivElement>(null);
  const forecast = useMemo(() => makeForecast(data, fx.perEuro), [data, fx]);
  const { currency, plans } = forecast;

  const days = billingDays(plans, month);
  const pending = days.filter(day => month !== current || day.date >= today);
  const total = pending.reduce((sum, day) => sum + day.total, 0);
  const listed = byPrice ? [...pending].sort((a, b) => b.total - a.total) : pending;
  const selectedDay = selected && days.find(day => day.date === selected.date);

  useEffect(() => {
    // The bubble points to a fixed place on the screen.
    const close = () => setSelected(null);
    addEventListener("resize", close);
    return () => removeEventListener("resize", close);
  }, []);

  function select(date: string) {
    const element = book.current;
    if (!element) return;
    const place = cell(element.clientWidth, sheetHeight(month), month, dayOf(date));
    const top = element.getBoundingClientRect().top + place.y;
    if (top < 130 || top > innerHeight - 40) element.scrollIntoView({ block: "center", behavior: "instant" });
    const { left, top: y } = element.getBoundingClientRect();
    setSelected({ date, x: left + place.x, y: y + place.y });
  }

  return (
    <div className="app">
      <header className="top">
        <button type="button" aria-label="Heute" onClick={() => setBrowsed(null)}><CalendarDays size={23} /></button>
        <h1>Meine Abos</h1>
        <button type="button" aria-label="Alle Abos" onClick={() => setSheet("list")}><List size={24} /></button>
        <button type="button" aria-label="Einstellungen" onClick={() => setSheet("settings")}><Gear size={22} /></button>
      </header>
      <main>
        <section className="overview">
          <Total>{formatCurrency(total, currency)}</Total>
          <p>{month === current ? "Noch offen" : "Fällig"} im {label(dateIn(month, 1), "month")}</p>
          {offline && <p className="small" role="status">Keine Verbindung · zuletzt geladener Stand</p>}
          {forecast.converted && <p className="small">Umrechnung: {fx.note}</p>}
          {forecast.invalidDates > 0 && <p className="small">Ungültige Termine ausgeklammert: {forecast.invalidDates}</p>}
          <button type="button" className="pill" onClick={() => setSheet("annual")}>
            <strong>{formatCurrency(forecast.annual, currency)}</strong> <span className="quiet">pro Jahr</span>
            <ChevronRight size={14} strokeWidth={3} className="quiet" aria-hidden />
          </button>
        </section>
        <Calendar month={month} plans={plans} today={today} currency={currency} selected={selectedDay?.date} bookRef={book}
          onMonth={next => setBrowsed(next === current ? null : next)} onSelect={select} />
        <section className="upcoming">
          <div className="heading">
            <h2>{month < current ? "Abbuchungen" : "Demnächst"}</h2>
            <label className="pill">
              <span aria-hidden>{byPrice ? "Nach Betrag" : "Nach Datum"}</span>
              <ChevronDown size={14} strokeWidth={3} aria-hidden />
              <select aria-label="Sortierung" value={byPrice ? "price" : "date"} onChange={event => setByPrice(event.target.value === "price")}>
                <option value="date">Nach Datum</option>
                <option value="price">Nach Betrag</option>
              </select>
            </label>
          </div>
          {listed.length === 0 && <p className="empty">Keine weiteren Abbuchungen</p>}
          {listed.map(day => (
            <button key={day.date} type="button" className="payment" onClick={() => select(day.date)}>
              <BadgeStack plans={day.plans} size={33} />
              <span className="grow two">
                {day.plans.length === 1 ? day.plans[0].name : `${day.plans.length} Abos`}
                <small>{label(day.date, "weekday")}</small>
              </span>
              <span>{formatCurrency(day.total, currency)}</span>
            </button>
          ))}
          <button type="button" className="pill center" onClick={() => setSheet("list")}>Abos hinzufügen und bearbeiten</button>
        </section>
      </main>
      {selected && selectedDay && <DayCard key={selected.date} day={selectedDay} currency={currency} anchor={selected} onClose={() => setSelected(null)} />}
      {sheet === "annual" && <Annual forecast={forecast} onClose={() => setSheet(null)} />}
      {sheet === "list" && <SubscriptionList onClose={() => setSheet(null)} />}
      {sheet === "settings" && <Settings onClose={() => setSheet(null)} />}
    </div>
  );
}

/** Only the digits that change roll in. */
function Total({ children }: { children: string }) {
  return (
    <p className="total">
      <span className="hidden">{children}</span>
      <span aria-hidden>{[...children].map((char, index, all) => <i key={`${all.length - index}${char}`}>{char}</i>)}</span>
    </p>
  );
}
