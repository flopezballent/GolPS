"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
import { IconChevronLeft, IconChevronRight, IconFit } from "@/components/ui/Icons";
import { useLocation } from "@/lib/location/useLocation";
import { loadRound, saveRound } from "@/lib/player/store";
import { downloadRound } from "@/lib/player/remote";
import { scheduleSync } from "@/lib/player/sync";
import { useUnit } from "@/lib/player/useUnit";
import { useWakeLock } from "@/lib/player/useWakeLock";
import { TeeDot } from "@/lib/player/tees";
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
    // En el dispositivo; si no está (p. ej. jugada en otro teléfono), se baja de la cuenta.
    loadRound(roundId)
      .then((r) => r ?? downloadRound(roundId))
      .then((r) => alive && setRound(r ?? null));
    return () => {
      alive = false;
    };
  }, [roundId]);

  /** Aplica un cambio a la ronda y lo persiste en el dispositivo. */
  function update(fn: (r: Round, now: number) => Round) {
    if (!round) return;
    const next = fn(round, Date.now());
    setRound(next);
    void saveRound(next).then(() => scheduleSync(next));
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
          void saveRound(r).then(() => scheduleSync(r, 0));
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
      {/* ── Encabezado compacto: ‹ Hoyo N · Par · Hcp › ── */}
      <header className="flex items-center gap-1 px-2 pb-1 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <NavButton label={`${t("hole")} ${prev ?? ""}`} disabled={prev == null} onClick={() => prev != null && go(prev)}>
          <IconChevronLeft width={26} height={26} />
        </NavButton>
        <div className="flex min-w-0 flex-1 items-baseline justify-center gap-2">
          {round.tee ? (
            <span className="self-center" title={t("teeLabel", { tee: t(`tees.${round.tee}`) })}>
              <TeeDot tee={round.tee} />
            </span>
          ) : null}
          <h1 className="shrink-0 text-2xl font-black leading-none tracking-tight">
            {t("hole")} {holeNumber}
          </h1>
          <p className="truncate text-sm font-bold text-neutral-400">
            {t("par")} {hole?.par ?? "—"}
            {hole?.handicap ? ` · Hcp ${hole.handicap}` : ""}
            <span className="font-medium text-neutral-600"> · {index}/{round.holeOrder.length}</span>
          </p>
        </div>
        {next != null ? (
          <NavButton label={`${t("hole")} ${next}`} onClick={() => go(next)}>
            <IconChevronRight width={26} height={26} />
          </NavButton>
        ) : (
          <NavButton label={t("card")} onClick={() => setOverlay("card")}>
            <span className="text-xl" aria-hidden>
              🏁
            </span>
          </NavButton>
        )}
      </header>

      {/* ── Mapa fijo (izquierda) + distancias (derecha), fundidos ── */}
      <section className="relative min-h-0 flex-1 overflow-hidden">
        <HoleMiniMap tee={tee} green={green} fix={fix} distances={gd} className="absolute inset-y-0 left-0 w-[64%]" />
        {/* El minimapa es fijo: tocarlo abre el mapa a pantalla completa. */}
        <button
          onClick={() => setOverlay("map")}
          aria-label={t("openMap")}
          className="absolute inset-y-0 left-0 z-[5] w-[58%] active:bg-white/5"
        >
          <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white/90">
            <IconFit width={13} height={13} /> {t("expandMap")}
          </span>
        </button>
        <div
          className="pointer-events-none absolute inset-y-0 left-[30%] w-[36%] bg-gradient-to-r from-transparent via-black/70 via-60% to-black to-90%"
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-black to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-black to-transparent" aria-hidden />
        {sim ? (
          <button
            onClick={() => setSim(null)}
            aria-label={`${t("simBadge")} · ${t("simExit")}`}
            className="absolute right-2 top-2 z-10 flex min-h-10 items-center gap-1 rounded-full bg-amber-400 px-3 text-[11px] font-black uppercase tracking-wide text-black shadow-lg"
          >
            {t("simBadge")} <span aria-hidden>✕</span>
          </button>
        ) : null}
        <Distances
          className={`absolute inset-y-0 right-0 w-[50%] ${sim ? "pt-12" : ""}`}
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

      {/* ── Golpes y putts, lado a lado ── */}
      <section className="grid grid-cols-2 gap-2 px-2 pt-2">
        <Counter
          label={t("strokes")}
          hint={t("strokesHint")}
          value={score.strokes}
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

      {/* ── Tarjeta ── */}
      <nav className="px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        <button
          onClick={() => setOverlay("card")}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-base font-black text-ink active:bg-neutral-200"
        >
          {t("card")}
          <span className="text-sm font-bold text-neutral-500 tabular">
            {tot.holesPlayed > 0 ? `${tot.strokes} (${formatVsPar(tot.vsPar)})` : ""}
          </span>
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
          par={hole?.par ?? null}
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
      className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white active:bg-neutral-700 disabled:opacity-25"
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
  const col = `${className} flex flex-col justify-center pr-3 pl-1`;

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
    big ? (v.length <= 3 ? "text-[min(15vw,8.5dvh)]" : "text-[min(11vw,6.5dvh)]") : v.length <= 3 ? "text-[min(9.5vw,5.5dvh)]" : "text-[min(7.5vw,4.5dvh)]";

  const row = (label: string, value: string, big = false) => (
    <div className="flex flex-col items-end">
      <span className={`text-[11px] font-bold uppercase tracking-wider ${big ? "text-amber-200" : "text-neutral-400"}`}>{label}</span>
      <span className="flex items-baseline">
        <span className={`font-black leading-none tabular ${size(value, big)} ${big ? "text-amber-300" : ""}`}>{value}</span>
        <span className={`ml-1 text-xs font-bold ${big ? "text-amber-200/80" : "text-neutral-500"}`}>{unitLabel}</span>
      </span>
    </div>
  );

  return (
    <div className={`${col} items-end gap-[min(2dvh,0.75rem)]`} aria-live="polite">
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
  onMinus,
  onPlus,
  minusLabel,
  plusLabel,
}: {
  label: string;
  hint?: string;
  value: number;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
}) {
  const btn = "flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl font-black transition-transform active:scale-95";
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-neutral-900 p-2">
      <div className="flex items-baseline justify-between gap-1 px-1">
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">{label}</span>
        {hint ? <span className="truncate text-[10px] font-medium text-neutral-500">{hint}</span> : null}
      </div>
      <div className="flex items-center justify-between gap-1">
        <button onClick={onMinus} disabled={value === 0} aria-label={minusLabel} className={`${btn} bg-neutral-700 text-white disabled:opacity-30`}>
          −
        </button>
        <span className={`min-w-8 text-center text-4xl font-black tabular ${value === 0 ? "text-neutral-600" : ""}`} aria-live="polite">
          {value}
        </span>
        <button onClick={onPlus} aria-label={plusLabel} className={`${btn} bg-white text-ink`}>
          +
        </button>
      </div>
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
