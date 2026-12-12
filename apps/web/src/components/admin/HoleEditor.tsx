"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  centerOf,
  haversineMeters,
  HOLE_POINT_KINDS,
  metersTo,
  type DistanceUnit,
  type HolePointKind,
  type HolePoints,
  type LatLng,
} from "@golps/core";
import { saveHoleAction } from "@/app/admin/actions";
import { GolfMap, type GolfMapHandle, type MapLine, type MapMarker } from "@/components/map/GolfMap";
import { MARKER_STYLE } from "@/components/map/types";
import { HoleDistances } from "@/components/player/HoleDistances";
import { UnitToggle } from "@/components/player/UnitToggle";
import { Button } from "@/components/ui/Button";
import { IconChevronLeft, IconChevronRight, IconEye, IconFit, IconPencil, IconPlus, IconTrash } from "@/components/ui/Icons";
import type { HoleDetail } from "@/lib/domain";

interface Props {
  courseId: string;
  courseName: string;
  holesCount: number;
  courseLocation: LatLng | null;
  hole: HoleDetail;
  prevHoleGreen: LatLng | null;
  otherHandicaps: { number: number; handicap: number }[];
}

type Mode = "edit" | "preview";

// Margen para encuadrar sin que el hoyo quede debajo de las barras superpuestas.
const FIT_PADDING = { top: 170, bottom: 190, left: 50, right: 50 };

const panel = "pointer-events-auto rounded-2xl bg-white/95 shadow-lg ring-2 ring-ink backdrop-blur";
const roundBtnBase = "pointer-events-auto flex size-11 items-center justify-center rounded-xl shadow-lg ring-2 ring-ink";
const roundBtn = `${roundBtnBase} bg-white text-ink`;

export function HoleEditor({ courseId, courseName, holesCount, courseLocation, hole, prevHoleGreen, otherHandicaps }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const mapRef = useRef<GolfMapHandle>(null);

  const [par, setPar] = useState(hole.par);
  const [handicap, setHandicap] = useState<number | null>(hole.handicap);
  const [points, setPoints] = useState<HolePoints>(hole.points);
  const [dirtyPoints, setDirtyPoints] = useState<Set<HolePointKind>>(new Set());
  const [selected, setSelected] = useState<HolePointKind>(() => HOLE_POINT_KINDS.find((k) => !hole.points[k]) ?? "tee");
  const [mode, setMode] = useState<Mode>("edit");
  const [parOpen, setParOpen] = useState(false);
  const [unit, setUnit] = useState<DistanceUnit>("yd");
  const [player, setPlayer] = useState<LatLng | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const dirty = dirtyPoints.size > 0 || par !== hole.par || handicap !== hole.handicap;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (message?.tone !== "success") return;
    const id = setTimeout(() => setMessage(null), 2500);
    return () => clearTimeout(id);
  }, [message]);

  const allPoints = HOLE_POINT_KINDS.map((k) => points[k]).filter((p): p is LatLng => !!p);
  const initialCenter = centerOf(allPoints) ?? prevHoleGreen ?? courseLocation ?? { lat: -38.4, lng: -63.6 };
  const initialZoom = allPoints.length || prevHoleGreen || courseLocation ? 17 : 4;

  function setPoint(kind: HolePointKind, p: LatLng | null) {
    setPoints((prev) => ({ ...prev, [kind]: p }));
    setDirtyPoints((prev) => new Set(prev).add(kind));
    setMessage(null);
  }

  /** Ubica el punto seleccionado donde está la mira (centro del mapa). */
  function placeAtCrosshair() {
    const c = mapRef.current?.getCenter();
    if (!c) return;
    setPoint(selected, c);
    const next = HOLE_POINT_KINDS.find((k) => k !== selected && !points[k]);
    if (next) setSelected(next);
  }

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = HOLE_POINT_KINDS.flatMap((k) =>
      points[k] ? [{ id: k, kind: k, position: points[k]!, draggable: mode === "edit", active: mode === "edit" && k === selected }] : [],
    );
    if (mode === "preview" && player) ms.push({ id: "player", kind: "player", position: player, draggable: true });
    return ms;
  }, [points, mode, selected, player]);

  const lines = useMemo<MapLine[]>(() => {
    const origin = mode === "preview" ? player : points.tee;
    return origin && points.green_center ? [{ id: "aim", points: [origin, points.green_center], dashed: true }] : [];
  }, [mode, player, points.tee, points.green_center]);

  const dist = (k: HolePointKind) => (player && points[k] ? haversineMeters(player, points[k]!) : null);

  function toggleMode() {
    if (mode === "edit") {
      setMode("preview");
      setParOpen(false);
      setPlayer((prev) => prev ?? points.tee ?? centerOf(allPoints) ?? initialCenter);
    } else {
      setMode("edit");
    }
  }

  function save() {
    const changed: Record<string, (LatLng & { source: "map" }) | null> = {};
    for (const k of dirtyPoints) changed[k] = points[k] ? { ...points[k]!, source: "map" } : null;
    startSaving(async () => {
      const r = await saveHoleAction(courseId, hole.id, { par, handicap, points: changed });
      if (r.ok) {
        setDirtyPoints(new Set());
        setMessage({ tone: "success", text: t("common.saved") });
        router.refresh();
      } else {
        setMessage({ tone: "error", text: r.error });
      }
    });
  }

  function confirmLeave(e: React.MouseEvent) {
    if (dirty && !confirm(`${t("common.unsavedChanges")}. ¿Salir igual?`)) e.preventDefault();
  }

  const duplicate = handicap != null ? otherHandicaps.find((o) => o.handicap === handicap) : undefined;
  const missing = HOLE_POINT_KINDS.filter((k) => !points[k]);
  const teeToCenter = points.tee && points.green_center ? haversineMeters(points.tee, points.green_center) : null;
  const base = `/admin/courses/${courseId}`;
  const selectedName = t(`points.${selected}`);
  const meta = hole.pointsMeta[selected];
  const selectedStatus = !points[selected]
    ? t("hole.notPlaced")
    : dirtyPoints.has(selected)
      ? t("common.unsavedChanges")
      : meta?.source === "gps"
        ? t("hole.source.gps", { accuracy: meta.accuracy_m ?? "?" })
        : meta?.source === "seed"
          ? t("hole.source.seed")
          : t("hole.source.map");

  const navBtn = (disabled: boolean) =>
    `flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-white ${disabled ? "pointer-events-none opacity-25" : "active:bg-neutral-200"}`;

  return (
    // Pantalla completa (tapa el encabezado del panel): en el celular el mapa es lo único que importa.
    <div className="fixed inset-0 z-30 overflow-hidden bg-neutral-800">
      <GolfMap
        ref={mapRef}
        className="absolute inset-0"
        showControls={false}
        fitPadding={FIT_PADDING}
        initialCenter={initialCenter}
        initialZoom={initialZoom}
        initialFit={allPoints.length >= 2 ? allPoints : undefined}
        markers={markers}
        lines={lines}
        onMapClick={mode === "preview" ? setPlayer : undefined}
        onMarkerDragEnd={(id, p) => (id === "player" ? setPlayer(p) : setPoint(id as HolePointKind, p))}
      />

      {mode === "edit" ? <Crosshair /> : null}

      {/* ── Arriba: navegación de hoyos + par/handicap ── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className={`${panel} flex w-full max-w-xl items-center gap-2 p-1.5`}>
          <Link aria-label={t("hole.prev")} href={`${base}/holes/${hole.number - 1}`} onClick={confirmLeave} className={navBtn(hole.number <= 1)}>
            <IconChevronLeft width={28} height={28} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <Link href={base} onClick={confirmLeave} aria-label={t("hole.backToCourse")} className="max-w-full truncate px-2 py-1.5 text-xs leading-none text-muted underline">
              {courseName}
            </Link>
            <h1 className="text-xl font-black leading-tight">{t("hole.title", { number: hole.number })}</h1>
            <button
              onClick={() => setParOpen((o) => !o)}
              aria-expanded={parOpen}
              aria-label={t("hole.editParHcp")}
              className="flex min-h-10 items-center gap-1 rounded-full bg-ink px-4 text-sm font-bold text-white"
            >
              {t("hole.parHcp", { par, hcp: handicap ?? "—" })}
              <IconPencil width={14} height={14} />
            </button>
          </div>
          <Link
            aria-label={t("hole.next")}
            href={`${base}/holes/${hole.number + 1}`}
            onClick={confirmLeave}
            className={navBtn(hole.number >= holesCount)}
          >
            <IconChevronRight width={28} height={28} />
          </Link>
        </div>

        {parOpen ? (
          <div className={`${panel} flex w-full max-w-xl flex-col gap-3 p-3`}>
            <div className="flex items-end gap-4">
              <fieldset className="flex-1">
                <legend className="mb-1 text-sm font-bold">{t("hole.par")}</legend>
                <div className="grid grid-cols-4 gap-1">
                  {[3, 4, 5, 6].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPar(p)}
                      aria-pressed={par === p}
                      className={`h-11 rounded-lg border-2 border-ink text-lg font-bold ${par === p ? "bg-ink text-white" : "bg-white"}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="flex w-28 flex-col">
                <span className="mb-1 text-sm font-bold">{t("hole.handicap")}</span>
                <select
                  value={handicap ?? ""}
                  onChange={(e) => setHandicap(e.target.value ? Number(e.target.value) : null)}
                  className="h-11 rounded-lg border-2 border-ink bg-white px-2 text-lg font-bold"
                >
                  <option value="">{t("hole.noHandicap")}</option>
                  {Array.from({ length: 18 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {duplicate ? (
              <p className="text-sm font-bold text-warn">⚠ {t("hole.duplicateHandicap", { handicap: duplicate.handicap, other: duplicate.number })}</p>
            ) : null}
            {teeToCenter != null ? (
              <p className="text-sm text-muted">
                {t("hole.lengthFromTee", { distance: `${Math.round(metersTo(teeToCenter, "yd"))} yd / ${Math.round(teeToCenter)} m` })}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Encuadrar + vista del jugador: debajo de la barra, alineados a la derecha */}
        <div className="flex w-full max-w-xl justify-end gap-2">
          {allPoints.length >= 2 ? (
            <button onClick={() => mapRef.current?.fitPoints(allPoints)} aria-label={t("hole.fitHole")} title={t("hole.fitHole")} className={roundBtn}>
              <IconFit width={22} height={22} />
            </button>
          ) : null}
          <button
            onClick={toggleMode}
            aria-label={mode === "edit" ? t("hole.preview") : t("hole.editMode")}
            title={mode === "edit" ? t("hole.preview") : t("hole.editMode")}
            className={mode === "preview" ? `${roundBtnBase} bg-ink text-white` : roundBtn}
          >
            {mode === "edit" ? <IconEye width={22} height={22} /> : <IconPencil width={22} height={22} />}
          </button>
        </div>
      </div>

      {/* ── Abajo: herramientas de puntos / vista del jugador + guardar ── */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {message ? (
          <div
            role={message.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto rounded-xl px-4 py-2 font-bold shadow-lg ${message.tone === "error" ? "bg-danger text-white" : "bg-brand text-white"}`}
          >
            {message.text}
          </div>
        ) : null}

        {mode === "edit" ? (
          <>
            <div className="max-w-xl rounded-xl bg-black/75 px-3 py-1.5 text-center text-sm text-white">
              <span className="font-bold">{selectedName}</span> · {selectedStatus}
              {!points[selected] ? <span className="block text-xs text-neutral-300">{t("hole.crosshairHint")}</span> : null}
              {missing.length && points[selected] ? (
                <span className="block text-xs text-amber-300">{t("hole.missing", { points: missing.map((k) => t(`points.${k}`)).join(", ") })}</span>
              ) : null}
            </div>
            <div className={`${panel} flex items-center gap-1.5 p-2`} role="toolbar" aria-label={t("hole.selectPoint")}>
              {HOLE_POINT_KINDS.map((k) => {
                const s = MARKER_STYLE[k];
                const placed = !!points[k];
                return (
                  <button
                    key={k}
                    onClick={() => setSelected(k)}
                    aria-pressed={selected === k}
                    aria-label={`${t(`points.${k}`)}${placed ? "" : ` (${t("hole.notPlaced")})`}`}
                    title={t(`points.${k}`)}
                    style={placed ? { background: s.bg, color: s.fg } : undefined}
                    className={`flex size-11 items-center justify-center rounded-xl border-2 text-lg font-black min-[380px]:size-12 ${placed ? "border-ink" : "border-dashed border-neutral-500 bg-white text-neutral-500"} ${selected === k ? "ring-4 ring-cyan-400" : ""}`}
                  >
                    {s.text}
                  </button>
                );
              })}
              <span className="mx-0.5 h-9 w-px bg-line" aria-hidden />
              <button
                onClick={placeAtCrosshair}
                aria-label={t("hole.addPoint", { point: selectedName })}
                title={t("hole.addPoint", { point: selectedName })}
                className="flex size-11 items-center justify-center rounded-xl bg-brand text-white active:bg-brand-dark min-[380px]:size-12"
              >
                <IconPlus width={28} height={28} />
              </button>
              <button
                onClick={() => setPoint(selected, null)}
                disabled={!points[selected]}
                aria-label={t("hole.deletePoint", { point: selectedName })}
                title={t("hole.deletePoint", { point: selectedName })}
                className="flex size-11 items-center justify-center rounded-xl border-2 border-danger bg-white text-danger disabled:opacity-30 min-[380px]:size-12"
              >
                <IconTrash width={24} height={24} />
              </button>
            </div>
          </>
        ) : (
          <div className="pointer-events-auto w-full max-w-sm">
            <HoleDistances
              compact
              hideAccuracy
              holeNumber={hole.number}
              par={par}
              unit={unit}
              accuracyM={null}
              distances={{ front: dist("green_front"), center: dist("green_center"), back: dist("green_back") }}
              header={
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs leading-snug text-neutral-300">{t("hole.previewHint")}</span>
                  <UnitToggle size="sm" tone="dark" unit={unit} onChange={setUnit} />
                </div>
              }
            />
          </div>
        )}

        {dirty ? (
          <Button size="lg" className="pointer-events-auto w-full max-w-xl shadow-lg" onClick={save} disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Mira fija en el centro del mapa: el "+" ubica el punto exactamente acá. */
function Crosshair() {
  const ticks = "M22 4v12M22 28v12M4 22h12M28 22h12";
  return (
    <svg
      className="pointer-events-none absolute left-1/2 top-1/2 z-[5] -translate-x-1/2 -translate-y-1/2"
      width="44"
      height="44"
      viewBox="0 0 44 44"
      aria-hidden
    >
      <path d={ticks} stroke="#000" strokeWidth="5" strokeLinecap="round" />
      <path d={ticks} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="22" cy="22" r="2.5" fill="#fff" stroke="#000" strokeWidth="1.5" />
    </svg>
  );
}
