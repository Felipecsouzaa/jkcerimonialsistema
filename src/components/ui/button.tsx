import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-btn)] font-medium whitespace-nowrap " +
  "transition duration-150 ease-out disabled:opacity-50 disabled:pointer-events-none select-none " +
  "aria-disabled:opacity-50 aria-disabled:pointer-events-none";

const sizes: Record<ButtonSize, string> = {
  md: "min-h-11 px-5 text-[15px]",
  lg: "min-h-13 px-6 text-base", // ações grandes do celular: "Enviar", "Chegou"
};

// Botão principal: sólido, elevação leve no hover, sem o brilho animado do site.
const variants: Record<ButtonVariant, string> = {
  primary: "bg-jk text-paper hover:bg-jk-hover hover:-translate-y-px hover:shadow-[0_4px_12px_rgba(13,46,30,.18)]",
  secondary: "bg-white text-jk border border-line hover:border-jk/30 hover:bg-paper-2",
  ghost: "text-jk hover:bg-paper-2",
  danger: "bg-white text-declined-text border border-declined/40 hover:bg-declined-bg",
};

export function buttonClass(variant: ButtonVariant = "primary", className?: string, size: ButtonSize = "md") {
  return cn(base, sizes[size], variants[variant], className);
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean }) {
  return (
    <button
      className={buttonClass(variant, className, size)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle size={18} strokeWidth={1.5} className="animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; children: ReactNode }) {
  return (
    <Link className={buttonClass(variant, className, size)} {...props}>
      {children}
    </Link>
  );
}

/** Botão só com ícone: o rótulo vira aria-label e dica ao passar o mouse. */
export function IconButton({
  label,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center size-11 rounded-[var(--radius-btn)] text-ink-soft",
        "hover:bg-paper-2 hover:text-jk transition-colors duration-150 disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
