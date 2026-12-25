# Projektübergabe an Claude Code

Kompakte technische Übergabe für die Weiterarbeit mit Claude Code.

## 1) Projektüberblick

**Sublist Web** ist der Abo-Kalender als installierbare Web-App. Aussehen und Verhalten folgen der
nativen iPhone-App; beide nutzen dasselbe Firestore-Dokument.

- Framework: **Next.js 16** (App Router, eine Seite) + **TypeScript**, CSS ohne Framework
- Persistenz: **Firebase Firestore** (ein Dokument: `sublist/data`)
- Deployment: **GitHub Pages** via static export (`out/`) + GitHub Actions

## 2) Lokales Arbeiten

Befehle und Testdaten ohne echte Datenbank: siehe `README.md`. Zum Ausprobieren immer den
Emulator verwenden (`npm run emulator`), nicht die echten Daten.

## 3) Architektur

```
src/
  app/                    Eine Seite, Manifest, globals.css; not-found leitet alte Adressen um
  components/
    providers/
      app-providers.tsx   useAppData(): Daten, Kurse, Speichern, Löschen, Import, Einstellungen
      auth-gate.tsx       Google-Anmeldung, löscht lokale Daten ohne Sitzung
    dashboard.tsx         Startseite: Summe, Kalender, Demnächst
    calendar.tsx          Kalenderblatt, Umblättern, Tage antippen
    day-card.tsx          Abos eines Tages
    annual.tsx            Jahresprognose nach Kategorien
    subscription-list.tsx Alle Abos
    subscription-form.tsx Anlegen, Bearbeiten, Logo, Zahlungen, Löschen
    settings.tsx          Darstellung, Währung, CSV, Abmelden
    sheet.tsx             Von unten einfahrende Seite, passt sich der Tastatur an
    badge.tsx notice.tsx hooks.ts service-worker.tsx
  lib/
    app-state.ts          Reine Änderungen an den Daten
    calendar.ts           Fälligkeiten, Summen, Datumstexte
    paper.ts              Zeichnet Blatt und Umblättern auf ein Canvas
    logos.ts              Logo zu Schlüssel oder Name, Vorschläge beim Tippen
    currencies.ts csv.ts validation.ts migrate.ts theme.ts …
public/sw.js              Start ohne Verbindung
scripts/icons.mjs         Erzeugt public/icons vor jedem Build (nicht eingecheckt)
tests/emulator/           Erfundene Testdaten und Regeln für den Emulator
```

## 4) Datenfluss & Persistenz (Review-Korrekturen September 2026)

- Ein Dokument `sublist/data`, Mutationen ausschließlich über `mutate()` mit
  `runTransaction`: aktuellen Serverstand lesen, reine Änderung anwenden, speichern.
- Kein optimistischer Komplett-Overwrite und keine Offline-Schreibwarteschlange.
  `ready` erst nach Server-Snapshot; Fehler werden sichtbar angezeigt.
- Formulare reichen den ursprünglichen Abo-Stand mit ein. Unabhängige Änderungen
  bleiben erhalten, Konflikte desselben Felds und inzwischen gelöschte Abos werden abgewiesen.
- `src/lib/app-state.ts` enthält reine Funktionen für UUIDs, Status, Import und Historie.
- Historie bleibt eine Schätzung. Bestehende Beträge/Währungen bleiben unverändert;
  fehlende zukünftige Zahlungen werden ergänzt. `historyThrough` merkt den zuletzt
  erfassten Tag und überspringt Pausen/Archivintervalle beim Wiederaufnehmen.
- Legacy-Daten ohne Pause-/Preishistorie lassen sich nicht sicher rekonstruieren.
- CSV ergänzt neue IDs und überspringt bestehende IDs. Keine Ersetzung der gesamten Liste.
- Pausierte Abos bleiben in der bearbeitbaren Liste, zählen aber nicht zu Ausgaben
  oder Kalender. Archivierte Abos bleiben separat erreichbar.
- AuthGate wird mit `NEXT_PUBLIC_FIREBASE_ALLOWED_UID` aktiviert. Firebase-Console-
  Schritte und echte serverseitige Regeln: `docs/firebase-owner-setup.md`.
- `upsertSubscription()` bucht fällige Zahlungen selbst nach, mit altem Betrag und nur bis zu
  einem rückwirkenden Enddatum. Die Ergebnisse stimmen mit der iPhone-App überein.

## 5) Darstellung

- `data-theme` auf `<html>` aus `settings.appearance`; ohne Angabe gilt das Gerät.
  Farben stehen als `light-dark()` in `globals.css`. `themeScript` verhindert ein Aufblitzen.
- Bei „Bewegung reduzieren“ entfallen Umblättern und Einfahren.

## 6) Eigenheiten auf dem iPhone

- Firebase öffnet das Anmeldefenster in einer installierten App über einen Link und kann es
  danach nicht schließen. `auth-gate.tsx` umgeht das, indem es `navigator.standalone` verdeckt.
- Die Tastatur verkleinert die Seite nicht. `sheet.tsx` endet deshalb über der Tastatur.
- Zusätzlich zur Vorschau im Browser immer die installierte App prüfen.

## 7) GitHub Pages / CI

- `.github/workflows/deploy.yml` triggert auf Push nach `main`.
- Build injiziert `NEXT_PUBLIC_FIREBASE_*` aus GitHub Repository Secrets.
- `next.config.ts`: `output: "export"`, `basePath: "/sublist-web"` (nur Production).
- Adressen von Dateien immer mit `basePath` aus `src/lib/base-path.ts` bilden.

## 8) Offene Themen

Siehe `TODO.md`.

## 9) Done-Definition für Änderungen

- `npm run build` ohne Fehler
- `npx tsc --noEmit` ohne Fehler
- Betroffene Flows manuell auf Mobile (375px) und Desktop geprüft
- Markdown-Docs synchron gehalten

## 10) Wichtige Hinweise

- **Keine neue Context-Ebene** einführen — alles läuft über `useAppData()`.
- Änderungen an den Daten nur über die Funktionen aus `useAppData()`, sie schreiben in einer Transaktion.
- Bei Route-/Asset-Änderungen `basePath`-Kompatibilität nicht brechen.
- `.env.local` ist in `.gitignore` — niemals committen. Das Repository ist öffentlich.

## Review-Nacharbeit

Formularfehler lokal, Lade-/Aktionsfehler getrennt und schließbar.
Beschädigte Bestandsdaten bleiben bearbeitbar, keine Historiengenerierung bis zur
Datumskorrektur. Speicherwarnung/Write-Prüfung in `document-size.ts`; Löschpfad ohne
History-Refresh, damit Speicherbereinigung möglich bleibt. Details und bewusste `historyThrough`-Semantik in README.
