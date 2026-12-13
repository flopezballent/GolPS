import type { ComponentProps, ReactNode } from "react";

export const inputClass =
  "min-h-14 w-full rounded-[16px] border border-cream/25 bg-black/20 px-4 text-lg text-cream outline-none placeholder:text-cream/50 focus:border-gold";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold uppercase tracking-[0.2em] text-cream/80">{label}</span>
      {children}
      {hint ? <span className="text-sm text-cream/70">{hint}</span> : null}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "border-cream/15 bg-burgundy text-cream",
    success: "border-gold/60 bg-black/20 text-gold",
    info: "border-cream/25 bg-black/20 text-cream",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-[16px] border px-4 py-3 font-medium ${tones[tone]}`}>
      {children}
    </div>
  );
}
