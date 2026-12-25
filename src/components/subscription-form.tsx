"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ChevronsUpDown, TriangleAlert } from "lucide-react";
import { format } from "date-fns";

import { useAppData, type SaveResult } from "./providers/app-providers";
import { Badge } from "./badge";
import { CloseButton, Group, Sheet, useCloseSheet } from "./sheet";
import { label } from "@/lib/calendar";
import { completions, loadServices, matches, popular, serviceNamed, type Service } from "@/lib/logos";
import type { AppData, BillingCycle, Subscription, SubscriptionDraft, SubscriptionStatus } from "@/lib/types";
import { formatCurrency, summarizeTotalSpent } from "@/lib/utils";

export const cycles: Record<BillingCycle, string> = { monthly: "Monatlich", quarterly: "Quartalsweise", yearly: "Jährlich" };
const CURRENCIES = ["EUR", "USD", "TRY", "INR"];
const STATUSES: Record<SubscriptionStatus, string> = { active: "Aktiv", paused: "Pausiert", archived: "Archiviert" };

const localDay = () => format(new Date(), "yyyy-MM-dd");

function draftOf(data: AppData, sub?: Subscription): SubscriptionDraft {
  if (!sub) {
    return {
      id: `subscription-${crypto.randomUUID()}`, name: "", logoKey: "custom", amount: "", currency: "EUR", billingCycle: "monthly",
      categoryId: data.categories[0]?.id ?? "", paymentMethodId: data.paymentMethods[0]?.id ?? "",
      rewards: "", startDate: localDay(), status: "active", notes: "",
    };
  }
  return {
    id: sub.id, name: sub.name, logoKey: sub.logoKey, amount: (sub.amountCents / 100).toFixed(2).replace(".", ","),
    currency: sub.currency, billingCycle: sub.billingCycle, categoryId: sub.categoryId, paymentMethodId: sub.paymentMethodId,
    rewards: sub.rewards ?? "", startDate: sub.startDate, status: sub.status, notes: sub.notes, archivedAt: sub.archivedAt,
  };
}

export function SubscriptionForm({ previous, onClose }: { previous?: Subscription; onClose: () => void }) {
  const { data, fx, saveSubscription, deleteSubscription } = useAppData();
  const [original] = useState(() => draftOf(data, previous));
  const [draft, setDraft] = useState(original);
  const [issue, setIssue] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState<"form" | "logo" | "payments">("form");
  const [services, setServices] = useState<Service[]>(popular);
  // Follows the name until someone chooses a logo.
  const [automaticLogo, setAutomaticLogo] = useState(!previous);
  const [suggesting, setSuggesting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const amount = useRef<HTMLInputElement>(null);

  useEffect(() => { loadServices().then(setServices); }, []);

  const changed = (Object.keys({ ...original, ...draft }) as Array<keyof SubscriptionDraft>).some(key => draft[key] !== original[key]);
  const today = localDay();
  const lastEnd = draft.archivedAt && draft.archivedAt > today ? draft.archivedAt : today;
  const payments = previous ? data.paymentHistory.filter(entry => entry.subscriptionId === previous.id) : [];
  const suggestions = suggesting && draft.name !== original.name ? completions(draft.name, services) : [];

  function update(changes: Partial<SubscriptionDraft>) {
    setIssue(null);
    setDraft(current => ({ ...current, ...changes }));
  }

  /** Undefined takes the logo from the name. */
  function chooseLogo(service: Service | undefined, name = draft.name) {
    setAutomaticLogo(!service);
    update({ name, logoKey: (service ?? serviceNamed(name, services))?.key ?? "custom" });
  }

  async function run(action: () => SaveResult, close: () => void) {
    setIssue(null);
    setSaving(true);
    const problem = await action();
    setSaving(false);
    setIssue(problem);
    if (problem) setConfirming(false);
    else close();
  }

  const back = <button type="button" className="glass round" aria-label="Zurück" onClick={() => setPage("form")}><ChevronLeft size={24} /></button>;

  if (page === "logo") {
    return (
      <Sheet key="form" title="Logo" leading={back} locked={changed} onClose={onClose}>
        <LogoPicker draft={draft} services={services} onChoose={service => {
          chooseLogo(service, draft.name || service?.label || "");
          setPage("form");
        }} />
      </Sheet>
    );
  }

  if (page === "payments" && previous) {
    return (
      <Sheet key="form" title="Zahlungen" leading={back} locked={changed} onClose={onClose}>
        <Group footer="Geschätzt aus Startdatum, Zyklus und Betrag, nicht von der Bank bestätigt.">
          {[...payments].sort((a, b) => b.date.localeCompare(a.date)).map(entry => (
            <div key={entry.id} className="row">
              <span className="grow">{label(entry.date, "short")}</span>
              <span>{formatCurrency(entry.amountCents, entry.currency)}</span>
            </div>
          ))}
        </Group>
      </Sheet>
    );
  }

  return (
    <Sheet
      key="form"
      title={previous ? "Abo bearbeiten" : "Neues Abo"}
      leading={<CloseButton disabled={saving}>Abbrechen</CloseButton>}
      trailing={<SaveButton disabled={!changed || saving} saving={saving} onSave={close => run(() => saveSubscription(draft, previous), close)} />}
      locked={saving || changed}
      onClose={onClose}
    >
      <fieldset disabled={saving}>
        {issue && <Group><p role="alert" className="row issue"><TriangleAlert size={24} aria-hidden />{issue}</p></Group>}
        <Group>
          <div className="row">
            <input
              className="grow" placeholder="Name" aria-label="Name" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
              value={draft.name}
              onChange={event => {
                const name = event.target.value;
                setSuggesting(true);
                if (automaticLogo) chooseLogo(undefined, name);
                else update({ name });
              }}
              onBlur={() => setSuggesting(false)}
              onKeyDown={event => { if (event.key === "Enter") amount.current?.focus(); }}
            />
          </div>
          {suggestions.map(service => (
            // Keeps the focus in the text field until the click arrives.
            <button key={service.key} type="button" className="row inset-badge" onMouseDown={event => event.preventDefault()} onClick={() => {
              chooseLogo(service, service.label);
              setSuggesting(false);
              amount.current?.focus();
            }}>
              <Badge logoKey={service.key} name={service.label} size={24} />
              <span className="grow">{service.label}</span>
            </button>
          ))}
          <button type="button" className="row" onClick={() => setPage("logo")}>
            <span className="grow">Logo</span>
            <Badge logoKey={draft.logoKey} name={draft.name} />
            <ChevronRight size={18} className="faint" aria-hidden />
          </button>
        </Group>
        <Group footer={previous && "Änderungen an Startdatum oder Zyklus gelten für künftige Schätzungen. Vorhandene Historie bleibt unverändert."}>
          <label className="row">
            <span className="grow">Betrag</span>
            <input ref={amount} className="amount" inputMode="decimal" placeholder="0,00" autoComplete="off" value={draft.amount}
              onChange={event => update({ amount: event.target.value })} />
          </label>
          <Choice title="Währung" value={draft.currency} options={CURRENCIES.map(code => [code, code])} onChange={currency => update({ currency })} />
          <Choice title="Zyklus" value={draft.billingCycle} options={Object.entries(cycles)} onChange={cycle => update({ billingCycle: cycle as BillingCycle })} />
          <DateRow title="Startdatum" value={draft.startDate} min="1900-01-01" onChange={startDate => update({ startDate })} />
        </Group>
        <Group footer={draft.status === "archived" ? "Zählt nicht mehr in Summen und Kalender. Bereits eingetragene Zahlungen bleiben erhalten." : undefined}>
          <Choice title="Kategorie" value={draft.categoryId} options={data.categories.map(item => [item.id, item.name])} onChange={categoryId => update({ categoryId })} />
          <Choice title="Zahlung" value={draft.paymentMethodId} options={data.paymentMethods.map(item => [item.id, item.name])} onChange={paymentMethodId => update({ paymentMethodId })} />
          <Choice title="Status" value={draft.status} options={Object.entries(STATUSES)} onChange={value => {
            const status = value as SubscriptionStatus;
            // A restored subscription loses its end date.
            update({ status, archivedAt: status === "archived" ? original.archivedAt || today : undefined });
          }} />
          {draft.status === "archived" && (
            // Never before the start. A later date already stored stays selectable.
            <DateRow title="Beendet am" value={draft.archivedAt ?? ""} min={draft.startDate} max={lastEnd} onChange={archivedAt => update({ archivedAt })} />
          )}
        </Group>
        <Group>
          <label className="row">
            <input className="grow" placeholder="Rewards" aria-label="Rewards" value={draft.rewards} onChange={event => update({ rewards: event.target.value })} />
          </label>
          <label className="row">
            <textarea className="grow" placeholder="Notizen" aria-label="Notizen" rows={3} value={draft.notes} onChange={event => update({ notes: event.target.value })} />
          </label>
        </Group>
        {previous && payments.length > 0 && (
          <Group>
            <button type="button" className="row" onClick={() => setPage("payments")}>
              <span className="grow">Bisher bezahlt</span>
              <span className="quiet">{formatCurrency(summarizeTotalSpent(previous.id, payments, previous.currency, fx.perEuro), previous.currency)}</span>
              <ChevronRight size={18} className="faint" aria-hidden />
            </button>
          </Group>
        )}
        {previous && (
          <Group footer={confirming ? "Das Abo und seine Zahlungen werden endgültig gelöscht. Zum Beenden reicht der Status „Archiviert“." : undefined}>
            <DeleteRow confirming={confirming} onAsk={() => setConfirming(true)} onCancel={() => setConfirming(false)}
              onDelete={close => run(() => deleteSubscription(previous.id), close)} />
          </Group>
        )}
      </fieldset>
    </Sheet>
  );
}

function SaveButton({ disabled, saving, onSave }: { disabled: boolean; saving: boolean; onSave: (close: () => void) => void }) {
  const close = useCloseSheet();
  return <button type="button" className="glass strong" disabled={disabled} aria-busy={saving} onClick={() => onSave(close)}>{saving ? "Sichert …" : "Sichern"}</button>;
}

function DeleteRow({ confirming, onAsk, onCancel, onDelete }: {
  confirming: boolean; onAsk: () => void; onCancel: () => void; onDelete: (close: () => void) => void;
}) {
  const close = useCloseSheet();
  if (!confirming) return <button type="button" className="row error" onClick={onAsk}>Abo löschen</button>;
  return (
    <>
      <button type="button" className="row error strong" onClick={() => onDelete(close)}>Endgültig löschen</button>
      <button type="button" className="row" onClick={onCancel}>Behalten</button>
    </>
  );
}

/** Keeps a stored value visible that the list no longer contains. */
export function Choice({ title, value, options, onChange }: {
  title: string; value: string; options: Array<[string, string]>; onChange: (value: string) => void;
}) {
  const known = options.some(([key]) => key === value);
  return (
    <label className="row choice">
      <span className="grow">{title}</span>
      <span aria-hidden>{options.find(([key]) => key === value)?.[1] ?? (value || "Keine")}</span>
      <ChevronsUpDown size={16} aria-hidden />
      <select value={value} onChange={event => onChange(event.target.value)}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        {!known && <option value={value}>{value || "Keine"}</option>}
      </select>
    </label>
  );
}

function DateRow({ title, value, min, max, onChange }: { title: string; value: string; min: string; max?: string; onChange: (value: string) => void }) {
  return (
    <label className="row">
      <span className="grow">{title}</span>
      <input type="date" required value={value} min={min} max={max} onChange={event => onChange(event.target.value)} />
    </label>
  );
}

function LogoPicker({ draft, services, onChoose }: { draft: SubscriptionDraft; services: Service[]; onChoose: (service?: Service) => void }) {
  const [search, setSearch] = useState("");
  const row = (service?: Service) => (
    <button key={service?.key ?? ""} type="button" className="row inset-badge" onClick={() => onChoose(service)}>
      <Badge logoKey={service?.key ?? "custom"} name={service?.label ?? draft.name} size={30} />
      <span className="grow">{service?.label ?? "Automatisch nach Name"}</span>
      {draft.logoKey === (service?.key ?? "custom") && <Check size={20} aria-label="Ausgewählt" />}
    </button>
  );
  const found = matches(search, services);
  return (
    <>
      <input type="search" className="search" placeholder="Dienst suchen" aria-label="Dienst suchen" autoComplete="off" autoCapitalize="none" autoCorrect="off"
        value={search} onChange={event => setSearch(event.target.value)} />
      {search.trim() && found.length === 0
        ? <p className="empty">Kein Logo gefunden</p>
        : <Group>{!search.trim() && row()}{found.map(row)}</Group>}
    </>
  );
}
