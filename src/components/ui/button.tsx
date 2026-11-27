import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const base =
  "inline-flex items-center justify-center gap-2 min-h-11 px-5 rounded-[var(--radius-btn)] text-[15px] font-medium " +
  "transition duration-150 ease-out disabled:opacity-50 disabled:pointer-events-none select-none";

const variants: Record<Variant, string> = {
  primary: "bg-jk text-paper hover:bg-jk-hover hover:-translate-y-px hover:shadow-[0_4px_12px_rgba(13,46,30,.18)]",
  secondary: "bg-white text-jk border border-line hover:border-jk/30 hover:bg-paper-2",
  ghost: "text-jk hover:bg-paper-2",
  danger: "bg-white text-declined-text border border-declined/40 hover:bg-declined-bg",
};

export function buttonClass(variant: Variant = "primary", className?: string) {
  return cn(base, variants[variant], className);
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; children: ReactNode }) {
  return (
    <Link className={buttonClass(variant, className)} {...props}>
      {children}
    </Link>
  );
}
