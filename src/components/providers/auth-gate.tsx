"use client";

import { useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from "firebase/auth";
import { clearIndexedDbPersistence } from "firebase/firestore";

import { Notice } from "@/components/notice";
import { auth, db } from "@/lib/firebase";
import { signOutHere } from "@/lib/sign-out";

// Security is enforced by Firestore rules. This switch permits staged console setup.
const ownerUid = process.env.NEXT_PUBLIC_FIREBASE_ALLOWED_UID;

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState("");
  const signedOut = user === null;

  useEffect(() => {
    if (!ownerUid) return;
    return onAuthStateChanged(auth, setUser, () => setError("Die Anmeldung konnte nicht geladen werden."));
  }, []);

  useEffect(() => {
    // No subscriptions stay on a device without a session. Fails while they are
    // still in use, right before the reload of signOutHere or in another tab.
    if (signedOut) (async () => clearIndexedDbPersistence(db))().catch(() => {});
  }, [signedOut]);

  if (!ownerUid || user?.uid === ownerUid) return children;

  async function login() {
    setError("");
    try {
      // In an app on the iPhone home screen, Firebase opens the window through a
      // link and cannot close it again: it would keep covering the signed-in app.
      if ("standalone" in navigator) Object.defineProperty(navigator, "standalone", { value: false, configurable: true });
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      setError(code === "auth/popup-blocked"
        ? "Der Browser hat das Anmeldefenster blockiert. Bitte Pop-ups für diese Seite erlauben."
        : "Die Anmeldung ist fehlgeschlagen. Bitte die Verbindung prüfen und erneut versuchen.");
    }
  }

  if (user === undefined && !error) return <Notice title="Meine Abos" text="Anmeldung wird geprüft …" busy />;
  if (user) return <Notice title="Kein Zugriff" text="Dieses Google-Konto darf die Daten nicht lesen." action="Konto wechseln" onAction={signOutHere} error={error} />;
  return <Notice title="Meine Abos" text="Melde dich mit deinem Google-Konto an." action="Mit Google anmelden" onAction={login} error={error} />;
}
