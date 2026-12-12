"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseSummaryDto } from "@golps/contracts";
import { IconChevronLeft } from "@/components/ui/Icons";
import { fetchCourses } from "@/lib/player/api";
import { useLocation } from "@/lib/location/useLocation";

type Coords = { lat: number; lng: number };

export function CoursePicker() {
  const t = useTranslations("player");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [courses, setCourses] = useState<CourseSummaryDto[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  // Ubicación: con la primera lectura alcanza para ordenar por cercanía.
  const { fix, error: geoError } = useLocation(coords === null);
  if (fix && coords === null) setCoords({ lat: fix.lat, lng: fix.lng });

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchCourses({ ...(coords ?? {}), q: debounced }, ctrl.signal)
      .then((c) => {
        setCourses(c);
        setError(false);
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError(true);
      });
    return () => ctrl.abort();
  }, [coords, debounced, reload]);

  const geoMessage = coords
    ? null
    : geoError
      ? geoError.code === "permission_denied"
        ? t("locationDenied")
        : t("locationUnavailable")
      : t("locating");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <Link href="/" aria-label={t("back")} className="flex size-12 items-center justify-center rounded-xl border-2 border-ink">
          <IconChevronLeft width={28} height={28} />
        </Link>
        <h1 className="text-3xl font-black">{t("chooseCourse")}</h1>
      </header>

      <input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        placeholder={t("searchPlaceholder")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="min-h-14 w-full rounded-xl border-2 border-ink bg-white px-4 text-lg placeholder:text-neutral-500"
      />

      {geoMessage ? <p className="text-sm font-medium text-muted">📍 {geoMessage}</p> : null}

      {error ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border-2 border-danger bg-red-50 p-4 font-medium text-danger">
          {t("loadError")}
          <button onClick={() => setReload((n) => n + 1)} className="min-h-12 rounded-lg border-2 border-danger px-4 font-bold">
            {t("retry")}
          </button>
        </div>
      ) : courses === null ? (
        <ul className="flex flex-col gap-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-24 animate-pulse rounded-2xl bg-neutral-200" />
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <p className="py-8 text-center text-lg text-muted">{t("noCourses")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {courses.map((c) => (
            <li key={c.id}>
              <Link
                href={`/play/${c.id}`}
                className="flex min-h-24 items-center gap-3 rounded-2xl border-2 border-ink bg-white p-4 active:bg-neutral-100"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xl font-black">{c.name}</span>
                  <span className="truncate text-muted">
                    {[c.clubName !== c.name ? c.clubName : null, c.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="text-sm font-bold">{t("holes", { count: c.holesCount })}</span>
                </span>
                {c.distanceM != null ? (
                  <span className="shrink-0 text-right text-lg font-black tabular">
                    {t("km", { distance: (c.distanceM / 1000).toLocaleString("es-AR", { maximumFractionDigits: c.distanceM < 10_000 ? 1 : 0 }) })}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
