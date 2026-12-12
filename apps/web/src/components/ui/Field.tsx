import type { ComponentProps, ReactNode } from "react";

export const inputClass =
  "min-h-14 w-full rounded-xl border-2 border-ink bg-white px-4 text-lg text-ink placeholder:text-neutral-500";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-base font-bold">{label}</span>
      {children}
      {hint ? <span className="text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "border-danger bg-red-50 text-danger",
    success: "border-brand bg-brand-light text-brand-dark",
    info: "border-ink bg-neutral-50 text-ink",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border-2 px-4 py-3 font-medium ${tones[tone]}`}>
      {children}
    </div>
  );
}
