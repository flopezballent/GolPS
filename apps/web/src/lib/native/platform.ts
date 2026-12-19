import { Capacitor } from "@capacitor/core";

/**
 * ¿Corre dentro de la app nativa de iPhone (Capacitor)? En el navegador, en la PWA y en el
 * servidor siempre es false: todo lo nativo de GolPS va detrás de esta verificación.
 */
export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

/** Esquema propio de la app: los links golps://… abren GolPS (vuelta del login). */
export const APP_SCHEME = "golps";

/** Adónde vuelve el login (Google o link del email) cuando se inició desde la app. */
export function nativeAuthRedirect(next: string): string {
  return `${APP_SCHEME}://auth/callback?next=${encodeURIComponent(next)}`;
}
