"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  addPutts,
  addStrokes,
  adjacentHole,
  finishRound,
  formatVsPar,
  getScore,
  goToHole,
  greenDistances,
  haversineMeters,
  holeOf,
  markShot,
  metersTo,
  polygonCentroid,
  shotsOf,
  teeFor,
  totals,
  undoLastShot,
  type DistanceUnit,
  type GeoFix,
  type GpsNotice,
  type LatLng,
  type LocationError,
  type Round,
} from "@golps/core";
import { IconChevronLeft, IconChevronRight, IconClose, IconExit, IconFlag, IconPin, IconTip } from "@/components/ui/Icons";
import { useGpsNotice } from "@/lib/location/useGpsNotice";
import { useLocation } from "@/lib/location/useLocation";
import { getPlayerSession } from "@/lib/player/session";
import { isRoundOf, loadRound, saveRound, setCurrentRoundId } from "@/lib/player/store";
import { downloadRound } from "@/lib/player/remote";
import { scheduleSync } from "@/lib/player/sync";
import { useUnit } from "@/lib/player/useUnit";
import { useWakeLock } from "@/lib/player/useWakeLock";
import { ROUND_UPDATED_EVENT } from "@/lib/player/promptedShot";
import { useShotPrompt } from "@/lib/native/useShotPrompt";
import { TeeDot } from "@/lib/player/tees";
import { ExitSheet } from "./ExitSheet";
import { GpsNoticeLine } from "./GpsNoticeLine";
import { HoleMiniMap } from "./HoleMiniMap";
import { RoundMap } from "./RoundMap";
import { Scorecard } from "./Scorecard";
import { TipsSheet } from "./TipsSheet";

/** Precisión suficiente para marcar un golpe y cuánto esperar una mejor (si no la hay). */
const GOOD_ACCURACY_M = 15;
const MAX_SHOT_WAIT_MS = 3000;

/** Devuelve la lectura actual si es precisa; si no, espera una mejor hasta MAX_SHOT_WAIT_MS. */
function waitForAccurateFix(get: () => GeoFix | null): Promise<GeoFix | null> {
  const start = Date.now();
  return new Promise((resolve) => {
    const tick = () => {
      const f = get();
      if ((f && f.accuracyM <= GOOD_ACCURACY_M) || Date.now() - start >= MAX_SHOT_WAIT_MS) return resolve(f);
      setTimeout(tick, 250);
    };
    tick();
  });
}

type Overlay = "none" | "map" | "card" | "exit";

export function RoundScreen({ roundId }: { roundId: string }) {
  const t = useTranslations("player");
  const [round, setRound] = useState<Round | null | undefined>(undefined);
  const [overlay, setOverlay] = useState<Overlay>("none");
  const router = useRouter();
  const [unit] = useUnit();
  // En la app de iPhone sigue con el teléfono bloqueado; al terminar la ronda se apaga.
  const { fix: gpsFix, error: geoError } = useLocation(round?.status === "in_progress", { background: true });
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
  // Aviso sutil de baja precisión (no en modo prueba: ahí la posición es simulada).
  const gpsWarn = useGpsNotice(sim ? null : gpsFix, round?.status === "in_progress");
  const fix: GeoFix | null = sim ? { ...sim, accuracyM: 3, timestamp: 0 } : gpsFix;

  // "Marcar golpe": si el GPS está impreciso, espera unos segundos una lectura mejor.
  const fixRef = useRef(fix);
  const roundRef = useRef(round);
  useEffect(() => {
    fixRef.current = fix;
    roundRef.current = round;
  });
  // App de iPhone: si te detenés con el teléfono bloqueado, aviso «¿Registrar golpe?».
  const shotMarkedAt = useShotPrompt(round, sim ? null : gpsFix, !sim);
  // Golpes anotados desde ese aviso (fuera de esta pantalla): traer la ronda actualizada.
  useEffect(() => {
    const onUpdated = (e: Event) => {
      const r = (e as CustomEvent<Round>).detail;
      if (r.id !== roundId) return;
      setRound(r);
      const last = getScore(r, r.currentHole).shots?.at(-1);
      if (last) shotMarkedAt(last);
    };
    window.addEventListener(ROUND_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(ROUND_UPDATED_EVENT, onUpdated);
  });
  const [pendingShot, setPendingShot] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  // Aviso "Golpe N marcado · Deshacer" durante unos segundos después de marcar.
  const [justMarked, setJustMarked] = useState<{ hole: number; n: number } | null>(null);

  useEffect(() => {
    let alive = true;
    // En el dispositivo; si no está (p. ej. jugada en otro teléfono), se baja de la cuenta.
    (async () => {
      const session = await getPlayerSession();
      const local = await loadRound(roundId);
      const mine = local && session && isRoundOf(local, session.userId) ? local : null;
      const r = mine ?? (await downloadRound(roundId));
      if (alive) setRound(r ?? null);
    })();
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

  /** Marca el golpe donde está el jugador (suma 1 al contador de golpes). */
  async function markHere(hole: number) {
    if (!fixRef.current || pendingShot) return;
    setPendingShot(true);
    const at = await waitForAccurateFix(() => fixRef.current);
    setPendingShot(false);
    const current = roundRef.current;
    if (!at || !current) return;
    const n = getScore(current, hole).strokes + 1;
    const next = markShot(current, hole, { lat: at.lat, lng: at.lng, accuracyM: Math.round(at.accuracyM) }, Date.now());
    if (next === current) return;
    setRound(next);
    void saveRound(next).then(() => scheduleSync(next));
    shotMarkedAt(at);
    setJustMarked({ hole, n });
  }

  useEffect(() => {
    if (!justMarked) return;
    const id = setTimeout(() => setJustMarked(null), 4000);
    return () => clearTimeout(id);
  }, [justMarked]);

  /** Cambia de hoyo; en modo prueba, el jugador simulado salta al tee del hoyo nuevo. */
  function go(n: number) {
    update((r, now) => goToHole(r, n, now));
    if (sim && round) {
      const h = holeOf(round, n);
      const start = h?.tee ?? (h?.green && h.green.length >= 3 ? polygonCentroid(h.green) : null);
      if (start) setSim(start);
    }
  }

  /** Cierra la ronda; la pantalla pasa a la tarjeta final. */
  function finish(r: Round) {
    setRound(r);
    setCurrentRoundId(null);
    void saveRound(r).then(() => scheduleSync(r, 0));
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
      />
    );
  }

  const holeNumber = round.currentHole;
  const hole = holeOf(round, holeNumber);
  // Salida del color elegido (o la principal si el hoyo no la tiene). `null`: rondas guardadas
  // con el formato anterior (3 puntos) no tienen tee/green.
  const tee = hole ? teeFor(hole, round.tee) : null;
  const green = hole?.green && hole.green.length >= 3 ? hole.green : null;
  const greenCenter = green ? polygonCentroid(green) : null;
  const gd = fix && green ? greenDistances(fix, green) : null;
  const prev = adjacentHole(round, holeNumber, -1);
  const next = adjacentHole(round, holeNumber, 1);
  const index = round.holeOrder.indexOf(holeNumber) + 1;
  const score = getScore(round, holeNumber);
  const tot = totals(round);
  const shots = shotsOf(round, holeNumber);
  const lastShot = shots[shots.length - 1] ?? null;
  const lastShotM = lastShot && fix ? haversineMeters(lastShot, fix) : null;

  // Paneles que flotan sobre el mapa: vidrio esmerilado (fondo translúcido + desenfoque).
  const glass = "border border-cream/10 bg-augusta-deep/55 backdrop-blur-md";
  // Fila sobre el bloque inferior para los créditos ⓘ del mapa (izquierda).
  const ROW = 40;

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
        padTop={chrome.top + 24 + (hole?.tips ? 48 : 0) + (sim ? 48 : 0)}
        padBottom={chrome.bottom + ROW + 12}
        attributionBottom={chrome.bottom + 12}
        attributionLeft
        shots={shots}
        teeColor={round.tee}
        features={round.course.features}
      />
      {/* Viñetas arriba y abajo para que los paneles se lean sobre cualquier imagen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-augusta-deep/70 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-augusta-deep/80 to-transparent" aria-hidden />

      {/* Tocar cualquier parte libre del mapa abre el mapa completo */}
      <button onClick={() => setOverlay("map")} aria-label={t("openMap")} className="absolute inset-0 z-[1]" />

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

      {/* Arriba a la izquierda: tips del club (si hay) y el aviso de modo prueba */}
      {hole?.tips ? (
        <button
          onClick={() => setTipsOpen(true)}
          style={{ top: chrome.top + 8 }}
          className="absolute left-3 z-10 flex min-h-10 items-center gap-1.5 rounded-full border border-cream/15 bg-augusta-deep/80 px-3.5 text-sm font-bold text-cream shadow-lg backdrop-blur-md active:bg-augusta-deep"
        >
          <IconTip width={17} height={17} strokeWidth={2.2} className="text-gold" />
          {t("tips")}
        </button>
      ) : null}
      {sim ? (
        <button
          onClick={() => setSim(null)}
          aria-label={`${t("simBadge")} · ${t("simExit")}`}
          style={{ top: chrome.top + 8 + (hole?.tips ? 48 : 0) }}
          className="absolute left-3 z-10 flex min-h-10 items-center gap-1.5 rounded-full bg-gold px-3 text-xs font-extrabold uppercase tracking-[0.08em] text-ink"
        >
          {t("simBadge")} <IconClose width={14} height={14} strokeWidth={2.8} />
        </button>
      ) : null}

      {/* ── Derecha: distancias en un panel translúcido ── */}
      <Distances
        className="absolute right-3 z-10 flex max-w-[56%] items-center"
        style={{ top: chrome.top + 8, bottom: chrome.bottom + ROW }}
        panelClass={`rounded-[22px] px-4 py-3.5 ${glass}`}
        holeNumber={holeNumber}
        onSimulate={tee || greenCenter ? () => setSim(tee ?? greenCenter) : undefined}
        unit={unit}
        fix={fix}
        geoError={geoError}
        front={gd?.front.distanceM ?? null}
        center={gd?.center.distanceM ?? null}
        back={gd?.back.distanceM ?? null}
        notice={gpsWarn}
      />

      {/* ── Abajo: golpes, putts y tarjeta ── */}
      <div ref={bottomRef} className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] [@media(max-height:640px)]:gap-2">
        {/* Golpe marcado (con deshacer) o distancia del último golpe · Marcar golpe */}
        <div className="grid grid-cols-2 items-end gap-2.5">
          <div className="min-w-0">
            {justMarked?.hole === holeNumber && shots.length > 0 ? (
              <div
                className={`flex h-12 items-center justify-between gap-0.5 rounded-[16px] pl-3 pr-0.5 [@media(max-height:640px)]:h-11 ${glass}`}
                role="status"
              >
                <span className="truncate text-[13px] font-bold">{t("shotMarked", { n: justMarked.n })}</span>
                <button
                  onClick={() => {
                    update((r, now) => undoLastShot(r, holeNumber, now));
                    setJustMarked(null);
                  }}
                  className="h-10 shrink-0 rounded-[12px] px-1.5 text-[13px] font-bold text-gold underline underline-offset-2 active:bg-black/20"
                >
                  {t("undo")}
                </button>
              </div>
            ) : lastShotM != null ? (
              <div className={`flex h-12 items-center gap-2 rounded-[16px] px-3.5 [@media(max-height:640px)]:h-11 ${glass}`}>
                <span className="truncate text-xs font-bold uppercase tracking-[0.14em] text-cream/85">
                  {t("lastShot", { n: shots.length })}
                </span>
                <span className="ml-auto shrink-0 text-xl font-extrabold tabular text-gold">
                  {Math.round(metersTo(lastShotM, unit))}
                  <span className="ml-0.5 text-xs font-bold">{unit}</span>
                </span>
              </div>
            ) : null}
          </div>
          <button
            onClick={() => void markHere(holeNumber)}
            disabled={!fix || pendingShot || score.strokes >= 30}
            className="flex h-12 items-center justify-center gap-1.5 rounded-[16px] border-2 border-gold [@media(max-height:640px)]:h-11 bg-augusta-deep/70 px-2 text-[15px] font-bold text-gold shadow-lg backdrop-blur-md active:bg-augusta-deep disabled:opacity-50"
          >
            <IconPin width={18} height={18} strokeWidth={2.4} className="shrink-0" />
            <span className="truncate">{pendingShot ? t("locatingShot") : t("markShot", { n: score.strokes + 1 })}</span>
          </button>
        </div>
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
        <div className="flex gap-2.5">
          <button
            onClick={() => setOverlay("card")}
            className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[16px] bg-gold text-ink shadow-lg active:brightness-90 [@media(max-height:640px)]:h-12"
          >
            <span className="font-display text-xl font-bold">{t("card")}</span>
            {tot.holesPlayed > 0 ? (
              <span className="text-sm font-bold text-ink/70 tabular">
                {tot.strokes} ({formatVsPar(tot.vsPar)})
              </span>
            ) : null}
          </button>
          <button
            onClick={() => setOverlay("exit")}
            aria-label={t("exitRound")}
            className="flex size-14 shrink-0 items-center justify-center rounded-[16px] border border-cream/15 bg-burgundy text-cream shadow-lg active:brightness-90 [@media(max-height:640px)]:size-12"
          >
            <IconExit width={24} height={24} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {tipsOpen && hole?.tips ? <TipsSheet holeNumber={holeNumber} tips={hole.tips} onClose={() => setTipsOpen(false)} /> : null}

      {overlay === "exit" ? (
        <ExitSheet
          onCancel={() => setOverlay("none")}
          onFinish={() => finish(finishRound(round, Date.now()))}
          onLeave={() => router.push("/")}
        />
      ) : null}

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
          shots={shots}
          teeColor={round.tee}
          features={round.course.features}
          tips={hole?.tips}
          notice={gpsWarn}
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
  notice = null,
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
  /** Aviso de ubicación imprecisa o desactualizada (al pie del panel). */
  notice?: GpsNotice | null;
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
      <GpsNoticeLine notice={notice} className="max-w-[11rem] justify-end text-right [@media(max-height:640px)]:-mt-2 [@media(max-height:640px)]:leading-none" />
    </>,
    "gap-[min(14px,1.8dvh)]",
    true,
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
