"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { centerOf, FEATURE_SHAPE, minPoints, type CourseFeature, type FeatureKind, type LatLng } from "@golps/core";
import { saveCourseFeaturesAction } from "@/app/admin/actions";
import { GolfMap, type MapLine, type MapMarker, type MapPolygon } from "@/components/map/GolfMap";
import { Button } from "@/components/ui/Button";
import { IconChevronLeft, IconPlus, IconTrash } from "@/components/ui/Icons";
import type { HoleDetail } from "@/lib/domain";

/** Herramientas del editor (por ahora: líneas y polígonos). */
const TOOLS: FeatureKind[] = ["ob", "bunker", "water"];
const TOOL_STYLE: Record<FeatureKind, { bg: string; fg: string }> = {
  ob: { bg: "#ffffff", fg: "#0b2a1e" },
  bunker: { bg: "#fde68a", fg: "#0b2a1e" },
  water: { bg: "#38bdf8", fg: "#0b2a1e" },
  tree: { bg: "#166534", fg: "#ffffff" },
  marker: { bg: "#ffcd00", fg: "#0b2a1e" },
};
const ACTIVE = "#ffcd00";

const panel = "pointer-events-auto rounded-[22px] border border-cream/10 bg-augusta-deep/85 text-cream shadow-lg backdrop-blur-md";
const roundBtnBase = "pointer-events-auto flex h-11 items-center justify-center rounded-[14px] border border-cream/10 shadow-lg backdrop-blur-md";

const vertexId = (f: number, i: number) => `fv-${f}-${i}`;
const parseVertex = (id: string): { f: number; i: number } | null => {
  const m = /^fv-(\d+)-(\d+)$/.exec(id);
  return m ? { f: Number(m[1]), i: Number(m[2]) } : null;
};

/**
 * "Mapa de la cancha": capa común a todos los hoyos (fuera de límite, bunkers, agua…).
 * Cada clic agrega un punto al elemento activo; "Nuevo" termina el actual. Los hoyos (salidas y
 * greens) se ven de referencia.
 */
export function CourseMapEditor({
  courseId,
  courseName,
  courseLocation,
  holes,
  initial,
}: {
  courseId: string;
  courseName: string;
  courseLocation: LatLng | null;
  holes: HoleDetail[];
  initial: CourseFeature[];
}) {
  const t = useTranslations();
  const router = useRouter();
  const [features, setFeatures] = useState<CourseFeature[]>(initial);
  const [tool, setTool] = useState<FeatureKind>("ob");
  const [active, setActive] = useState<number | null>(null);
  const [vertex, setVertex] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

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

  function update(next: CourseFeature[]) {
    setFeatures(next);
    setDirty(true);
    setMessage(null);
  }

  const current = active != null ? features[active] : undefined;

  /** Clic en el mapa: agrega un punto al elemento activo (del tipo elegido) o empieza uno nuevo. */
  function addAt(c: LatLng) {
    if (!current || current.kind !== tool) {
      update([...features, { kind: tool, coords: [c] }]);
      setActive(features.length);
      setVertex(0);
      return;
    }
    const at = vertex != null ? vertex + 1 : current.coords.length;
    update(features.map((f, i) => (i === active ? { ...f, coords: [...f.coords.slice(0, at), c, ...f.coords.slice(at)] } : f)));
    setVertex(at);
  }

  /** Tacho: borra el punto elegido (o el último) del elemento activo. */
  function removePoint() {
    if (!current) return;
    const idx = vertex ?? current.coords.length - 1;
    const rest = current.coords.filter((_, j) => j !== idx);
    if (rest.length === 0) {
      update(features.filter((_, i) => i !== active));
      setActive(null);
    } else {
      update(features.map((f, i) => (i === active ? { ...f, coords: rest } : f)));
    }
    setVertex(null);
  }

  function removeFeature() {
    if (active == null || !confirm(t("courseMap.deleteConfirm"))) return;
    update(features.filter((_, i) => i !== active));
    setActive(null);
    setVertex(null);
  }

  function finish() {
    setActive(null);
    setVertex(null);
  }

  function onMarkerClick(id: string) {
    const v = parseVertex(id);
    if (!v) return;
    setTool(features[v.f]!.kind);
    setActive(v.f);
    setVertex((cur) => (active === v.f && cur === v.i ? null : v.i));
  }

  function onMarkerDragEnd(id: string, p: LatLng) {
    const v = parseVertex(id);
    if (!v) return;
    update(features.map((f, i) => (i === v.f ? { ...f, coords: f.coords.map((c, j) => (j === v.i ? p : c)) } : f)));
    setActive(v.f);
    setVertex(v.i);
  }

  // Referencia: salidas y greens de todos los hoyos.
  const holePoints = useMemo(() => holes.flatMap((h) => [...(h.tee ? [h.tee] : []), ...(h.green ?? [])]), [holes]);
  const allPoints = useMemo(() => [...holePoints, ...features.flatMap((f) => f.coords)], [holePoints, features]);

  const markers = useMemo<MapMarker[]>(() => {
    const ms: MapMarker[] = [];
    for (const h of holes) if (h.tee) ms.push({ id: `hole-${h.number}`, kind: "tee", position: h.tee, label: String(h.number), fill: "#ffffff", textColor: "#0b2a1e" });
    // Manijas grandes solo en el elemento activo; en los demás, puntitos chicos (tocarlos lo elige).
    features.forEach((f, fi) =>
      f.coords.forEach((c, i) =>
        ms.push({
          id: vertexId(fi, i),
          kind: fi === active ? "vertex" : "midpoint",
          position: c,
          draggable: fi === active,
          active: fi === active && i === vertex,
        }),
      ),
    );
    return ms;
  }, [holes, features, active, vertex]);

  const polygons = useMemo<MapPolygon[]>(() => {
    const ps: MapPolygon[] = holes.flatMap((h) => (h.green && h.green.length >= 3 ? [{ id: `green-${h.number}`, kind: "green" as const, points: h.green }] : []));
    features.forEach((f, i) => {
      if (FEATURE_SHAPE[f.kind] === "polygon" && f.coords.length >= 3 && (f.kind === "bunker" || f.kind === "water")) {
        ps.push({ id: `f-${i}`, kind: f.kind, points: f.coords, active: i === active });
      }
    });
    return ps;
  }, [holes, features, active]);

  const lines = useMemo<MapLine[]>(() => {
    const ls: MapLine[] = [];
    features.forEach((f, i) => {
      const shape = FEATURE_SHAPE[f.kind];
      if (shape === "line" && f.coords.length >= 2) ls.push({ id: `f-${i}`, points: f.coords, dotted: true, color: i === active ? ACTIVE : "#ffffff" });
      // Polígono a medio dibujar (2 puntos): se ve como línea.
      if (shape === "polygon" && f.coords.length === 2) ls.push({ id: `f-${i}`, points: f.coords, color: i === active ? ACTIVE : "#ffffff" });
    });
    return ls;
  }, [features, active]);

  function save() {
    const bad = features.find((f) => f.coords.length < minPoints(f.kind));
    if (bad) {
      setMessage({ tone: "error", text: t("courseMap.tooFew") });
      return;
    }
    startSaving(async () => {
      const r = await saveCourseFeaturesAction(courseId, features);
      if (r.ok) {
        setDirty(false);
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

  const counts = TOOLS.map((k) => ({ k, n: features.filter((f) => f.kind === k).length }));
  const shape = FEATURE_SHAPE[tool];
  const hint = !current
    ? t(`courseMap.startHint.${shape}`)
    : current.coords.length < minPoints(current.kind)
      ? t(`courseMap.morePoints.${shape}`)
      : t("courseMap.continueHint");

  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-augusta-deep text-cream">
      <GolfMap
        className="absolute inset-0 [&_.maplibregl-canvas-container]:!cursor-crosshair [&_.mapboxgl-canvas-container]:!cursor-crosshair"
        showControls={false}
        fitPadding={{ top: 120, bottom: 200, left: 40, right: 40 }}
        initialCenter={centerOf(allPoints) ?? courseLocation ?? { lat: -38.4, lng: -63.6 }}
        initialZoom={allPoints.length ? 16 : 4}
        initialFit={allPoints.length >= 2 ? allPoints : undefined}
        fitMaxZoom={18}
        markers={markers}
        polygons={polygons}
        lines={lines}
        onMapClick={addAt}
        onMarkerClick={onMarkerClick}
        onMarkerDragEnd={onMarkerDragEnd}
      />

      {/* Arriba: volver a la cancha y título */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className={`${panel} flex w-full max-w-xl items-center gap-2 p-1.5`}>
          <Link
            href={`/admin/courses/${courseId}`}
            onClick={confirmLeave}
            aria-label={t("hole.backToCourse")}
            className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-black/25 active:bg-black/40"
          >
            <IconChevronLeft width={26} height={26} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="font-display text-xl font-bold leading-tight">{t("courseMap.title")}</h1>
            <span className="truncate text-xs text-cream/75">
              {courseName} · {counts.filter((c) => c.n).map((c) => `${t(`features.${c.k}`)} ${c.n}`).join(" · ") || t("courseMap.empty")}
            </span>
          </div>
        </div>
      </div>

      {/* Abajo: estado, acciones, herramientas y guardar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {message ? (
          <div
            role={message.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto max-w-xl rounded-xl px-4 py-2 font-bold shadow-lg ${message.tone === "error" ? "bg-burgundy text-cream" : "bg-augusta text-cream"}`}
          >
            {message.text}
          </div>
        ) : null}

        <div className="flex w-full max-w-xl items-end justify-center gap-2">
          <div className="pointer-events-auto min-w-0 rounded-[14px] border border-cream/10 bg-augusta-deep/85 px-3 py-1.5 text-center text-sm backdrop-blur-md">
            <span className="font-bold">{t(`features.${current?.kind ?? tool}`)}</span>
            <span className="block text-xs text-gold">{hint}</span>
            {current ? (
              <button onClick={removeFeature} className="mt-0.5 block w-full py-1 text-xs font-bold text-[#ffb3bd] underline">
                {t("courseMap.deleteFeature")}
              </button>
            ) : null}
          </div>
          <button
            onClick={finish}
            disabled={!current}
            aria-label={t("courseMap.newFeature")}
            title={t("courseMap.newFeature")}
            className={`${roundBtnBase} shrink-0 gap-1 bg-augusta-deep/85 px-3 text-sm font-bold text-cream disabled:opacity-40`}
          >
            <IconPlus width={18} height={18} strokeWidth={2.6} />
            {t("courseMap.new")}
          </button>
          <button
            onClick={removePoint}
            disabled={!current}
            aria-label={t("courseMap.deletePoint")}
            title={t("courseMap.deletePoint")}
            className="pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-burgundy text-cream shadow-lg disabled:opacity-30"
          >
            <IconTrash width={22} height={22} />
          </button>
        </div>

        <div className={`${panel} flex items-center gap-1.5 p-2`} role="toolbar" aria-label={t("courseMap.tools")}>
          {TOOLS.map((k) => (
            <button
              key={k}
              onClick={() => {
                setTool(k);
                if (current && current.kind !== k) finish();
              }}
              aria-pressed={tool === k}
              style={{ background: TOOL_STYLE[k].bg, color: TOOL_STYLE[k].fg }}
              className={`flex h-11 items-center justify-center rounded-[14px] border-2 border-cream/40 px-3 text-sm font-extrabold ${tool === k ? "ring-[3px] ring-gold ring-offset-2 ring-offset-augusta-deep" : ""}`}
            >
              {t(`features.${k}`)}
            </button>
          ))}
        </div>

        {dirty ? (
          <Button size="lg" className="pointer-events-auto w-full max-w-xl font-display text-xl shadow-lg" onClick={save} disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
