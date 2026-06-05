import type { MetadataRoute } from "next";

/**
 * PWA Web App Manifest, served at /manifest.webmanifest by Next.js.
 * Makes MacroBrain installable on mobile + desktop.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MacroBrain — Macro & Calorie Tracker",
    short_name: "MacroBrain",
    description:
      "Track macros, calories, and meals for fat loss or muscle building.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    categories: ["health", "fitness", "lifestyle"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
