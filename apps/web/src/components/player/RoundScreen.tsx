"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  // Paneles que flotan sobre el mapa: se miden en vivo para ubicar las distancias y encuadrar el
  // mapa en el espacio libre, sea cual sea el tamaño de la pantalla.
  const headerRef = useRef<HTMLElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [chrome, setChrome] = useState({ top: 96, bottom: 214 });
  useLayoutEffect(() => {
    const h = headerRef.current;
    const b = bottomRef.current;
    if (!h || !b) return;
    const measure = () => {
      const top = Math.round(h.getBoundingClientRect().bottom);
      const bottom = Math.round(window.innerHeight - b.getBoundingClientRect().top);
      setChrome((c) => (c.top === top && c.bottom === bottom ? c : { top, bottom }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(h);
    ro.observe(b);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  });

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

  // Paneles que flotan sobre el mapa: vidrio esmerilado (fondo translúcido + desenfoque).
  const glass = "border border-cream/10 bg-augusta-deep/55 backdrop-blur-md";
  // Fila sobre el bloque inferior para "Ampliar" (derecha) y los créditos ⓘ (izquierda).
  const ROW = 56;

  return (
    <div className="fixed inset-0 overflow-hidden bg-augusta-deep text-cream">
      {/* ── Mapa a pantalla completa, de fondo ── */}
      <HoleMiniMap
        tee={tee}
        green={green}
        fix={fix}
        distances={gd}
        className="absolute inset-0"
        fadeRight={0.46}
        padTop={chrome.top + 24}
        padBottom={chrome.bottom + ROW + 12}
        attributionBottom={chrome.bottom + 12}
        attributionLeft
      />
      {/* Viñetas arriba y abajo para que los paneles se lean sobre cualquier imagen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-augusta-deep/70 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-augusta-deep/80 to-transparent" aria-hidden />

      {/* Tocar cualquier parte libre del mapa abre el mapa completo */}
      {/* (oculto para lectores de pantalla: "Ampliar" hace lo mismo) */}
      <button onClick={() => setOverlay("map")} aria-hidden="true" tabIndex={-1} className="absolute inset-0 z-[1]" />
      <button
        onClick={() => setOverlay("map")}
        aria-label={t("openMap")}
        style={{ bottom: chrome.bottom + 8 }}
        className={`absolute right-3 z-10 flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-bold uppercase tracking-[0.08em] ${glass}`}
      >
        <IconFit width={16} height={16} strokeWidth={2.4} /> {t("expandMap")}
      </button>

      {/* ── Arriba: ‹ Hoyo N / PAR · HCP · n/18 › ── */}
      <header ref={headerRef} className="absolute inset-x-0 top-0 z-10 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className={`flex items-center justify-between gap-2 rounded-[22px] p-1.5 ${glass}`}>
          <NavButton label={`${t("hole")} ${prev ?? ""}`} disabled={prev == null} onClick={() => prev != null && go(prev)}>
            <IconChevronLeft width={22} height={22} strokeWidth={2.4} />
          </NavButton>
          <div className="flex min-w-0 flex-col items-center gap-0.5">
            <h1 className="font-display text-[30px] font-bold leading-none [@media(max-height:640px)]:text-[26px]">
              {t("hole")} {holeNumber}
            </h1>
            <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold uppercase tracking-[0.06em] text-cream/85">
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
        </div>
      </header>

      {sim ? (
        <button
          onClick={() => setSim(null)}
          aria-label={`${t("simBadge")} · ${t("simExit")}`}
          style={{ top: chrome.top + 8 }}
          className="absolute right-3 z-10 flex min-h-10 items-center gap-1.5 rounded-full bg-gold px-3 text-xs font-extrabold uppercase tracking-[0.08em] text-ink"
        >
          {t("simBadge")} <IconClose width={14} height={14} strokeWidth={2.8} />
        </button>
      ) : null}

      {fix ? <GpsChip accuracyM={fix.accuracyM} className={`absolute left-12 z-10 ${glass}`} style={{ bottom: chrome.bottom + 13 }} /> : null}

      {/* ── Derecha: distancias en un panel translúcido ── */}
      <Distances
        className="absolute right-3 z-10 flex max-w-[56%] items-center"
        style={{ top: chrome.top + (sim ? 56 : 8), bottom: chrome.bottom + ROW }}
        panelClass={`rounded-[22px] px-4 py-3.5 ${glass}`}
        holeNumber={holeNumber}
        onSimulate={tee || greenCenter ? () => setSim(tee ?? greenCenter) : undefined}
        unit={unit}
        fix={fix}
        geoError={geoError}
        front={gd?.front.distanceM ?? null}
        center={gd?.center.distanceM ?? null}
        back={gd?.back.distanceM ?? null}
      />

      {/* ── Abajo: golpes, putts y tarjeta ── */}
      <div ref={bottomRef} className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] [@media(max-height:640px)]:gap-2">
        <section className="grid grid-cols-2 gap-2.5">
          <Counter
            glass={glass}
            label={t("strokes")}
            hint={t("strokesHint")}
            value={score.strokes}
            onMinus={() => update((r, now) => addStrokes(r, holeNumber, -1, now))}
            onPlus={() => update((r, now) => addStrokes(r, holeNumber, 1, now))}
            minusLabel={t("lessStroke")}
            plusLabel={t("moreStroke")}
          />
          <Counter
            glass={glass}
            label={t("putts")}
            value={score.putts}
            onMinus={() => update((r, now) => addPutts(r, holeNumber, -1, now))}
            onPlus={() => update((r, now) => addPutts(r, holeNumber, 1, now))}
            minusLabel={t("lessPutt")}
            plusLabel={t("morePutt")}
          />
        </section>
        <button
          onClick={() => setOverlay("card")}
          className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[16px] bg-gold text-ink shadow-lg active:brightness-90 [@media(max-height:640px)]:h-12"
        >
          <span className="font-display text-xl font-bold">{t("card")}</span>
          {tot.holesPlayed > 0 ? (
            <span className="text-sm font-bold text-ink/70 tabular">
              {tot.strokes} ({formatVsPar(tot.vsPar)})
            </span>
          ) : null}
        </button>
      </div>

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
      className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-black/25 text-cream active:bg-black/40 disabled:opacity-45"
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
  style,
  panelClass,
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
  style?: React.CSSProperties;
  /** Estilo del panel que envuelve las distancias (p. ej. vidrio esmerilado). */
  panelClass: string;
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
  const wrap = (children: React.ReactNode, gap: string, live = false) => (
    <div className={className} style={style}>
      <div className={`flex max-h-full flex-col items-end overflow-hidden text-right ${gap} ${panelClass}`} aria-live={live ? "polite" : undefined}>
        {children}
      </div>
    </div>
  );

  // Sin GPS: mensaje claro en lugar de números.
  if (!fix) {
    const denied = geoError?.code === "permission_denied";
    return wrap(
      <>
        {!geoError ? <span className="size-8 animate-spin rounded-full border-4 border-cream/25 border-t-cream" aria-hidden /> : null}
        <p className="font-display text-lg font-bold leading-snug">
          {denied ? t("player.gpsDenied") : geoError ? t("player.gpsUnavailable") : t("player.waitingGps")}
        </p>
        {denied ? <p className="text-xs text-cream/80">{t("player.gpsDeniedHelp")}</p> : null}
        {geoError && onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </>,
      "gap-2",
    );
  }

  // Lejos del hoyo (en casa, en el estacionamiento, en otro hoyo): números gigantes no sirven.
  const ref = center ?? front ?? back;
  if (ref != null && metersTo(ref, unit) > FAR_THRESHOLD) {
    const km = (ref / 1000).toLocaleString("es-AR", { maximumFractionDigits: ref < 10_000 ? 1 : 0 });
    return wrap(
      <>
        <p className={`${label} leading-tight text-cream/90`}>{t("player.farTitle", { hole: holeNumber })}</p>
        <p className="text-[40px] font-extrabold leading-none tracking-tight tabular">{t("player.km", { distance: km })}</p>
        <p className="font-display text-sm italic text-cream/85">{t("player.farHelp")}</p>
        {onSimulate ? <SimulateButton onClick={onSimulate} /> : null}
      </>,
      "gap-2",
      true,
    );
  }

  // Tamaño según dígitos y pantalla: nunca se corta (92/48 px en un teléfono común).
  const size = (v: string, big: boolean) =>
    big
      ? v.length <= 3
        ? "text-[min(var(--text-yardage-xl),21vw,9dvh)]"
        : "text-[min(64px,16vw,8dvh)]"
      : v.length <= 3
        ? "text-[min(var(--text-yardage),11vw,5dvh)]"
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

  return wrap(
    <>
      {row(t("distances.back"), fmt(back, unit))}
      {row(t("distances.center"), fmt(center, unit), true)}
      {row(t("distances.front"), fmt(front, unit))}
    </>,
    "gap-[min(14px,1.8dvh)]",
    true,
  );
}

/** Precisión del GPS: punto verde / dorado / rojo según la calidad de la señal. */
function GpsChip({ accuracyM, className, style }: { accuracyM: number; className: string; style?: React.CSSProperties }) {
  const t = useTranslations();
  const level = accuracyLevel(accuracyM);
  const dot = { good: "bg-[#7EE2A8]", fair: "bg-gold", poor: "bg-[#F87171]" }[level];
  return (
    <span style={style} className={`flex h-[30px] items-center gap-1.5 rounded-full px-3 text-[13px] font-bold tabular ${className}`}>
      <span className={`size-2 rounded-full ${dot}`} aria-hidden />
      {t("distances.accuracy", { accuracy: Math.round(accuracyM) })}
    </span>
  );
}

function Counter({
  glass,
  label: name,
  hint,
  value,
  onMinus,
  onPlus,
  minusLabel,
  plusLabel,
}: {
  glass: string;
  label: string;
  hint?: string;
  value: number;
  onMinus: () => void;
  onPlus: () => void;
  minusLabel: string;
  plusLabel: string;
}) {
  const btn =
    "flex size-12 shrink-0 items-center justify-center rounded-[14px] text-2xl transition-transform active:scale-95 [@media(max-height:640px)]:size-11";
  return (
    <div className={`flex flex-col gap-1.5 rounded-[18px] p-2.5 [@media(max-height:640px)]:gap-1 [@media(max-height:640px)]:p-2 ${glass}`}>
      <div className="flex items-baseline justify-between gap-1 px-1">
        <span className="text-xs font-bold uppercase tracking-[0.18em]">{name}</span>
        {hint ? <span className="truncate text-[11px] text-cream/80">{hint}</span> : null}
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
        <span
          className={`text-counter font-extrabold tracking-tight tabular [@media(max-height:640px)]:text-[32px] ${value === 0 ? "text-cream/40" : ""}`}
          aria-live="polite"
        >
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
