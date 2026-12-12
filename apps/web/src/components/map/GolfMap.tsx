"use client";

import { lazy, Suspense, useSyncExternalStore, type ComponentType } from "react";
import { env } from "@/lib/env";
import type { GolfMapProps } from "./types";

// Registro de proveedores. Para sumar Google Maps: agregar providers/google y cambiar
// NEXT_PUBLIC_MAP_PROVIDER. Nada más en la app importa SDKs de mapas.
const providers: Record<string, ComponentType<GolfMapProps>> = {
  maplibre: lazy(() => import("./providers/maplibre/MaplibreGolfMap")),
  mapbox: lazy(() => import("./providers/mapbox/MapboxGolfMap")),
};

const subscribe = () => () => {};

export function GolfMap(props: GolfMapProps) {
  // Los SDKs de mapas solo funcionan en el navegador.
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const Impl = providers[env.mapProvider];

  // El contenedor necesita estar posicionado (el SDK se monta en absolute inset-0).
  // Si quien lo usa ya fija la posición (p. ej. "absolute inset-0"), no la pisamos.
  const className = props.className ?? "";
  const positioned = /(^|\s)(absolute|fixed|relative|sticky)(\s|$)/.test(className);

  return (
    <div className={`${positioned ? "" : "relative "}overflow-hidden bg-neutral-800 ${className}`}>
      {isClient && Impl ? (
        <Suspense fallback={<MapPlaceholder />}>
          <Impl {...props} />
        </Suspense>
      ) : (
        <MapPlaceholder />
      )}
    </div>
  );
}

function MapPlaceholder() {
  return <div className="absolute inset-0 animate-pulse bg-neutral-700" aria-hidden />;
}

export type { GolfMapHandle, GolfMapProps, MapMarker, MapLine, MapCircle, MapPolygon, MarkerKind, MapPadding, PolygonKind } from "./types";
