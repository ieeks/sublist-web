import type { AppearancePreference } from "./types";

const KEY = "sublist-appearance";
const isAppearance = (value: unknown): value is AppearancePreference => ["light", "dark", "system"].includes(value as string);

/** The last choice stays on the device, so the next start has the right colors at once. */
export function applyAppearance(appearance: AppearancePreference) {
  if (!isAppearance(appearance)) return;
  document.documentElement.dataset.theme = appearance;
  colorStatusBar();
  try { localStorage.setItem(KEY, appearance); } catch { /* Only costs a flash at the next start. */ }
}

/** The status bar of the installed app follows the chosen appearance, not only the system. */
export function colorStatusBar() {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = getComputedStyle(document.body).backgroundColor;
}

/** Runs before the first paint. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(t)document.documentElement.dataset.theme=t}catch(e){}`;
