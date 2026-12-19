"use client";

import { useEffect, useRef } from "react";
import {
  getScore,
  holeOf,
  haversineMeters,
  polygonCentroid,
  STILLNESS_INITIAL,
  stillnessReset,
  stillnessStep,
  type GeoFix,
  type LatLng,
  type Round,
  type StillnessState,
} from "@golps/core";
import { isNativeApp } from "./platform";

/** En el green se cuentan putts, no golpes con ubicación: cerca del centro no se avisa. */
const GREEN_QUIET_M = 25;

type ShotPromptModule = typeof import("./shotPrompt");

/**
 * Aviso «¿Registrar golpe?» durante la ronda, solo en la app de iPhone y con la app en segundo
 * plano (teléfono bloqueado o en el bolsillo: ahí también llega al Apple Watch). Con la pantalla
 * de juego a la vista no avisa: está el botón «Marcar golpe».
 *
 * Devuelve `shotMarkedAt`: llamarla al marcar un golpe a mano, para que la próxima parada cuente
 * desde ese lugar.
 */
export function useShotPrompt(round: Round | null | undefined, fix: GeoFix | null, enabled: boolean): (at: LatLng) => void {
  const native = useRef<ShotPromptModule | null>(null);
  const state = useRef<StillnessState>(STILLNESS_INITIAL);
  const roundRef = useRef(round);
  useEffect(() => {
    roundRef.current = round;
  });
  const active = enabled && isNativeApp() && round?.status === "in_progress";

  // Carga lo nativo y pide permiso de notificaciones al empezar; al terminar, retira el aviso.
  useEffect(() => {
    if (!active) return;
    let alive = true;
    void import("./shotPrompt").then((m) => {
      if (!alive) return;
      native.current = m;
      void m.setupShotPrompt();
    });
    return () => {
      alive = false;
      void native.current?.clearShotPrompt();
      state.current = STILLNESS_INITIAL;
    };
  }, [active]);

  useEffect(() => {
    if (!active || !fix) return;
    const r = roundRef.current;
    const { state: next, event } = stillnessStep(state.current, fix);
    state.current = next;
    if (!event || !r) return;
    const m = native.current;
    if (!m) return;
    if (event.kind === "moved") {
      void m.clearShotPrompt();
      return;
    }
    if (document.visibilityState === "visible") return;
    const holeNumber = r.currentHole;
    const green = holeOf(r, holeNumber)?.green;
    const center = green && green.length >= 3 ? polygonCentroid(green) : null;
    if (center && haversineMeters(center, event.at) < GREEN_QUIET_M) return;
    const score = getScore(r, holeNumber);
    if (score.strokes >= 30) return;
    void m.showShotPrompt({
      roundId: r.id,
      hole: holeNumber,
      shotNumber: score.strokes + 1,
      lat: event.at.lat,
      lng: event.at.lng,
      accuracyM: event.at.accuracyM,
      at: event.at.timestamp,
    });
  }, [active, fix]);

  return (at: LatLng) => {
    state.current = stillnessReset(at);
  };
}
