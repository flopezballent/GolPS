import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GolPS — GPS de golf",
    short_name: "GolPS",
    description: "Distancias al green desde tu posición.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#006747",
    theme_color: "#006747",
    lang: "es",
    // PNG además de SVG: varios sistemas (y las pantallas de inicio) no usan íconos SVG.
    // En iPhone el ícono sale de app/apple-icon.png.
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
