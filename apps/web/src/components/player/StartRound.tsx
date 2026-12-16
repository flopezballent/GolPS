"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseDetailDto } from "@golps/contracts";
import { createRound, isHoleComplete, type TeeColor } from "@golps/core";
import { IconAlert, IconChevronLeft } from "@/components/ui/Icons";
import { fetchCourse } from "@/lib/player/api";
import { newId } from "@/lib/player/id";
import { getPlayerSession } from "@/lib/player/session";
import { requestPersistentStorage, saveRound, setCurrentRoundId } from "@/lib/player/store";
import { StartSetup } from "./StartSetup";

/** Cancha elegida: se configura la ronda (hoyo de salida, tee, unidades) y se empieza. */
export function StartRound({ courseId }: { courseId: string }) {
  const t = useTranslations("player");
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchCourse(courseId, ctrl.signal)
      .then(setCourse)
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      });
    return () => ctrl.abort();
  }, [courseId]);

  async function start({ startHole, tee }: { startHole: number; tee: TeeColor }) {
    if (!course) return;
    setStarting(true);
    const session = await getPlayerSession();
    if (!session) {
      router.push(`/login?next=${encodeURIComponent(`/play/${courseId}`)}`);
      return;
    }
    const created = createRound({
      id: newId(),
      now: Date.now(),
      startHole,
      tee,
      course: {
        id: course.id,
        name: course.name,
        clubName: course.clubName,
        holesCount: course.holesCount,
        holes: course.holes,
        features: course.features,
      },
    });
    const round = { ...created, userId: session.userId };
    await saveRound(round);
    setCurrentRoundId(round.id);
    void requestPersistentStorage();
    router.push(`/round/${round.id}`);
  }

  const incomplete = course ? course.holes.some((h) => !isHoleComplete(h)) : false;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))] [@media(max-height:640px)]:gap-4 [@media(max-height:640px)]:pb-[max(1rem,env(safe-area-inset-bottom))] [@media(max-height:640px)]:pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3.5">
        <Link href="/play" aria-label={t("back")} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-black/20">
          <IconChevronLeft width={20} height={20} strokeWidth={2.4} />
        </Link>
        {course ? (
          <div className="min-w-0">
            <h1 className="truncate font-display text-[30px] font-bold leading-tight [@media(max-height:640px)]:text-[26px]">{course.name}</h1>
            <p className="truncate text-sm text-cream/80">
              {[course.clubName !== course.name ? course.clubName : null, course.city].filter(Boolean).join(" · ")}
            </p>
          </div>
        ) : (
          <div className="h-10 flex-1 animate-pulse rounded-[14px] bg-black/20" />
        )}
      </header>

      {error ? <p className="rounded-[20px] border border-cream/25 bg-black/20 p-4 font-medium">{error}</p> : null}

      {course ? (
        <>
          {incomplete ? (
            <p className="flex items-start gap-2 rounded-[16px] bg-black/20 p-3 text-sm text-cream/90">
              <IconAlert width={18} height={18} strokeWidth={2} className="mt-0.5 shrink-0 text-gold" />
              {t("incompleteWarning")}
            </p>
          ) : null}

          {/* Directo a configurar la ronda: hoyo de salida, tee y unidades. */}
          <StartSetup holesCount={course.holesCount} starting={starting} onStart={start} />
        </>
      ) : null}
    </main>
  );
}
