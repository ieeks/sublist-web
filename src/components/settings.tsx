"use client";

import { useRef, useState } from "react";

import { useAppData } from "./providers/app-providers";
import { CloseButton, Group, Sheet } from "./sheet";
import { Choice } from "./subscription-form";
import { parseSubscriptionsCsv, paymentHistoryToCsv, subscriptionsToCsv } from "@/lib/csv";
import { signOutHere } from "@/lib/sign-out";
import type { AppearancePreference, SubscriptionDraft } from "@/lib/types";

/** Phones get the share sheet, because an installed web app has no downloads. */
async function exportFile(name: string, content: string) {
  const file = new File([content], name, { type: "text/csv" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => { /* Closed without choosing. */ });
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { data, updateSettings, importSubscriptions } = useAppData();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rows, setRows] = useState<SubscriptionDraft[]>([]);
  const known = rows.filter(row => row.id && data.subscriptions.some(sub => sub.id === row.id)).length;
  const fresh = rows.length - known;

  async function read(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    setMessage(null);
    try {
      if (chosen.size > 2_000_000) throw new Error("Die CSV-Datei ist zu groß (max. 2 MB).");
      setRows(parseSubscriptionsCsv(await chosen.text()));
    } catch (cause) { setMessage((cause as Error).message); }
  }

  return (
    <Sheet title="Einstellungen" trailing={<CloseButton>Fertig</CloseButton>} onClose={onClose}>
      {message && <Group><p role="alert" className="row">{message}</p></Group>}
      <Group>
        <Choice title="Darstellung" value={data.settings.appearance} options={[["system", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]]}
          onChange={async appearance => setMessage(await updateSettings({ appearance: appearance as AppearancePreference }))} />
        <Choice title="Währung" value={data.settings.defaultCurrency} options={["EUR", "USD", "TRY", "INR"].map(code => [code, code])}
          onChange={async defaultCurrency => setMessage(await updateSettings({ defaultCurrency }))} />
      </Group>
      <Group title="Daten" footer={rows.length ? `Gelesen: ${rows.length}, davon bereits vorhanden: ${known}. Vorhandene Abos bleiben unverändert.` : undefined}>
        <button type="button" className="row" onClick={() => exportFile("sublist-abos.csv", subscriptionsToCsv(data.subscriptions))}>Abos exportieren</button>
        <button type="button" className="row" onClick={() => exportFile("sublist-zahlungen.csv", paymentHistoryToCsv(data.paymentHistory))}>Zahlungen exportieren</button>
        {rows.length === 0
          ? <button type="button" className="row" onClick={() => file.current?.click()}>Abos aus CSV ergänzen</button>
          : (
            <>
              <button type="button" className="row strong" disabled={fresh === 0} onClick={async () => {
                setMessage(await importSubscriptions(rows) ?? "Import abgeschlossen.");
                setRows([]);
              }}>{fresh === 1 ? "1 neues Abo" : `${fresh} neue Abos`} ergänzen</button>
              <button type="button" className="row" onClick={() => setRows([])}>Abbrechen</button>
            </>
          )}
      </Group>
      <Group footer="Beim Abmelden werden die Daten von diesem Gerät entfernt. In deinem Konto bleiben sie erhalten.">
        <button type="button" className="row error" onClick={signOutHere}>Abmelden</button>
      </Group>
      <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={event => read(event.target)} />
    </Sheet>
  );
}
