"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import type { LatLng } from "@golps/core";
import type { ActionResult } from "@/app/admin/actions";
import { GolfMap } from "@/components/map/GolfMap";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Input } from "@/components/ui/Field";
import { useLocation } from "@/lib/location/useLocation";

const ARGENTINA: LatLng = { lat: -38.4, lng: -63.6 };

interface Props {
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  initial?: { name: string; holesCount: 9 | 18; city: string | null; address: string | null; location: LatLng | null };
  submitLabel: string;
}

export function CourseForm({ action, initial, submitLabel }: Props) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(action, null);
  const [location, setLocation] = useState<LatLng | null>(initial?.location ?? null);
  const [holesCount, setHolesCount] = useState<9 | 18>(initial?.holesCount ?? 18);
  const [locating, setLocating] = useState(false);
  const { fix, error: geoError } = useLocation(locating);
  const [mapKey, setMapKey] = useState(0);

  // Cuando llega la primera lectura de GPS, la usamos y dejamos de escuchar.
  if (locating && fix) {
    setLocation({ lat: fix.lat, lng: fix.lng });
    setLocating(false);
    setMapKey((k) => k + 1); // recentrar el mapa
  }

  const shrinking = initial?.holesCount === 18 && holesCount === 9;

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state && !state.ok ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? <Alert tone="success">{t("common.saved")}</Alert> : null}

      <Field label={t("admin.course.name")}>
        <Input name="name" required minLength={2} maxLength={120} defaultValue={initial?.name} />
      </Field>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-cream/80">{t("admin.course.holes")}</legend>
        <div className="grid grid-cols-2 gap-3">
          {([9, 18] as const).map((n) => (
            <label
              key={n}
              className={`flex min-h-14 cursor-pointer items-center justify-center rounded-[16px] text-xl font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-gold ${holesCount === n ? "bg-cream text-ink" : "border-[1.5px] border-cream/50 text-cream"}`}
            >
              <input type="radio" name="holesCount" value={n} checked={holesCount === n} onChange={() => setHolesCount(n)} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
        {shrinking ? <p className="font-medium text-gold">{t("admin.course.reduceHolesWarning")}</p> : null}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("admin.course.city")}>
          <Input name="city" maxLength={120} defaultValue={initial?.city ?? ""} />
        </Field>
        <Field label={t("admin.course.address")}>
          <Input name="address" maxLength={200} defaultValue={initial?.address ?? ""} />
        </Field>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-cream/80">{t("admin.course.location")}</span>
        <span className="text-sm text-cream/70">{t("admin.course.locationHelp")}</span>
        <GolfMap
          key={mapKey}
          className="h-72 overflow-hidden rounded-[16px] border border-cream/25"
          initialCenter={location ?? ARGENTINA}
          initialZoom={location ? 15 : 4}
          markers={location ? [{ id: "course", kind: "pin", position: location, draggable: true }] : []}
          onMapClick={setLocation}
          onMarkerDragEnd={(_, p) => setLocation(p)}
        />
        <Button type="button" variant="secondary" size="md" onClick={() => setLocating(true)} disabled={locating}>
          {locating ? t("admin.course.locating") : `📍 ${t("admin.course.useMyLocation")}`}
        </Button>
        {geoError ? <Alert>{geoError.message ?? geoError.code}</Alert> : null}
        <input type="hidden" name="location" value={location ? JSON.stringify(location) : ""} />
      </div>

      <Button type="submit" size="xl" className="font-display" disabled={pending}>
        {pending ? t("common.saving") : submitLabel}
      </Button>
    </form>
  );
}
