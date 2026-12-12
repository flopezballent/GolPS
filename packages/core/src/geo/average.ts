import type { GeoFix, LatLng } from "../types";
import { haversineMeters } from "./distance";

export interface AverageOptions {
  /** Lecturas con precisión peor que esto se descartan. */
  maxAccuracyM?: number;
  /** Lecturas a más de N veces la mediana de desvío se consideran outliers. */
  outlierFactor?: number;
  /** Mínimo de lecturas válidas para devolver un resultado. */
  minSamples?: number;
}

export interface AveragedPoint extends LatLng {
  /** Precisión estimada del promedio, en metros. */
  accuracyM: number;
  samplesUsed: number;
  samplesTotal: number;
}

/**
 * Promedia varias lecturas GPS (p. ej. ~5 s de watchPosition) para marcar un punto in situ.
 * 1) descarta lecturas con mala precisión, 2) descarta outliers respecto de la mediana,
 * 3) promedio ponderado por 1/accuracy².
 */
export function averageFixes(fixes: ReadonlyArray<GeoFix>, opts: AverageOptions = {}): AveragedPoint | null {
  const { maxAccuracyM = 30, outlierFactor = 2.5, minSamples = 3 } = opts;
  const good = fixes.filter((f) => f.accuracyM > 0 && f.accuracyM <= maxAccuracyM);
  if (good.length < minSamples) return null;

  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  };
  const medPoint: LatLng = { lat: median(good.map((f) => f.lat)), lng: median(good.map((f) => f.lng)) };
  const devs = good.map((f) => haversineMeters(f, medPoint));
  const limit = Math.max(median(devs) * outlierFactor, 1.5);
  // Una lectura coherente con su propia precisión nunca es outlier.
  const kept = good.filter((f, i) => devs[i]! <= Math.max(limit, f.accuracyM));
  if (kept.length < minSamples) return null;

  let wSum = 0, lat = 0, lng = 0;
  for (const f of kept) {
    const w = 1 / (f.accuracyM * f.accuracyM);
    wSum += w;
    lat += f.lat * w;
    lng += f.lng * w;
  }
  // Precisión combinada (lecturas consecutivas están correlacionadas: no dividimos por √n completo).
  const combined = Math.sqrt(1 / wSum) * Math.sqrt(Math.min(kept.length, 4));
  return {
    lat: lat / wSum,
    lng: lng / wSum,
    accuracyM: Math.round(combined * 10) / 10,
    samplesUsed: kept.length,
    samplesTotal: fixes.length,
  };
}
