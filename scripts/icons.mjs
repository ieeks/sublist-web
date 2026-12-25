// Writes one tile per simple-icons logo to public/icons and their names to public/icons.json.
// Runs before "dev" and "build". The output is not committed.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import * as simpleIcons from "simple-icons";

const icons = Object.values(simpleIcons).filter(icon => icon?.slug);
rmSync("public/icons", { recursive: true, force: true });
mkdirSync("public/icons", { recursive: true });
for (const { slug, hex, path } of icons) {
  const [r, g, b] = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16));
  // Very light brand colors would vanish on the white tile.
  const tile = 0.299 * r + 0.587 * g + 0.114 * b > 200
    ? `<path d="M0 0h40v40H0z"/>`
    : `<path fill="#fff" d="M0 0h40v40H0z"/><path fill="#${hex}" fill-opacity=".1" d="M0 0h40v40H0z"/>`;
  writeFileSync(`public/icons/${slug}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 40 40">${tile}<path fill="#${hex}" transform="translate(8 8)" d="${path}"/></svg>`);
}
const names = icons.map(icon => [icon.slug, icon.title]).sort(([a], [b]) => (a < b ? -1 : 1));
writeFileSync("public/icons.json", JSON.stringify(names));
console.log(`${names.length} Logos`);
