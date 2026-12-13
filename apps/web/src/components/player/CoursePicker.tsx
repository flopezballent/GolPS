"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseSummaryDto } from "@golps/contracts";
import { IconChevronLeft, IconPin, IconSearch } from "@/components/ui/Icons";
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

  const km = (m: number) => (m / 1000).toLocaleString("es-AR", { maximumFractionDigits: m < 10_000 ? 1 : 0 });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Fija arriba al scrollear */}
      <header className="sticky top-0 z-20 -mx-5 bg-augusta px-5 pb-3 pt-[max(1.75rem,env(safe-area-inset-top))] shadow-[0_10px_14px_-14px_rgba(0,0,0,0.6)] flex items-center gap-3.5">
        <Link href="/" aria-label={t("back")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        <h1 className="font-display text-[32px] font-bold leading-tight">{t("chooseCourse")}</h1>
      </header>

      <label className="flex h-[54px] items-center gap-2.5 rounded-[16px] border border-cream/25 bg-black/20 px-4">
        <IconSearch width={20} height={20} strokeWidth={2} className="shrink-0 text-cream/75" />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          aria-label={t("searchPlaceholder")}
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-base text-cream outline-none placeholder:text-cream/60"
        />
      </label>

      {geoMessage ? (
        <p className="flex items-center gap-2 text-sm text-cream/75">
          <IconPin width={16} height={16} strokeWidth={2} className="shrink-0" />
          {geoMessage}
        </p>
      ) : null}

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-[20px] border border-cream/25 bg-black/20 p-4 font-medium">
          {t("loadError")}
          <button onClick={() => setReload((n) => n + 1)} className="min-h-12 rounded-[16px] border-[1.5px] border-cream/70 px-4 font-semibold">
            {t("retry")}
          </button>
        </div>
      ) : courses === null ? (
        <ul className="flex flex-col gap-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-[100px] animate-pulse rounded-[20px] bg-black/20" />
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <p className="py-8 text-center font-display text-lg italic text-cream/75">{t("noCourses")}</p>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-gold">{coords ? t("nearYou") : t("courses")}</h2>
          <ul className="flex flex-col gap-3">
            {courses.map((c, i) => {
              const featured = i === 0 && coords != null;
              const club = [c.clubName !== c.name ? c.clubName : null, c.city].filter(Boolean).join(" · ");
              return (
                <li key={c.id}>
                  <Link
                    href={`/play/${c.id}`}
                    className={`flex items-center gap-3.5 rounded-[20px] py-[18px] pl-5 pr-[18px] ${featured ? "bg-cream text-ink" : "border border-cream/25 active:bg-black/10"}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className={`truncate font-display text-[22px] font-bold leading-tight ${featured ? "text-ink" : ""}`}>{c.name}</span>
                      {club ? <span className={`truncate text-sm ${featured ? "text-muted" : "text-cream/75"}`}>{club}</span> : null}
                      <span className={`mt-0.5 text-[13px] font-semibold ${featured ? "text-augusta" : "text-gold"}`}>{t("holes", { count: c.holesCount })}</span>
                    </span>
                    {c.distanceM != null ? (
                      <span className="flex shrink-0 flex-col items-end">
                        <span className="text-[26px] font-extrabold leading-none tracking-tight tabular">{km(c.distanceM)}</span>
                        <span className={`text-xs font-semibold tracking-[0.08em] ${featured ? "text-muted" : "text-cream/75"}`}>KM</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
