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
import { IconChevronLeft, IconChevronRight, IconClose, IconFit, IconFlag } from "@/components/ui/Icons";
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

  if (round === undefined) return <div className="fixed inset-0 bg-augusta" aria-busy />;
  if (round === null) {
    return (
      <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
        <p className="font-display text-2xl font-bold">{t("notFound")}</p>
        <Link href="/play" className="flex h-14 items-center rounded-[16px] bg-gold px-6 text-lg font-bold text-ink">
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
    <div className="fixed inset-0 flex flex-col bg-augusta text-cream">
      {/* ── Encabezado: ‹ Hoyo N / PAR · HCP · n/18 › ── */}
      <header className="flex items-center justify-between gap-2 px-3 pb-3 pt-[max(0.875rem,env(safe-area-inset-top))]">
        <NavButton label={`${t("hole")} ${prev ?? ""}`} disabled={prev == null} onClick={() => prev != null && go(prev)}>
          <IconChevronLeft width={22} height={22} strokeWidth={2.4} />
        </NavButton>
        <div className="flex min-w-0 flex-col items-center gap-0.5">
          <h1 className="font-display text-[30px] font-bold leading-none">
            {t("hole")} {holeNumber}
          </h1>
          <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold uppercase tracking-[0.06em] text-cream/80">
            {round.tee ? (
              <span title={t("teeLabel", { tee: t(`tees.${round.tee}`) })}>
                <TeeDot tee={round.tee} size={10} />
              </span>
            ) : null}
            <span>
              {t("par")} {hole?.par ?? "—"}
              {hole?.handicap ? ` · Hcp ${hole.handicap}` : ""} ·{" "}
              <span className="text-gold">
                {index}/{round.holeOrder.length}
              </span>
            </span>
          </p>
        </div>
        {next != null ? (
          <NavButton label={`${t("hole")} ${next}`} onClick={() => go(next)}>
            <IconChevronRight width={22} height={22} strokeWidth={2.4} />
          </NavButton>
        ) : (
          <NavButton label={t("card")} onClick={() => setOverlay("card")}>
            <IconFlag width={22} height={22} strokeWidth={2.2} />
          </NavButton>
        )}
      </header>

      {/* ── Mapa fijo con las distancias encima (degradé hacia augusta-deep) ── */}
      <section className="relative mx-3 min-h-0 flex-1 overflow-hidden rounded-[22px] bg-augusta-deep">
        <HoleMiniMap tee={tee} green={green} fix={fix} distances={gd} className="absolute inset-0" fadeRight={0.48} />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[52%] bg-[linear-gradient(90deg,rgba(0,61,43,0)_0%,rgba(0,61,43,0.88)_38%,#003D2B_100%)]"
          aria-hidden
        />
        {/* El minimapa es fijo: tocarlo abre el mapa a pantalla completa. */}
        <button onClick={() => setOverlay("map")} aria-label={t("openMap")} className="absolute inset-y-0 left-0 z-[5] w-[50%] active:bg-white/5">
          <span className="absolute bottom-3 left-3 flex h-10 items-center gap-2 rounded-full bg-black/55 px-3.5 text-[13px] font-bold uppercase tracking-[0.08em] text-cream">
            <IconFit width={16} height={16} strokeWidth={2.4} /> {t("expandMap")}
          </span>
        </button>
        {sim ? (
          <button
            onClick={() => setSim(null)}
            aria-label={`${t("simBadge")} · ${t("simExit")}`}
            className="absolute right-3 top-3 z-10 flex min-h-10 items-center gap-1.5 rounded-full bg-gold px-3 text-xs font-extrabold uppercase tracking-[0.08em] text-ink"
          >
            {t("simBadge")} <IconClose width={14} height={14} strokeWidth={2.8} />
          </button>
        ) : null}
        <Distances
          className={`absolute inset-y-0 right-0 w-[52%] ${sim ? "pt-14" : ""}`}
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
      <section className="grid grid-cols-2 gap-2.5 px-3 pb-2.5 pt-3">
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
      <nav className="px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        <button
          onClick={() => setOverlay("card")}
          className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[16px] bg-gold text-ink active:brightness-90"
        >
          <span className="font-display text-xl font-bold">{t("card")}</span>
          {tot.holesPlayed > 0 ? (
            <span className="text-sm font-bold text-ink/70 tabular">
              {tot.strokes} ({formatVsPar(tot.vsPar)})
            </span>
          ) : null}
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
      className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-black/20 text-cream active:bg-black/30 disabled:opacity-45"
    >
      {children}
    </button>
  );
}

const fmt = (m: number | null, unit: DistanceUnit) => (m == null ? "—" : String(Math.round(metersTo(m, unit))));

/** Más allá de esto (en la unidad elegida) el jugador no está jugando este hoyo. */
const FAR_THRESHOLD = 999;

const label = "text-xs font-bold uppercase tracking-[0.22em]";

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
  const dot = { good: "bg-[#7EE2A8]", fair: "bg-gold", poor: "bg-[#F87171]" };
  // pb: deja libre el ícono ⓘ de los créditos del mapa (abajo a la derecha).
  const col = `${className} flex flex-col items-end justify-center pb-10 pl-1 pr-4 text-right`;

  // Sin GPS: mensaje claro en lugar de números.
  if (!fix) {
    const denied = geoError?.code === "permission_denied";
    return (
      <div className={`${col} gap-2`}>
        {!geoError ? <span className="size-8 animate-spin rounded-full border-4 border-cream/25 border-t-cream" aria-hidden /> : null}
        <p className="font-display text-lg font-bold leading-snug">
          {denied ? t("player.gpsDenied") : geoError ? t("player.gpsUnavailable") : t("player.waitingGps")}
        </p>
        {denied ? <p className="text-xs text-cream/75">{t("player.gpsDeniedHelp")}</p> : null}
        {geoError && onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </div>
    );
  }

  const gpsChip = (
    <span className="flex h-[30px] items-center gap-1.5 rounded-full border border-cream/50 px-3 text-[13px] font-bold tabular">
      <span className={`size-2 rounded-full ${level ? dot[level] : ""}`} aria-hidden />
      {t("distances.accuracy", { accuracy: Math.round(fix.accuracyM) })}
    </span>
  );

  // Lejos del hoyo (en casa, en el estacionamiento, en otro hoyo): números gigantes no sirven.
  const ref = center ?? front ?? back;
  if (ref != null && metersTo(ref, unit) > FAR_THRESHOLD) {
    const km = (ref / 1000).toLocaleString("es-AR", { maximumFractionDigits: ref < 10_000 ? 1 : 0 });
    return (
      <div className={`${col} gap-2`} aria-live="polite">
        <p className={`${label} leading-tight text-cream/85`}>{t("player.farTitle", { hole: holeNumber })}</p>
        <p className="text-[40px] font-extrabold leading-none tracking-tight tabular">{t("player.km", { distance: km })}</p>
        <p className="font-display text-sm italic text-cream/75">{t("player.farHelp")}</p>
        {gpsChip}
        {onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </div>
    );
  }

  // Tamaño según dígitos y pantalla: nunca se corta (92/48 px en un teléfono común).
  const size = (v: string, big: boolean) =>
    big
      ? v.length <= 3
        ? "text-[min(var(--text-yardage-xl),23vw,11dvh)]"
        : "text-[min(64px,16vw,8dvh)]"
      : v.length <= 3
        ? "text-[min(var(--text-yardage),12vw,6dvh)]"
        : "text-[min(36px,9vw,4.5dvh)]";

  const row = (name: string, value: string, big = false) => (
    <div className="flex flex-col items-end">
      <span className={big ? `${label} text-[13px] font-extrabold text-gold` : `${label} text-cream/85`}>{name}</span>
      <span className="flex items-baseline gap-1">
        <span className={`font-extrabold tabular ${size(value, big)} ${big ? "leading-[0.95] tracking-[-0.03em] text-gold" : "leading-none tracking-[-0.02em]"}`}>
          {value}
        </span>
        <span className={big ? "text-base font-bold text-gold" : "text-sm font-semibold text-cream/75"}>{unitLabel}</span>
      </span>
    </div>
  );

  return (
    <div className={`${col} gap-[min(18px,2.2dvh)]`} aria-live="polite">
      {row(t("distances.back"), fmt(back, unit))}
      {row(t("distances.center"), fmt(center, unit), true)}
      {row(t("distances.front"), fmt(front, unit))}
      <div className="mt-1.5">{gpsChip}</div>
    </div>
  );
}

function Counter({
  label: name,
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
  const btn = "flex size-12 shrink-0 items-center justify-center rounded-[14px] text-2xl transition-transform active:scale-95";
  return (
    <div className="flex flex-col gap-1.5 rounded-[18px] bg-black/20 p-2.5">
      <div className="flex items-baseline justify-between gap-1 px-1">
        <span className="text-xs font-bold uppercase tracking-[0.18em]">{name}</span>
        {hint ? <span className="truncate text-[11px] text-cream/70">{hint}</span> : null}
      </div>
      <div className="flex items-center justify-between">
        <button
          onClick={onMinus}
          disabled={value === 0}
          aria-label={minusLabel}
          className={`${btn} border border-cream/35 font-semibold text-cream disabled:opacity-35`}
        >
          −
        </button>
        <span className={`text-counter font-extrabold tracking-tight tabular ${value === 0 ? "text-cream/40" : ""}`} aria-live="polite">
          {value}
        </span>
        <button onClick={onPlus} aria-label={plusLabel} className={`${btn} bg-cream text-[26px] font-bold text-augusta`}>
          +
        </button>
      </div>
    </div>
  );
}

function SimulateButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("player");
  return (
    <button
      onClick={onClick}
      className="mt-2 min-h-12 w-full rounded-[16px] border-[1.5px] border-gold px-2 text-sm font-bold leading-tight text-gold active:bg-black/10"
    >
      {t("simulate")}
    </button>
  );
}
