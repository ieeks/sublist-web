"use client";

import { useSyncExternalStore } from "react";
import { format } from "date-fns";

function onDayChange(notify: () => void) {
  const timer = setInterval(notify, 30_000);
  document.addEventListener("visibilitychange", notify);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", notify); };
}

/** The local calendar day as yyyy-MM-dd. */
export const useToday = () => useSyncExternalStore(onDayChange, () => format(new Date(), "yyyy-MM-dd"));

const darkQuery = () => matchMedia("(prefers-color-scheme: dark)");

function onThemeChange(notify: () => void) {
  const query = darkQuery();
  const observer = new MutationObserver(notify);
  query.addEventListener("change", notify);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => { query.removeEventListener("change", notify); observer.disconnect(); };
}

export const useDark = () => useSyncExternalStore(onThemeChange, () => {
  const { theme } = document.documentElement.dataset;
  return theme === "dark" || (theme !== "light" && darkQuery().matches);
});

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
