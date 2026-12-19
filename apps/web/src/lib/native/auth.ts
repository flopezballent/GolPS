import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { APP_SCHEME } from "./platform";

/** Abre una URL de login (Google) en el navegador del sistema, sobre la app. */
export async function openAuthUrl(url: string): Promise<void> {
  await Browser.open({ url, presentationStyle: "popover" });
}

/**
 * Vuelta del login: golps://auth/callback?code=…&next=… → cierra el navegador y lleva el
 * WebView a /auth/callback de la web, que canjea el código por la sesión (el verificador PKCE
 * quedó guardado en el WebView al iniciar el login, así que el canje se hace ahí).
 * Devuelve la función para dejar de escuchar.
 */
export function listenAuthReturn(): () => void {
  const handle = App.addListener("appUrlOpen", ({ url }) => {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return;
    }
    if (u.protocol !== `${APP_SCHEME}:` || u.host !== "auth" || u.pathname !== "/callback") return;
    void Browser.close().catch(() => {});
    // Navegación completa a propósito: /auth/callback es una ruta del servidor.
    window.location.href = new URL(`/auth/callback${u.search}`, window.location.origin).href;
  });
  return () => void handle.then((h) => h.remove());
}
