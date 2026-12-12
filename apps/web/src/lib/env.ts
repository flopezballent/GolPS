// Variables públicas (se inlinean en el bundle del cliente: deben leerse con nombre literal).
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "",
  // "maplibre" (gratis, sin token) | "mapbox" (requiere NEXT_PUBLIC_MAPBOX_TOKEN)
  mapProvider: process.env.NEXT_PUBLIC_MAP_PROVIDER || "maplibre",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export function assertSupabaseEnv() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. Copiá apps/web/.env.example a apps/web/.env.local.",
    );
  }
}
