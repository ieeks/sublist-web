import { convertCurrency } from "./currencies";
import { subscriptionDateError } from "./validation";
import { cycleMonths, toMonthlyAmount } from "./utils";
import type { AppData } from "./types";

// Days are yyyy-MM-dd strings, months count from year 0. Neither depends on a time zone.

/** An active subscription with its amount in the display currency. */
export interface Plan {
  id: string;
  name: string;
  logoKey: string;
  categoryId: string;
  category: string;
  cents: number;
  /** Whole payments per year, not the rounded monthly average times twelve. */
  annual: number;
  originalCents: number;
  originalCurrency: string;
  startDate: string;
  months: number;
}

export interface Forecast {
  plans: Plan[];
  currency: string;
  monthly: number;
  annual: number;
  invalidDates: number;
  converted: boolean;
}

export interface BillingDay {
  date: string;
  plans: Plan[];
  total: number;
}

export function forecast(data: AppData, rates: Record<string, number>): Forecast {
  const currency = data.settings.defaultCurrency;
  const names = new Map(data.categories.map(category => [category.id, category.name]));
  const active = data.subscriptions.filter(sub => sub.status === "active");
  const valid = active.filter(sub => !subscriptionDateError(sub));
  const plans = valid.map(sub => {
    const months = cycleMonths[sub.billingCycle];
    const cents = convertCurrency(sub.amountCents, sub.currency, currency, rates);
    return {
      id: sub.id, name: sub.name, logoKey: sub.logoKey, categoryId: sub.categoryId,
      category: names.get(sub.categoryId) ?? sub.categoryId, cents, annual: cents * (12 / months),
      originalCents: sub.amountCents, originalCurrency: sub.currency, startDate: sub.startDate, months,
    };
  });
  return {
    plans, currency,
    monthly: valid.reduce((sum, sub) => sum
      + convertCurrency(toMonthlyAmount(sub.amountCents, sub.billingCycle), sub.currency, currency, rates), 0),
    annual: plans.reduce((sum, plan) => sum + plan.annual, 0),
    invalidDates: active.length - valid.length,
    converted: plans.some(plan => plan.originalCurrency !== currency),
  };
}

export const monthOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
export const dayOf = (date: string) => Number(date.slice(8, 10));

function utc(month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(Math.floor(month / 12), month % 12, day);
  return date;
}

export const daysIn = (month: number) => utc(month + 1, 0).getUTCDate();
export const dateIn = (month: number, day: number) => utc(month, day).toISOString().slice(0, 10);
/** Empty cells before the 1st, weeks start on Monday. */
export const leadingDays = (month: number) => (utc(month, 1).getUTCDay() + 6) % 7;
export const rowsIn = (month: number) => Math.ceil((leadingDays(month) + daysIn(month)) / 7);

/** Always counts from the start date, so the 31st returns after a short month. */
export function dueDay(plan: Pick<Plan, "startDate" | "months">, month: number): number | null {
  const elapsed = month - monthOf(plan.startDate);
  if (elapsed < 0 || elapsed % plan.months !== 0) return null;
  return Math.min(dayOf(plan.startDate), daysIn(month));
}

export function billingDays(plans: Plan[], month: number): BillingDay[] {
  const days = new Map<number, Plan[]>();
  for (const plan of plans) {
    const day = dueDay(plan, month);
    if (day) days.set(day, [...(days.get(day) ?? []), plan]);
  }
  return [...days].sort(([a], [b]) => a - b).map(([day, due]) => ({
    date: dateIn(month, day), plans: due, total: due.reduce((sum, plan) => sum + plan.cents, 0),
  }));
}

const formats = {
  month: { month: "long" }, year: { year: "numeric" }, day: { day: "numeric", month: "long" },
  weekday: { weekday: "long", day: "numeric", month: "long" }, short: { day: "numeric", month: "short", year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export function label(date: string, format: keyof typeof formats): string {
  const day = utc(monthOf(date), dayOf(date));
  if (Number.isNaN(day.getTime())) return date;
  return new Intl.DateTimeFormat("de-AT", { ...formats[format], timeZone: "UTC" }).format(day);
}
