import { basePath } from "./base-path";

/** Bundled artwork by normalized logoKey. Everything else comes from simple-icons or falls back to initials. */
const assets: Record<string, string> = {
  spotify: "spotify.svg", googleone: "googleone.svg", dropbox: "dropbox.svg", figma: "figma.svg",
  netflix: "netflix.svg", notion: "notion.svg", chatgpt: "chatgpt.png", claude: "claude.png",
  icloudplus: "icloud-plus.svg", icloud: "icloud-plus.svg", "icloud+": "icloud-plus.svg", perplexity: "perplexity.svg",
  googleaipro: "google-ai-pro.svg", digitalocean: "digitalocean.svg", githubcopilot: "github-copilot.svg",
  appletvplus: "apple-tv-plus.svg", "appletv+": "apple-tv-plus.svg", disneyplus: "disney-plus.png", "disney+": "disney-plus.png",
  amazonprime: "amazon-prime.png", amazonprimevideo: "amazon-prime.png", primevideo: "amazon-prime.png",
  aumio: "aumio.png",
};

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, "");
}

/**
 * "custom" means that no logo was chosen, "chatgpt" is what the old form preselected.
 * A bundled logo that matches the name is the better choice for both.
 */
function effectiveKey(logoKey: string, name: string): string {
  if (!["custom", "chatgpt", ""].includes(normalize(logoKey))) return logoKey;
  return [name, name.split(" ")[0]].find(key => assets[normalize(key)]) ?? logoKey;
}

const slugOf = (text: string) => normalize(text).replaceAll("+", "plus");
const iconSource = (slug: string) => `${basePath}/icons/${encodeURIComponent(slug)}.svg`;

/** The address of the chosen logo, or undefined when only the name can help. */
export function logoSource(logoKey: string, name: string): string | undefined {
  const key = effectiveKey(logoKey, name);
  const asset = assets[normalize(key)];
  if (asset) return `${basePath}/logos/${asset}`;
  const slug = slugOf(key);
  return slug && slug !== "custom" ? iconSource(slug) : undefined;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(source: string): Promise<HTMLImageElement | null> {
  let image = images.get(source);
  if (!image) {
    image = new Promise(resolve => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => {
        // A missing logo stays missing, a lost connection may come back.
        if (!navigator.onLine) images.delete(source);
        resolve(null);
      };
      element.src = source;
    });
    images.set(source, image);
  }
  return image;
}

const loaded = new Map<string, HTMLImageElement | null>();
const logoId = (logoKey: string, name: string) => `${logoKey}\n${name}`;

/** Undefined while loading, null when only initials are left. */
export function loadedLogo(logoKey: string, name: string): HTMLImageElement | null | undefined {
  return loaded.get(logoId(logoKey, name));
}

export async function loadLogo(logoKey: string, name: string): Promise<HTMLImageElement | null> {
  const source = logoSource(logoKey, name);
  let image = source ? await loadImage(source) : null;
  if (!image) {
    // Asks the list first, so a name that is no service causes no failing request.
    const slug = slugOf(name);
    if ((await loadServices()).some(({ key }) => key === slug)) image = await loadImage(iconSource(slug));
  }
  loaded.set(logoId(logoKey, name), image);
  return image;
}

export const initials = (name: string) => [...name].slice(0, 2).join("").toUpperCase();

export interface Service {
  key: string;
  label: string;
  /** The whole name first, then its words, so "prime" finds Amazon Prime. */
  search: string[];
}

export function service([key, label]: readonly [string, string]): Service {
  return { key, label, search: [label, key, ...label.split(" ")].map(normalize) };
}

/** Offered first. */
export const popular: Service[] = ([
  ["chatgpt", "ChatGPT"], ["claude", "Claude"], ["netflix", "Netflix"], ["icloud-plus", "iCloud+"],
  ["perplexity", "Perplexity"], ["google-ai-pro", "Google AI"], ["digitalocean", "DigitalOcean"],
  ["github-copilot", "GitHub Copilot"], ["apple-tv-plus", "Apple TV+"], ["amazon-prime", "Amazon Prime"],
  ["disney-plus", "Disney+"], ["spotify", "Spotify"], ["youtube", "YouTube"],
  ["crunchyroll", "Crunchyroll"], ["github", "GitHub"], ["aumio", "Aumio"],
] as const).map(service);

export function withPopular(icons: Array<[string, string]>): Service[] {
  const known = new Set(popular.map(item => normalize(item.key)));
  return [...popular, ...icons.filter(([slug]) => !known.has(slug)).map(service)];
}

let services: Promise<Service[]> | undefined;

/** All known services. Without a connection only the popular ones. */
export function loadServices(): Promise<Service[]> {
  services ??= fetch(`${basePath}/icons.json`)
    .then(response => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
    .then(withPopular)
    .catch(() => {
      services = undefined;
      return popular;
    });
  return services;
}

/** Everything that contains the text, best matches first. */
export function matches(text: string, list: Service[]): Service[] {
  const typed = normalize(text);
  if (!typed) return popular;
  const found = list.filter(({ search }) => search[0].includes(typed) || search[1].includes(typed));
  const starts = (item: Service) => item.search[0].startsWith(typed);
  return [...found.filter(starts), ...found.filter(item => !starts(item))].slice(0, 40);
}

/** Names to offer while typing: only those with a word that starts like the text. */
export function completions(text: string, list: Service[]): Service[] {
  const typed = normalize(text);
  if (typed.length < 2) return [];
  return list.filter(({ label, search }) => label !== text && search.some(word => word.startsWith(typed))).slice(0, 4);
}

/** The service a complete name stands for: "YouTube Music", but also "ChatGPT Plus". */
export function serviceNamed(text: string, list: Service[]): Service | undefined {
  const name = normalize(text);
  if (!name) return undefined;
  return list.find(({ search }) => search[0] === name)
    ?? popular.filter(({ search }) => search.slice(0, 2).some(word => name.startsWith(word)))
      .sort((a, b) => b.search[0].length - a.search[0].length)[0];
}
