import type { Metadata, Viewport } from "next";

import { ServiceWorker } from "@/components/service-worker";
import { themeScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meine Abos",
  description: "Alle Abos, Termine und Kosten auf einen Blick",
  appleWebApp: { capable: true, title: "Abos", statusBarStyle: "default" },
  formatDetection: { telephone: false, date: false, email: false, address: false },
  robots: { index: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}<ServiceWorker /></body>
    </html>
  );
}
