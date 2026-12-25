"use client";

import { useEffect } from "react";

import { basePath } from "@/lib/base-path";
import { colorStatusBar } from "@/lib/theme";

/** Lets the app start without a connection. */
export function ServiceWorker() {
  useEffect(() => {
    colorStatusBar();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", colorStatusBar);
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register(`${basePath}/sw.js`).catch(() => {});
    return () => matchMedia("(prefers-color-scheme: dark)").removeEventListener("change", colorStatusBar);
  }, []);
  return null;
}
