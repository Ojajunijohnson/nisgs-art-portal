import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "NISGS ART Portal",
    short_name: "NISGS ART",
    description:
      "Academic Research Team portal for NISGS UNILAG Chapter: academic materials, executives and student spotlight.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#14532d",
    lang: "en",
    dir: "ltr",
    categories: ["education", "productivity"],
    prefer_related_applications: false,
    screenshots: [
      {
        src: "/screenshots/mobile-home.png",
        sizes: "1170x2532",
        type: "image/png",
        form_factor: "narrow",
        label: "Home: your academic resource centre",
      },
      {
        src: "/screenshots/mobile-materials.png",
        sizes: "1170x2532",
        type: "image/png",
        form_factor: "narrow",
        label: "Academic materials by curriculum",
      },
      {
        src: "/screenshots/mobile-login.png",
        sizes: "1170x2532",
        type: "image/png",
        form_factor: "narrow",
        label: "Student login",
      },
      {
        src: "/screenshots/desktop-home.png",
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "Home on desktop",
      },
      {
        src: "/screenshots/desktop-materials.png",
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "Academic materials on desktop",
      },
    ],
    icons: [
      { src: "/icons/icon-48.png", sizes: "48x48", type: "image/png", purpose: "any" },
      { src: "/icons/icon-72.png", sizes: "72x72", type: "image/png", purpose: "any" },
      { src: "/icons/icon-96.png", sizes: "96x96", type: "image/png", purpose: "any" },
      { src: "/icons/icon-144.png", sizes: "144x144", type: "image/png", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-256.png", sizes: "256x256", type: "image/png", purpose: "any" },
      { src: "/icons/icon-384.png", sizes: "384x384", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-1024.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Academic Materials",
        short_name: "Materials",
        url: "/materials",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Student Spotlight",
        short_name: "Spotlight",
        url: "/spotlight",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Executives",
        url: "/executives",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
