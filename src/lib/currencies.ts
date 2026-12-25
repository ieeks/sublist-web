export const FALLBACK_RATES: Record<string, number> = {
  EUR: 1,
  USD: 1.0852,
  TRY: 52.9272,
  INR: 109.5025,
};

export interface FxRates {
  perEuro: Record<string, number>;
  note: string;
}
export const FALLBACK_FX: FxRates = { perEuro: FALLBACK_RATES, note: "Feste Ersatzkurse" };

const CACHE_KEY = "fx";
const TTL_MS = 24 * 60 * 60 * 1000;

function cachedRates(): (FxRates & { fetchedAt: number }) | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    return cached?.perEuro?.USD && cached.note && cached.fetchedAt ? cached : null;
  } catch {
    return null;
  }
}

/** The request carries no personal data. */
export async function fetchFxRates(): Promise<FxRates> {
  const cached = cachedRates();
  if (cached && Date.now() - cached.fetchedAt < TTL_MS) return cached;
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/EUR");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = (await response.json()) as { rates: Record<string, number>; time_last_update_unix: number };
    if (!json.rates.USD) throw new Error("Unvollständige Kurse");
    const day = new Intl.DateTimeFormat("de-AT", { dateStyle: "long" }).format(json.time_last_update_unix * 1000);
    const rates: FxRates = { perEuro: { ...json.rates, EUR: 1 }, note: `Kurse vom ${day}` };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...rates, fetchedAt: Date.now() })); } catch { /* No cache, no harm. */ }
    return rates;
  } catch {
    return cached ?? FALLBACK_FX;
  }
}

/** Convert amountCents in `currency` to EUR cents. */
export function toEurCents(
  amountCents: number,
  currency: string,
  rates: Record<string, number>,
): number {
  if (currency === "EUR") return amountCents;
  const rate = rates[currency] ?? FALLBACK_RATES[currency] ?? 1;
  return Math.round(amountCents / rate);
}

/** Convert amountCents from `from` to `to` currency (routing through EUR). */
export function convertCurrency(
  amountCents: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): number {
  if (from === to) return amountCents;
  const eur = toEurCents(amountCents, from, rates);
  if (to === "EUR") return eur;
  const toRate = rates[to] ?? FALLBACK_RATES[to] ?? 1;
  return Math.round(eur * toRate);
}
