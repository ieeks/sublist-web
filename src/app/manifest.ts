import type { MetadataRoute } from "next";

import { basePath } from "@/lib/base-path";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${basePath}/`,
    name: "Meine Abos",
    short_name: "Abos",
    description: "Alle Abos, Termine und Kosten auf einen Blick",
    lang: "de",
    start_url: `${basePath}/`,
    scope: `${basePath}/`,
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [192, 512].map(size => ({ src: `${basePath}/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}
