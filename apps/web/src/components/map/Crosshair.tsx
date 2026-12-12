/** Mira fija en el centro de un mapa (decorativa: no captura toques). */
export function Crosshair({ className = "" }: { className?: string }) {
  const ticks = "M22 4v12M22 28v12M4 22h12M28 22h12";
  return (
    <svg
      className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${className}`}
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
