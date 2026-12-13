import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "gold" | "outline";
type Size = "md" | "lg" | "xl";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[16px] font-bold transition-colors select-none disabled:opacity-50 disabled:pointer-events-none";
const variants: Record<Variant, string> = {
  // Todo va sobre fondo verde: primario dorado, secundario con borde crema, peligro bordó.
  primary: "bg-gold text-ink hover:brightness-95 active:brightness-90",
  secondary: "border-[1.5px] border-cream/70 text-cream font-semibold hover:bg-white/5 active:bg-black/10",
  danger: "bg-burgundy text-cream hover:brightness-110 active:brightness-90",
  ghost: "text-cream hover:bg-white/5 active:bg-black/10",
  gold: "bg-gold text-ink hover:brightness-95 active:brightness-90",
  outline: "border-[1.5px] border-cream/70 text-cream font-semibold hover:bg-white/5 active:bg-black/10",
};
// Áreas táctiles grandes: 48 / 56 / 64 px.
const sizes: Record<Size, string> = {
  md: "min-h-12 px-4 text-base",
  lg: "min-h-14 px-5 text-lg",
  xl: "min-h-16 px-6 text-xl",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = "primary",
  size = "lg",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "lg",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
