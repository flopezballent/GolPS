import type { CapacitorConfig } from "@capacitor/cli";

/**
 * GolPS para iPhone: la app abre la web de producción (Vercel) dentro de un WebView y le suma
 * lo nativo (ubicación en segundo plano, notificaciones). Cada deploy a `main` actualiza la app.
 *
 * `www/` es solo el respaldo que se muestra si la web no carga (por ejemplo, sin señal).
 * Para probar contra otra URL (un preview de Vercel o tu Mac): CAP_SERVER_URL=https://… pnpm sync
 */
const url = process.env.CAP_SERVER_URL ?? "https://web-chi-one-cie1phgstf.vercel.app";

const config: CapacitorConfig = {
  appId: "ar.golps.app",
  appName: "GolPS",
  webDir: "www",
  backgroundColor: "#006747",
  server: {
    url,
    // Solo HTTPS (la ubicación y el login lo necesitan). Para http://IP-de-tu-Mac:3000 poné true.
    cleartext: false,
    // Si la web no carga, se muestra www/index.html en lugar de un error en blanco.
    errorPath: "index.html",
  },
  ios: {
    contentInset: "never",
    // Que el WebView use todo el alto (la web ya respeta safe-area-inset).
    scrollEnabled: true,
  },
};

export default config;
