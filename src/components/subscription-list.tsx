"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { useAppData } from "./providers/app-providers";
import { Badge } from "./badge";
import { CloseButton, Group, Sheet } from "./sheet";
import { cycles, SubscriptionForm } from "./subscription-form";
import { label } from "@/lib/calendar";
import type { Subscription, SubscriptionStatus } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { subscriptionDateError } from "@/lib/validation";

const SECTIONS: Array<[string, SubscriptionStatus]> = [["Aktiv", "active"], ["Pausiert", "paused"], ["Archiviert", "archived"]];

export function SubscriptionList({ onClose }: { onClose: () => void }) {
  const { data } = useAppData();
  // The form keeps the subscription as it was opened, to notice changes from other devices.
  const [form, setForm] = useState<{ previous?: Subscription } | null>(null);

  return (
    <>
      <Sheet
        title="Alle Abos"
        leading={<CloseButton>Fertig</CloseButton>}
        trailing={<button type="button" className="glass round" aria-label="Abo hinzufügen" onClick={() => setForm({})}><Plus size={24} /></button>}
        onClose={onClose}
      >
        {data.subscriptions.length === 0 && <p className="empty">Noch keine Abos</p>}
        {SECTIONS.map(([title, status]) => {
          const subs = data.subscriptions.filter(sub => sub.status === status).sort((a, b) => a.name.localeCompare(b.name, "de"));
          return subs.length > 0 && (
            <Group key={status} title={title}>
              {subs.map(sub => (
                <button key={sub.id} type="button" className="row inset-badge tall" onClick={() => setForm({ previous: sub })}>
                  <Badge logoKey={sub.logoKey} name={sub.name} size={30} />
                  <span className="grow two">
                    {sub.name}
                    {subscriptionDateError(sub)
                      ? <small className="error">{subscriptionDateError(sub)}</small>
                      : <small>{status === "archived" && sub.archivedAt ? `Beendet am ${label(sub.archivedAt, "short")}` : cycles[sub.billingCycle]}</small>}
                  </span>
                  <span>{formatCurrency(sub.amountCents, sub.currency)}</span>
                </button>
              ))}
            </Group>
          );
        })}
      </Sheet>
      {form && <SubscriptionForm previous={form.previous} onClose={() => setForm(null)} />}
    </>
  );
}
