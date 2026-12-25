"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { doc, onSnapshot, runTransaction } from "firebase/firestore";

import { AuthGate } from "@/components/providers/auth-gate";
import { Notice } from "@/components/notice";
import { draftToSubscription, emptyAppData, mergeSubscriptions, refreshHistory, upsertSubscription } from "@/lib/app-state";
import { FALLBACK_FX, fetchFxRates, type FxRates } from "@/lib/currencies";
import { assertDocumentFits } from "@/lib/document-size";
import { db } from "@/lib/firebase";
import { migrateFromLocalStorageIfNeeded } from "@/lib/migrate";
import { applyAppearance } from "@/lib/theme";
import type { AppData, SettingsState, Subscription, SubscriptionDraft } from "@/lib/types";

const FIRESTORE_REF = doc(db, "sublist", "data");

/** Null when saved, otherwise the reason why nothing was saved. */
export type SaveResult = Promise<string | null>;

interface AppContextValue {
  data: AppData;
  fx: FxRates;
  /** The server has not confirmed the shown data for a while. */
  offline: boolean;
  saveSubscription: (draft: SubscriptionDraft, previous?: Subscription) => SaveResult;
  deleteSubscription: (id: string) => SaveResult;
  updateSettings: (settings: Partial<SettingsState>) => SaveResult;
  importSubscriptions: (rows: SubscriptionDraft[]) => SaveResult;
}

const AppContext = createContext<AppContextValue | null>(null);

const REMOVED_PAYMENT_METHOD_IDS = new Set(["amex-gold", "n26-virtual"]);
const RENAMED_PAYMENT_METHOD_IDS: Record<string, string> = {
  "revolut-business": "revolut",
};

function normalizePaymentMethods(data: AppData): AppData {
  const hadRemovedMethod = data.paymentMethods.some((method) =>
    REMOVED_PAYMENT_METHOD_IDS.has(method.id),
  );

  let paymentMethods = data.paymentMethods
    .filter((method) => !REMOVED_PAYMENT_METHOD_IDS.has(method.id))
    .map((method) => {
      const renamedId = RENAMED_PAYMENT_METHOD_IDS[method.id];
      return renamedId ? { ...method, id: renamedId, name: "Revolut" } : method;
    });

  if (hadRemovedMethod && !paymentMethods.some((method) => method.id === "mastercard")) {
    paymentMethods = [
      ...paymentMethods,
      { id: "mastercard", name: "Mastercard", type: "credit_card", color: "#eb001b", lastFour: "2401" },
    ];
  }

  const subscriptions = data.subscriptions.map((subscription) => {
    if (REMOVED_PAYMENT_METHOD_IDS.has(subscription.paymentMethodId)) {
      return { ...subscription, paymentMethodId: "mastercard" };
    }
    const renamedId = RENAMED_PAYMENT_METHOD_IDS[subscription.paymentMethodId];
    return renamedId ? { ...subscription, paymentMethodId: renamedId } : subscription;
  });

  return { ...data, paymentMethods, subscriptions };
}

function normalizeData(data: AppData): AppData {
  return refreshHistory(normalizePaymentMethods(data));
}

const FIREBASE_MESSAGES: Record<string, string> = {
  unavailable: "Keine Verbindung zum Server. Es wurde nichts gespeichert.",
  "permission-denied": "Dieses Konto darf nicht speichern.",
  aborted: "Die Daten wurden gleichzeitig geändert. Bitte erneut sichern.",
};

function saveError(cause: unknown): string {
  const code = (cause as { code?: string } | null)?.code;
  if (code) return FIREBASE_MESSAGES[code] ?? "Der Server hat das Speichern nicht bestätigt. Bitte die Verbindung prüfen und erneut sichern.";
  return cause instanceof Error ? cause.message : "Speichern fehlgeschlagen. Bitte erneut versuchen.";
}

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [fx, setFx] = useState<FxRates>(FALLBACK_FX);
  const [data, setData] = useState<AppData | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = useRef(false);
  const saving = useRef(false);

  useEffect(() => { fetchFxRates().then(setFx); }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The stored copy appears first and the server usually confirms it right away.
    const waitForServer = () => { timer ??= setTimeout(() => setOffline(true), 4000); };
    waitForServer();
    const unsubscribe = onSnapshot(FIRESTORE_REF, { includeMetadataChanges: true }, snap => {
      try {
        // An empty offline cache does not prove that the server document is empty.
        if (snap.exists()) setData(normalizeData(snap.data() as AppData));
        else if (!snap.metadata.fromCache) setData(emptyAppData());
        setError(null);
      } catch {
        confirmed.current = false;
        setError("Die gespeicherten Daten sind ungültig. Es wurde nichts überschrieben.");
        return;
      }
      if (snap.metadata.fromCache) return waitForServer();
      confirmed.current = true;
      clearTimeout(timer);
      timer = undefined;
      setOffline(false);
    }, () => {
      confirmed.current = false;
      setError("Kein Zugriff auf die Daten. Bitte Anmeldung und Verbindung prüfen.");
    });
    // Migration itself is transactional and cannot overwrite an existing document.
    migrateFromLocalStorageIfNeeded().catch(() => { /* Offline or denied. The local copy stays and the next start tries again. */ });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, []);

  useEffect(() => { if (data) applyAppearance(data.settings.appearance); }, [data]);

  // Read the latest server version on every write. Firestore retries concurrent changes.
  // No side effects inside React state updaters and no offline overwrite queue.
  const mutate = useCallback(async (updater: (stored: AppData) => AppData): SaveResult => {
    if (!confirmed.current) return "Der aktuelle Stand ist noch nicht geladen. Bitte die Verbindung prüfen.";
    if (saving.current) return "Ein Speichervorgang läuft bereits. Bitte kurz warten.";
    saving.current = true;
    try {
      await runTransaction(db, async transaction => {
        const snap = await transaction.get(FIRESTORE_REF);
        const stored = snap.exists() ? snap.data() as AppData : emptyAppData();
        const next = updater(normalizePaymentMethods(stored));
        assertDocumentFits(next, stored);
        transaction.set(FIRESTORE_REF, next);
      });
      return null;
    } catch (cause) {
      return saveError(cause);
    } finally {
      saving.current = false;
    }
  }, []);

  // Due payments of a new day also count while the app stays open.
  useEffect(() => {
    let day = new Date().toDateString();
    const refresh = () => {
      const today = new Date().toDateString();
      if (today === day) return;
      day = today;
      setData(current => current && normalizeData(current));
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  const actions = useMemo(() => ({
    fx, offline,
    saveSubscription: async (draft, previous) => {
      try {
        const subscription = draftToSubscription(draft);
        return await mutate(stored => upsertSubscription(stored, subscription, previous));
      } catch (cause) { return saveError(cause); }
    },
    // Works without booking new payments, so it always makes the document smaller.
    deleteSubscription: id => mutate(stored => ({
      ...stored,
      subscriptions: stored.subscriptions.filter(sub => sub.id !== id),
      paymentHistory: stored.paymentHistory.filter(entry => entry.subscriptionId !== id),
    })),
    updateSettings: settings => mutate(stored => ({ ...stored, settings: { ...stored.settings, ...settings } })),
    importSubscriptions: async rows => {
      try {
        if (!rows.length) throw new Error("Die Datei enthält keine Abos.");
        const imported = rows.map(draftToSubscription);
        return await mutate(stored => mergeSubscriptions(refreshHistory(stored), imported));
      } catch (cause) { return saveError(cause); }
    },
  } satisfies Omit<AppContextValue, "data">), [fx, offline, mutate]);

  if (error) return <Notice title="Keine Daten verfügbar" text={error} action="Neu laden" onAction={() => window.location.reload()} canSignOut />;
  if (!data) {
    return offline
      ? <Notice title="Keine Verbindung" text="Der Server ist nicht erreichbar. Bitte die Verbindung prüfen." action="Neu laden" onAction={() => window.location.reload()} />
      : <Notice title="Daten werden geladen …" busy />;
  }
  return <AppContext.Provider value={{ ...actions, data }}>{children}</AppContext.Provider>;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return <AuthGate><AppStateProvider>{children}</AppStateProvider></AuthGate>;
}

export function useAppData() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppData must be used within AppProviders");
  return context;
}
