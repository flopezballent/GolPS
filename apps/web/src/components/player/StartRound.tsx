"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseDetailDto } from "@golps/contracts";
import { allowedStartHoles, createRound, isHoleComplete } from "@golps/core";
import { UnitToggle } from "@/components/player/UnitToggle";
import { Button } from "@/components/ui/Button";
import { IconChevronLeft } from "@/components/ui/Icons";
import { fetchCourse } from "@/lib/player/api";
import { newId } from "@/lib/player/id";
import { requestPersistentStorage, saveRound, setCurrentRoundId } from "@/lib/player/store";
import { CourseRounds } from "./CourseRounds";
import { useUnit } from "@/lib/player/useUnit";

export function StartRound({ courseId }: { courseId: string }) {
  const t = useTranslations("player");
  const router = useRouter();
  const [course, setCourse] = useState<CourseDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startHole, setStartHole] = useState(1);
  const [unit, setUnit] = useUnit();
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

  async function start() {
    if (!course) return;
    setStarting(true);
    const round = createRound({
      id: newId(),
      now: Date.now(),
      startHole,
      course: { id: course.id, name: course.name, clubName: course.clubName, holesCount: course.holesCount, holes: course.holes },
    });
    await saveRound(round);
    setCurrentRoundId(round.id);
    void requestPersistentStorage();
    router.push(`/round/${round.id}`);
  }

  const incomplete = course ? course.holes.some((h) => !isHoleComplete(h)) : false;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-2">
        <Link href="/play" aria-label={t("back")} className="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-ink">
          <IconChevronLeft width={28} height={28} />
        </Link>
        {course ? (
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-black leading-tight">{course.name}</h1>
            <p className="truncate text-muted">{[course.clubName !== course.name ? course.clubName : null, course.city].filter(Boolean).join(" · ")}</p>
          </div>
        ) : (
          <div className="h-10 flex-1 animate-pulse rounded-lg bg-neutral-200" />
        )}
      </header>

      {error ? <p className="rounded-xl border-2 border-danger bg-red-50 p-4 font-medium text-danger">{error}</p> : null}

      {course ? (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">{t("startHole")}</h2>
            <div className="grid grid-cols-2 gap-3">
              {allowedStartHoles(course.holesCount).map((n) => (
                <button
                  key={n}
                  onClick={() => setStartHole(n)}
                  aria-pressed={startHole === n}
                  className={`min-h-20 rounded-2xl border-2 border-ink text-2xl font-black ${startHole === n ? "bg-ink text-white" : "bg-white"}`}
                >
                  {t("startHoleN", { n })}
                </button>
              ))}
            </div>
          </section>

          <section className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t("units")}</h2>
            <UnitToggle unit={unit} onChange={setUnit} />
          </section>

          {incomplete ? <p className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-warn">⚠ {t("incompleteWarning")}</p> : null}

          <Button size="xl" className="min-h-20 text-2xl" onClick={start} disabled={starting}>
            {t("start")}
          </Button>

          <CourseRounds courseId={course.id} />
        </>
      ) : null}
    </main>
  );
}
