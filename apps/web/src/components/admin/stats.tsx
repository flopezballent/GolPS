import type { HoleStats } from "@/server/services/stats";

// Piezas de las pantallas de estadísticas (sin estado: sirven en Server Components).

/** Colores de los resultados respecto del par (se leen sobre el verde del panel). */
export const RESULT_COLORS = {
  eagles: "#facc15",
  birdies: "#4ade80",
  pars: "#f6f1e1",
  bogeys: "#fb923c",
  doubles: "#dc2626",
} as const satisfies Record<keyof HoleStats["results"], string>;

export const RESULT_KEYS = Object.keys(RESULT_COLORS) as (keyof HoleStats["results"])[];

const dec1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Promedio con un decimal («5,3»). */
export const fmtAvg = (n: number | null) => (n == null ? "—" : dec1.format(n));

/** Diferencia con el par con signo («+1,3», «−0,5», «E» si es par justo). */
export function fmtDiff(avg: number | null, par: number): string {
  if (avg == null) return "—";
  const d = Math.round((avg - par) * 10) / 10;
  if (d === 0) return "E";
  return `${d > 0 ? "+" : "−"}${dec1.format(Math.abs(d))}`;
}

/** Color de la diferencia: verde bajo par, crema en par, naranja/rojo sobre par. */
export function diffColor(avg: number | null, par: number): string {
  if (avg == null) return "text-cream/60";
  const d = avg - par;
  if (d < -0.05) return "text-[#4ade80]";
  if (d <= 0.5) return "text-cream";
  if (d <= 1.2) return "text-[#fb923c]";
  return "text-[#f87171]";
}

/** Barra apilada con la proporción de cada resultado. */
export function ResultsBar({ results, className = "" }: { results: HoleStats["results"]; className?: string }) {
  const total = RESULT_KEYS.reduce((a, k) => a + results[k], 0);
  if (!total) return <div className={`h-2 rounded-full bg-cream/15 ${className}`} aria-hidden />;
  return (
    <div className={`flex h-2 overflow-hidden rounded-full bg-cream/15 ${className}`} aria-hidden>
      {RESULT_KEYS.map((k) =>
        results[k] ? <span key={k} style={{ width: `${(results[k] / total) * 100}%`, background: RESULT_COLORS[k] }} /> : null,
      )}
    </div>
  );
}

export function StatTile({ label, value, sub, className = "" }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[18px] bg-black/20 px-4 py-3 ${className}`}>
      <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-gold">{label}</span>
      <span className="font-display text-[30px] font-bold leading-none tabular">{value}</span>
      {sub ? <span className="text-sm font-bold text-cream/75">{sub}</span> : null}
    </div>
  );
}

/** Referencia de colores de la barra de resultados. */
export function ResultsLegend({ labels }: { labels: Record<string, string> }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-cream/75">
      {RESULT_KEYS.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: RESULT_COLORS[k] }} />
          {labels[k]}
        </span>
      ))}
    </p>
  );
}
