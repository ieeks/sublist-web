"use client";

import Image from "next/image";

import { basePath } from "@/lib/base-path";
import { signOutHere } from "@/lib/sign-out";

/** Full-screen message for sign-in, loading and errors. */
export function Notice({ title, text, action, onAction, canSignOut = false, busy = false, error }: {
  title: string;
  text?: string;
  action?: string;
  onAction?: () => void;
  canSignOut?: boolean;
  busy?: boolean;
  error?: string;
}) {
  return (
    <main className="notice" aria-busy={busy}>
      <Image src={`${basePath}/icon-192.png`} alt="" width={84} height={84} priority />
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {action && <button type="button" className="primary" onClick={onAction}>{action}</button>}
      {canSignOut && <button type="button" className="pill" onClick={signOutHere}>Abmelden</button>}
      {error && <p role="alert" className="error">{error}</p>}
    </main>
  );
}
