import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("block text-sm font-medium text-ink mb-1.5", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "w-full min-h-11 px-3.5 rounded-[var(--radius-btn)] bg-white border border-line text-ink text-[15px]",
        "placeholder:text-ink-mute/70 transition-colors duration-150",
        "hover:border-jk/25 focus:border-forest focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-forest/20",
        "aria-[invalid=true]:border-declined",
        className,
      )}
      {...props}
    />
  );
}

/** Rótulo + campo + mensagem de ajuda/erro. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-erro`} className="mt-1.5 text-sm text-declined-text" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-ink-mute">{hint}</p>
      ) : null}
    </div>
  );
}
