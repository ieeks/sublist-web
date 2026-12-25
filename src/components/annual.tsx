"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { useAppData } from "./providers/app-providers";
import { Badge } from "./badge";
import { CloseButton, Group, Sheet } from "./sheet";
import type { Forecast } from "@/lib/calendar";
import { formatCurrency } from "@/lib/utils";

const COLORS = 10;
const RADIUS = 88;
const LENGTH = 2 * Math.PI * RADIUS;

export function Annual({ forecast, onClose }: { forecast: Forecast; onClose: () => void }) {
  const { fx } = useAppData();
  const [chosen, setChosen] = useState<string | null>(null);
  const { plans, currency } = forecast;
  // The stored colors are too close to each other: three of five are blue or violet.
  const categories = [...new Map(plans.map(plan => [plan.categoryId, plan.category]))]
    .sort(([, a], [, b]) => a.localeCompare(b, "de"))
    .map(([id, name], index) => ({
      id, name, color: `var(--chart-${index % COLORS})`,
      cents: plans.filter(plan => plan.categoryId === id).reduce((sum, plan) => sum + plan.annual, 0),
    }));
  const slices = categories.filter(category => category.cents > 0).map((category, index, all) => ({
    ...category,
    length: category.cents / forecast.annual * LENGTH,
    offset: all.slice(0, index).reduce((sum, { cents }) => sum + cents, 0) / forecast.annual * LENGTH,
  }));
  const gap = slices.length > 1 ? 2 : 0;

  return (
    <Sheet title="Jahresprognose" trailing={<CloseButton>Fertig</CloseButton>} onClose={onClose}>
      <Group>
        <div className="donut">
          <svg viewBox="0 0 200 200" aria-hidden>
            {slices.map(({ id, color, length, offset }) => (
              <circle key={id} cx="100" cy="100" r={RADIUS} fill="none" strokeWidth="24" transform="rotate(-90 100 100)"
                style={{ stroke: color, opacity: chosen === null || chosen === id ? 1 : 0.25 }}
                strokeDasharray={`${Math.max(0.5, length - gap)} ${LENGTH}`} strokeDashoffset={-offset - gap / 2} />
            ))}
          </svg>
          <p><strong>{formatCurrency(forecast.annual, currency)}</strong>Ø {formatCurrency(forecast.monthly, currency)} / Monat</p>
        </div>
        {forecast.converted && <p className="note">{fx.note} · Der Monatswert wird je Abo gerundet. Die Jahresprognose zählt vollständige Zahlungen.</p>}
      </Group>
      {categories.length > 0 && (
        <Group title="Kategorien">
          {categories.map(({ id, name, color, cents }) => (
            <button key={id} type="button" className="row inset-dot" aria-pressed={chosen === id} onClick={() => setChosen(chosen === id ? null : id)}>
              <i className="dot" style={{ background: color }} />
              <span className="grow">{name}{chosen === id && <Check size={18} aria-hidden />}</span>
              <span>{formatCurrency(cents, currency)}</span>
            </button>
          ))}
        </Group>
      )}
      {plans.length > 0 && (
        <Group title="Pro Jahr">
          {plans.filter(plan => chosen === null || plan.categoryId === chosen).map(plan => (
            <div key={plan.id} className="row inset-badge">
              <Badge logoKey={plan.logoKey} name={plan.name} />
              <span className="grow">{plan.name}</span>
              <span>{formatCurrency(plan.annual, currency)}</span>
            </div>
          ))}
        </Group>
      )}
    </Sheet>
  );
}
