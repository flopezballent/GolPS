"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  centerOf,
  edgeMidpoints,
  greenDistances,
  haversineMeters,
  insertVertex,
  metersTo,
  polygonAreaM2,
  polygonCentroid,
  ringProblem,
  type DistanceUnit,
  type HolePart,
  type LatLng,
} from "@golps/core";
import { saveHoleAction } from "@/app/admin/actions";
import { GolfMap, type GolfMapHandle, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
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
  /** Green del hoyo anterior: para centrar el mapa en un hoyo vacío. */
  prevHoleGreen: LatLng[] | null;
  otherHandicaps: { number: number; handicap: number }[];
}

type Mode = "edit" | "preview";

// Margen para encuadrar sin que el hoyo quede debajo de las barras superpuestas.
const FIT_PADDING = { top: 170, bottom: 190, left: 50, right: 50 };

const panel = "pointer-events-auto rounded-2xl bg-white/95 shadow-lg ring-2 ring-ink backdrop-blur";
const roundBtnBase = "pointer-events-auto flex size-11 items-center justify-center rounded-xl shadow-lg ring-2 ring-ink";
const roundBtn = `${roundBtnBase} bg-white text-ink`;

const vertexId = (i: number) => `v-${i}`;
const midId = (i: number) => `m-${i}`;
const parseId = (id: string): { type: "v" | "m"; index: number } | null => {
  const m = /^(v|m)-(\d+)$/.exec(id);
  return m ? { type: m[1] as "v" | "m", index: Number(m[2]) } : null;
};

export function HoleEditor({ courseId, courseName, holesCount, courseLocation, hole, prevHoleGreen, otherHandicaps }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const mapRef = useRef<GolfMapHandle>(null);

  const [par, setPar] = useState(hole.par);
  const [handicap, setHandicap] = useState<number | null>(hole.handicap);
  const [tee, setTeeState] = useState<LatLng | null>(hole.tee);
  const [green, setGreenState] = useState<LatLng[]>(hole.green ?? []);
  const [teeDirty, setTeeDirty] = useState(false);
  const [greenDirty, setGreenDirty] = useState(false);
  const [selected, setSelected] = useState<HolePart>(() => (!hole.tee ? "tee" : "green"));
  const [selectedVertex, setSelectedVertex] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("edit");
  const [parOpen, setParOpen] = useState(false);
  const [unit, setUnit] = useState<DistanceUnit>("yd");
  const [player, setPlayer] = useState<LatLng | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const dirty = teeDirty || greenDirty || par !== hole.par || handicap !== hole.handicap;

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

  const allPoints = useMemo(() => [...(tee ? [tee] : []), ...green], [tee, green]);
  const prevCenter = prevHoleGreen ? polygonCentroid(prevHoleGreen) : null;
  const initialCenter = centerOf(allPoints) ?? prevCenter ?? courseLocation ?? { lat: -38.4, lng: -63.6 };
  const initialZoom = allPoints.length || prevCenter || courseLocation ? 17 : 4;
  const centroid = green.length >= 3 ? polygonCentroid(green) : null;
  const problem = green.length > 0 ? ringProblem(green) : null;

  /** Green elegido → zoom al green (para poder tocar vértices); tee → hoyo completo. */
  function fitTo(part: HolePart) {
    if (part === "green" && green.length >= 2) mapRef.current?.fitPoints(green, { maxZoom: 20 });
    else if (allPoints.length >= 2) mapRef.current?.fitPoints(allPoints);
  }

  function setTee(p: LatLng | null) {
    setTeeState(p);
    setTeeDirty(true);
    setMessage(null);
  }

  function setGreen(next: LatLng[]) {
    setGreenState(next);
    setGreenDirty(true);
    setMessage(null);
  }

  /** "+": ubica el tee o agrega un vértice al green donde está la mira. */
  function addAtCrosshair() {
    const c = mapRef.current?.getCenter();
    if (!c) return;
    if (selected === "tee") {
      setTee(c);
      if (green.length === 0) setSelected("green");
      return;
    }
    if (selectedVertex != null) {
      setGreen(insertVertex(green, selectedVertex, c));
      setSelectedVertex(selectedVertex + 1);
    } else {
      setGreen([...green, c]);
    }
  }

  /** Tacho: borra el tee, el vértice elegido o (sin elegido) el último vértice. */
  function removeSelected() {
    if (selected === "tee") return setTee(null);
    if (green.length === 0) return;
    const i = selectedVertex ?? green.length - 1;
    setGreen(green.filter((_, j) => j !== i));
    setSelectedVertex(null);
  }

  function clearGreen() {
    if (!confirm(t("hole.clearGreenConfirm"))) return;
    setGreen([]);
    setSelectedVertex(null);
  }

  function onMarkerDragEnd(id: string, p: LatLng) {
    if (id === "player") return setPlayer(p);
    if (id === "tee") return setTee(p);
    const parsed = parseId(id);
    if (!parsed) return;
    if (parsed.type === "v") {
      setGreen(green.map((v, j) => (j === parsed.index ? p : v)));
      setSelectedVertex(parsed.index);
    } else {
      // Arrastrar un punto medio crea un vértice nuevo en ese lado.
      setGreen(insertVertex(green, parsed.index, p));
      setSelectedVertex(parsed.index + 1);
    }
  }

  function onMarkerClick(id: string) {
    const parsed = parseId(id);
    if (parsed?.type === "v") {
      setSelected("green");
      setSelectedVertex((cur) => (cur === parsed.index ? null : parsed.index));
    } else if (id === "tee" && mode === "edit") {
      setSelected("tee");
    }
  }

  const distances = useMemo(() => (player && green.length >= 3 ? greenDistances(player, green) : null), [player, green]);

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    if (tee) ms.push({ id: "tee", kind: "tee", position: tee, draggable: mode === "edit", active: mode === "edit" && selected === "tee" });
    if (mode === "edit" && selected === "green") {
      green.forEach((v, i) => ms.push({ id: vertexId(i), kind: "vertex", position: v, draggable: true, active: i === selectedVertex }));
      if (green.length >= 2) edgeMidpoints(green).forEach((m, i) => ms.push({ id: midId(i), kind: "midpoint", position: m, draggable: true }));
    }
    if (mode === "preview") {
      if (distances) {
        ms.push({ id: "front", kind: "green_front", position: distances.front.point, variant: "dot" });
        ms.push({ id: "center", kind: "green_center", position: distances.center.point, variant: "dot" });
        ms.push({ id: "back", kind: "green_back", position: distances.back.point, variant: "dot" });
      }
      if (player) ms.push({ id: "player", kind: "player", position: player, draggable: true });
    }
    return ms;
  }, [tee, green, mode, selected, selectedVertex, player, distances]);

  const polygons = useMemo<MapPolygon[]>(
    () => (green.length >= 3 ? [{ id: "green", kind: "green", points: green, active: mode === "edit" && selected === "green" }] : []),
    [green, mode, selected],
  );

  const lines = useMemo<MapLine[]>(() => {
    const ls: MapLine[] = [];
    if (green.length === 2) ls.push({ id: "green-partial", points: green });
    const origin = mode === "preview" ? player : tee;
    const end = mode === "preview" && distances?.method === "line" ? distances.back.point : centroid;
    if (origin && end) ls.push({ id: "aim", points: [origin, end], dashed: true });
    return ls;
  }, [green, mode, player, tee, centroid, distances]);

  function toggleMode() {
    if (mode === "edit") {
      setMode("preview");
      setParOpen(false);
      setSelectedVertex(null);
      setPlayer((prev) => prev ?? tee ?? centerOf(allPoints) ?? initialCenter);
      fitTo("tee"); // hoyo completo: el jugador simulado arranca en el tee
    } else {
      setMode("edit");
    }
  }

  function save() {
    if (greenDirty && green.length > 0 && green.length < 3) {
      setMessage({ tone: "error", text: t("hole.greenTooFew") });
      return;
    }
    const changes: { tee?: (LatLng & { source: "map" }) | null; green?: LatLng[] | null } = {};
    if (teeDirty) changes.tee = tee ? { ...tee, source: "map" } : null;
    if (greenDirty) changes.green = green.length >= 3 ? green : null;
    startSaving(async () => {
      const r = await saveHoleAction(courseId, hole.id, { par, handicap, changes });
      if (r.ok) {
        setTeeDirty(false);
        setGreenDirty(false);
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
  const teeToCenter = tee && centroid ? haversineMeters(tee, centroid) : null;
  const base = `/admin/courses/${courseId}`;

  // Texto de estado de la parte seleccionada.
  let statusTitle: string;
  let statusDetail: string | null = null;
  let statusWarn: string | null = null;
  if (selected === "tee") {
    statusTitle = t("parts.tee");
    statusDetail = !tee
      ? t("hole.notPlaced")
      : teeDirty
        ? t("common.unsavedChanges")
        : hole.teeMeta?.source === "gps"
          ? t("hole.source.gps", { accuracy: hole.teeMeta.accuracy_m ?? "?" })
          : hole.teeMeta?.source === "seed"
            ? t("hole.source.seed")
            : t("hole.source.map");
    if (!tee) statusWarn = t("hole.crosshairHint");
  } else {
    statusTitle = t("parts.green");
    statusDetail =
      green.length === 0
        ? t("hole.notPlaced")
        : green.length < 3
          ? t("hole.greenVertices", { count: green.length })
          : `${t("hole.greenVertices", { count: green.length })} · ${Math.round(polygonAreaM2(green))} m²`;
    if (green.length < 3) statusWarn = t("hole.greenHint");
    else if (problem) statusWarn = t(`hole.ringProblem.${problem}`);
    else if (!greenDirty && hole.greenMeta?.source === "approx") statusWarn = t("hole.greenApprox");
    else if (selectedVertex != null) statusWarn = t("hole.vertexSelected");
  }

  const navBtn = (disabled: boolean) =>
    `flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-white ${disabled ? "pointer-events-none opacity-25" : "active:bg-neutral-200"}`;
  const chip = (part: HolePart) => {
    const placed = part === "tee" ? !!tee : green.length >= 3;
    const style = part === "tee" ? { background: "#1d4ed8", color: "#fff" } : { background: "#16a34a", color: "#fff" };
    return (
      <button
        key={part}
        onClick={() => {
          setSelected(part);
          setSelectedVertex(null);
          fitTo(part);
        }}
        aria-pressed={selected === part}
        aria-label={`${t(`parts.${part}`)}${placed ? "" : ` (${t("hole.notPlaced")})`}`}
        style={placed ? style : undefined}
        className={`flex h-11 items-center justify-center rounded-xl border-2 px-3 text-base font-black min-[380px]:h-12 ${part === "green" ? "min-w-20" : "min-w-12"} ${placed ? "border-ink" : "border-dashed border-neutral-500 bg-white text-neutral-500"} ${selected === part ? "ring-4 ring-cyan-400" : ""}`}
      >
        {part === "tee" ? "T" : t("parts.green")}
      </button>
    );
  };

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
        initialFit={selected === "green" && green.length >= 3 ? green : allPoints.length >= 2 ? allPoints : undefined}
        fitMaxZoom={selected === "green" && green.length >= 3 ? 20 : 18}
        markers={markers}
        polygons={polygons}
        lines={lines}
        onMapClick={mode === "preview" ? setPlayer : () => setSelectedVertex(null)}
        onMarkerClick={onMarkerClick}
        onMarkerDragEnd={onMarkerDragEnd}
      />

      {mode === "edit" ? <Crosshair /> : null}

      {/* ── Arriba: navegación de hoyos + par/handicap ── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className={`${panel} flex w-full max-w-xl items-center gap-2 p-1.5`}>
          <Link aria-label={t("hole.prev")} href={`${base}/holes/${hole.number - 1}`} onClick={confirmLeave} className={navBtn(hole.number <= 1)}>
            <IconChevronLeft width={28} height={28} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <Link
              href={base}
              onClick={confirmLeave}
              aria-label={t("hole.backToCourse")}
              className="max-w-full truncate px-2 py-1.5 text-xs leading-none text-muted underline"
            >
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

        {/* Encuadrar + vista del jugador */}
        <div className="flex w-full max-w-xl justify-end gap-2">
          {allPoints.length >= 2 ? (
            <button
              onClick={() => fitTo(mode === "edit" ? selected : "tee")}
              aria-label={mode === "edit" && selected === "green" ? t("hole.fitGreen") : t("hole.fitHole")}
              title={mode === "edit" && selected === "green" ? t("hole.fitGreen") : t("hole.fitHole")}
              className={roundBtn}
            >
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

      {/* ── Abajo: herramientas / vista del jugador + guardar ── */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {message ? (
          <div
            role={message.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto max-w-xl rounded-xl px-4 py-2 font-bold shadow-lg ${message.tone === "error" ? "bg-danger text-white" : "bg-brand text-white"}`}
          >
            {message.text}
          </div>
        ) : null}

        {mode === "edit" ? (
          <>
            <div className="pointer-events-auto max-w-xl rounded-xl bg-black/75 px-3 py-1.5 text-center text-sm text-white">
              <span className="font-bold">{statusTitle}</span>
              {statusDetail ? ` · ${statusDetail}` : null}
              {statusWarn ? (
                <span className={`block text-xs ${problem && selected === "green" ? "font-bold text-red-300" : "text-amber-300"}`}>{statusWarn}</span>
              ) : null}
              {selected === "green" && green.length > 0 ? (
                <button onClick={clearGreen} className="mt-0.5 block w-full py-1 text-xs font-bold text-red-300 underline">
                  {t("hole.clearGreen")}
                </button>
              ) : null}
            </div>
            <div className={`${panel} flex items-center gap-1.5 p-2`} role="toolbar" aria-label={t("hole.selectPoint")}>
              {chip("tee")}
              {chip("green")}
              <span className="mx-0.5 h-9 w-px bg-line" aria-hidden />
              <button
                onClick={addAtCrosshair}
                aria-label={selected === "tee" ? t("hole.placeTee") : t("hole.addVertex")}
                title={selected === "tee" ? t("hole.placeTee") : t("hole.addVertex")}
                className="flex size-11 items-center justify-center rounded-xl bg-brand text-white active:bg-brand-dark min-[380px]:size-12"
              >
                <IconPlus width={28} height={28} />
              </button>
              <button
                onClick={removeSelected}
                disabled={selected === "tee" ? !tee : green.length === 0}
                aria-label={selected === "tee" ? t("hole.deleteTee") : selectedVertex != null ? t("hole.deleteVertex") : t("hole.deleteLastVertex")}
                title={selected === "tee" ? t("hole.deleteTee") : selectedVertex != null ? t("hole.deleteVertex") : t("hole.deleteLastVertex")}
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
              distances={{
                front: distances?.front.distanceM ?? null,
                center: distances?.center.distanceM ?? null,
                back: distances?.back.distanceM ?? null,
              }}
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
