"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  accuracyLevel,
  addPutts,
  addStrokes,
  adjacentHole,
  formatVsPar,
  getScore,
  goToHole,
  greenDistances,
  holeOf,
  metersTo,
  polygonCentroid,
  totals,
  type DistanceUnit,
  type GeoFix,
  type LatLng,
  type LocationError,
  type Round,
} from "@golps/core";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/Icons";
import { useLocation } from "@/lib/location/useLocation";
import { loadRound, saveRound } from "@/lib/player/store";
import { useUnit } from "@/lib/player/useUnit";
import { useWakeLock } from "@/lib/player/useWakeLock";
import { HoleMiniMap } from "./HoleMiniMap";
import { RoundMap } from "./RoundMap";
import { Scorecard } from "./Scorecard";

type Overlay = "none" | "map" | "card";

export function RoundScreen({ roundId }: { roundId: string }) {
  const t = useTranslations("player");
  const [round, setRound] = useState<Round | null | undefined>(undefined);
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [unit] = useUnit();
  const { fix: gpsFix, error: geoError } = useLocation(round?.status === "in_progress");
  useWakeLock(round?.status === "in_progress");
  // Modo prueba: posición simulada (para ver la cancha sin estar ahí, p. ej. al mostrársela a un club).
  const [sim, setSim] = useState<LatLng | null>(null);
  const fix: GeoFix | null = sim ? { ...sim, accuracyM: 3, timestamp: 0 } : gpsFix;

  useEffect(() => {
    let alive = true;
    loadRound(roundId).then((r) => alive && setRound(r ?? null));
    return () => {
      alive = false;
    };
  }, [roundId]);

  // Margen del minimapa: más a la derecha, donde se funde con las distancias.
  const miniMapPadding = useMemo(() => {
    const w = typeof window === "undefined" ? 375 : window.innerWidth * 0.64;
    return { top: 28, bottom: 48, left: 18, right: Math.round(w * 0.42) };
  }, []);

  /** Aplica un cambio a la ronda y lo persiste en el dispositivo. */
  function update(fn: (r: Round, now: number) => Round) {
    if (!round) return;
    const next = fn(round, Date.now());
    setRound(next);
    void saveRound(next);
  }

  /** Cambia de hoyo; en modo prueba, el jugador simulado salta al tee del hoyo nuevo. */
  function go(n: number) {
    update((r, now) => goToHole(r, n, now));
    if (sim && round) {
      const h = holeOf(round, n);
      const start = h?.tee ?? (h?.green && h.green.length >= 3 ? polygonCentroid(h.green) : null);
      if (start) setSim(start);
    }
  }

  if (round === undefined) return <div className="fixed inset-0 bg-black" aria-busy />;
  if (round === null) {
    return (
      <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-xl font-bold">{t("notFound")}</p>
        <Link href="/play" className="min-h-14 rounded-xl bg-brand px-6 py-4 text-lg font-bold text-white">
          {t("newRound")}
        </Link>
      </main>
    );
  }

  if (round.status === "finished" || overlay === "card") {
    return (
      <Scorecard
        round={round}
        onClose={round.status === "finished" ? undefined : () => setOverlay("none")}
        onGoToHole={(n) => {
          go(n);
          setOverlay("none");
        }}
        onFinish={(r) => {
          setRound(r);
          void saveRound(r);
        }}
      />
    );
  }

  const holeNumber = round.currentHole;
  const hole = holeOf(round, holeNumber);
  // `?? null`: rondas guardadas con el formato anterior (3 puntos) no tienen tee/green.
  const tee = hole?.tee ?? null;
  const green = hole?.green && hole.green.length >= 3 ? hole.green : null;
  const greenCenter = green ? polygonCentroid(green) : null;
  const gd = fix && green ? greenDistances(fix, green) : null;
  const prev = adjacentHole(round, holeNumber, -1);
  const next = adjacentHole(round, holeNumber, 1);
  const index = round.holeOrder.indexOf(holeNumber) + 1;
  const score = getScore(round, holeNumber);
  const tot = totals(round);

  return (
    <div className="fixed inset-0 flex flex-col bg-black text-white">
      {/* ── Encabezado: hoyo + navegación ── */}
      <header className="flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <NavButton
          label={t("hole") + " " + (prev ?? "")}
          disabled={prev == null}
          onClick={() => prev != null && go(prev)}
        >
          <IconChevronLeft width={36} height={36} />
        </NavButton>
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h1 className="text-4xl font-black leading-none tracking-tight">
            {t("hole").toUpperCase()} {holeNumber}
          </h1>
          <p className="mt-1 text-base font-bold text-neutral-300">
            {t("par")} {hole?.par ?? "—"}
            {hole?.handicap ? ` · Hcp ${hole.handicap}` : ""}
            <span className="font-medium text-neutral-500"> · {t("holeOf", { index, total: round.holeOrder.length })}</span>
          </p>
        </div>
        {next != null ? (
          <NavButton label={t("hole") + " " + next} onClick={() => go(next)}>
            <IconChevronRight width={36} height={36} />
          </NavButton>
        ) : (
          <NavButton label={t("card")} onClick={() => setOverlay("card")}>
            <span className="text-2xl" aria-hidden>
              🏁
            </span>
          </NavButton>
        )}
      </header>

      {sim ? (
        <button
          onClick={() => setSim(null)}
          className="mx-3 mt-2 min-h-9 rounded-lg bg-amber-400 px-3 text-xs font-black uppercase tracking-wide text-black"
        >
          {t("simBadge")} · {t("simExit")}
        </button>
      ) : null}

      {/* ── Mapa fijo (izquierda) + distancias (derecha), fundidos ── */}
      <section className="relative min-h-0 flex-1 overflow-hidden">
        <HoleMiniMap
          tee={tee}
          green={green}
          fix={fix}
          distances={gd}
          padding={miniMapPadding}
          className="absolute inset-y-0 left-0 w-[64%]"
        />
        <div className="pointer-events-none absolute inset-y-0 left-[30%] w-[34%] bg-gradient-to-r from-transparent via-black/70 to-black" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-black to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black to-transparent" aria-hidden />
        <Distances
          className="absolute inset-y-0 right-0 w-[50%]"
          holeNumber={holeNumber}
          onSimulate={tee || greenCenter ? () => setSim(tee ?? greenCenter) : undefined}
          unit={unit}
          fix={fix}
          geoError={geoError}
          front={gd?.front.distanceM ?? null}
          center={gd?.center.distanceM ?? null}
          back={gd?.back.distanceM ?? null}
        />
      </section>

      {/* ── Golpes y putts ── */}
      <section className="flex flex-col gap-2 px-3">
        <Counter
          label={t("strokes")}
          hint={t("strokesHint")}
          value={score.strokes}
          big
          onMinus={() => update((r, now) => addStrokes(r, holeNumber, -1, now))}
          onPlus={() => update((r, now) => addStrokes(r, holeNumber, 1, now))}
          minusLabel={t("lessStroke")}
          plusLabel={t("moreStroke")}
        />
        <Counter
          label={t("putts")}
          value={score.putts}
          onMinus={() => update((r, now) => addPutts(r, holeNumber, -1, now))}
          onPlus={() => update((r, now) => addPutts(r, holeNumber, 1, now))}
          minusLabel={t("lessPutt")}
          plusLabel={t("morePutt")}
        />
      </section>

      {/* ── Tarjeta y mapa ── */}
      <nav className="grid grid-cols-2 gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <button
          onClick={() => setOverlay("card")}
          className="flex min-h-16 flex-col items-center justify-center rounded-2xl bg-white font-black text-ink active:bg-neutral-200"
        >
          <span className="text-lg leading-tight">{t("card")}</span>
          <span className="text-sm font-bold text-neutral-600 tabular">
            {tot.holesPlayed > 0 ? `${tot.strokes} (${formatVsPar(tot.vsPar)})` : "—"}
          </span>
        </button>
        <button
          onClick={() => setOverlay("map")}
          className="min-h-16 rounded-2xl border-2 border-white text-lg font-black active:bg-neutral-800"
        >
          🗺 {t("map")}
        </button>
      </nav>

      {overlay === "map" ? (
        <RoundMap
          tee={tee}
          green={green}
          distances={gd}
          fix={fix}
          unit={unit}
          holeNumber={holeNumber}
          onMovePlayer={sim ? setSim : undefined}
          onClose={() => setOverlay("none")}
        />
      ) : null}
    </div>
  );
}

function NavButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white text-white active:bg-neutral-800 disabled:opacity-20"
    >
      {children}
    </button>
  );
}

const fmt = (m: number | null, unit: DistanceUnit) => (m == null ? "—" : String(Math.round(metersTo(m, unit))));

/** Más allá de esto (en la unidad elegida) el jugador no está jugando este hoyo. */
const FAR_THRESHOLD = 999;

function Distances({
  className,
  holeNumber,
  onSimulate,
  unit,
  fix,
  geoError,
  front,
  center,
  back,
}: {
  className: string;
  holeNumber: number;
  /** Si se pasa, ofrece "simular que estoy en el tee" cuando no hay distancias útiles. */
  onSimulate?: () => void;
  unit: DistanceUnit;
  fix: GeoFix | null;
  geoError: LocationError | null;
  front: number | null;
  center: number | null;
  back: number | null;
}) {
  const t = useTranslations();
  const unitLabel = unit === "yd" ? t("common.yards") : t("common.meters");
  const level = fix ? accuracyLevel(fix.accuracyM) : null;
  const levelClass = { good: "bg-brand text-white", fair: "bg-amber-400 text-black", poor: "bg-danger text-white" };
  const col = `${className} flex flex-col justify-center pr-4 pl-1`;

  // Sin GPS: mensaje claro en lugar de números.
  if (!fix) {
    const denied = geoError?.code === "permission_denied";
    return (
      <div className={`${col} items-end gap-2 text-right`}>
        {!geoError ? <span className="size-8 animate-spin rounded-full border-4 border-neutral-600 border-t-white" aria-hidden /> : null}
        <p className="text-lg font-bold leading-snug">
          {denied ? t("player.gpsDenied") : geoError ? t("player.gpsUnavailable") : t("player.waitingGps")}
        </p>
        {denied ? <p className="text-xs text-neutral-400">{t("player.gpsDeniedHelp")}</p> : null}
        {geoError && onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </div>
    );
  }

  const gpsPill = (
    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${level ? levelClass[level] : ""}`}>
      {t("distances.accuracy", { accuracy: Math.round(fix.accuracyM) })}
    </span>
  );

  // Lejos del hoyo (en casa, en el estacionamiento, en otro hoyo): números gigantes no sirven.
  const ref = center ?? front ?? back;
  if (ref != null && metersTo(ref, unit) > FAR_THRESHOLD) {
    const km = (ref / 1000).toLocaleString("es-AR", { maximumFractionDigits: ref < 10_000 ? 1 : 0 });
    return (
      <div className={`${col} items-end gap-2 text-right`} aria-live="polite">
        <p className="text-sm font-bold uppercase leading-tight tracking-wide text-neutral-400">{t("player.farTitle", { hole: holeNumber })}</p>
        <p className="text-4xl font-black tabular">{t("player.km", { distance: km })}</p>
        <p className="text-xs text-neutral-400">{t("player.farHelp")}</p>
        {gpsPill}
        {onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </div>
    );
  }

  // Tamaño según la cantidad de dígitos: nunca se corta (p. ej. 1000+ en metros/yardas).
  const size = (v: string, big: boolean) =>
    big ? (v.length <= 3 ? "text-[min(19vw,11dvh)]" : "text-[min(14vw,8dvh)]") : v.length <= 3 ? "text-[min(12vw,7dvh)]" : "text-[min(9vw,5.5dvh)]";

  const row = (label: string, value: string, big = false) => (
    <div className="flex flex-col items-end">
      <span className={`font-bold uppercase tracking-wide ${big ? "text-sm text-amber-200" : "text-xs text-neutral-400"}`}>{label}</span>
      <span className="flex items-baseline">
        <span className={`font-black leading-[0.95] tabular ${size(value, big)} ${big ? "text-amber-300" : ""}`}>{value}</span>
        <span className={`ml-1 font-bold ${big ? "text-base text-amber-200/80" : "text-sm text-neutral-500"}`}>{unitLabel}</span>
      </span>
    </div>
  );

  return (
    <div className={`${col} items-end gap-[min(2.5dvh,1rem)]`} aria-live="polite">
      {row(t("distances.back"), fmt(back, unit))}
      {row(t("distances.center"), fmt(center, unit), true)}
      {row(t("distances.front"), fmt(front, unit))}
      <div className="mt-1">{gpsPill}</div>
    </div>
  );
}

function Counter({
  label,
  hint,
  value,
  big = false,
  onMinus,
  onPlus,
  minusLabel,
  plusLabel,
}: {
  label: string;
  hint?: string;
  value: number;
  big?: boolean;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
}) {
  const btn = `flex shrink-0 items-center justify-center rounded-2xl font-black active:scale-95 transition-transform ${big ? "h-16 w-20 text-4xl" : "h-14 w-16 text-3xl"}`;
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-neutral-900 p-2">
      <span className="flex flex-1 flex-col pl-2">
        <span className={`font-bold uppercase tracking-wide text-neutral-300 ${big ? "text-xl" : "text-lg"}`}>{label}</span>
        {hint ? <span className="text-xs font-medium text-neutral-500">{hint}</span> : null}
      </span>
      <button onClick={onMinus} disabled={value === 0} aria-label={minusLabel} className={`${btn} bg-neutral-700 text-white disabled:opacity-30`}>
        −
      </button>
      <span
        className={`w-14 text-center font-black tabular ${big ? "text-5xl" : "text-4xl"} ${value === 0 ? "text-neutral-600" : ""}`}
        aria-live="polite"
      >
        {value}
      </span>
      <button onClick={onPlus} aria-label={plusLabel} className={`${btn} bg-white text-ink`}>
        +
      </button>
    </div>
  );
}

function SimulateButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("player");
  return (
    <button onClick={onClick} className="mt-2 min-h-12 w-full rounded-xl border-2 border-amber-400 px-2 text-sm font-black leading-tight text-amber-300 active:bg-neutral-900">
      {t("simulate")}
    </button>
  );
}
