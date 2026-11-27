import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/** Base visual de todos os campos: 44 px de altura, borda fina, foco verde. */
export const controlClass = cn(
  "w-full min-h-11 px-3.5 rounded-[var(--radius-btn)] bg-white border border-line text-ink text-[15px]",
  "placeholder:text-ink-mute/70 transition-colors duration-150",
  "hover:border-jk/25 focus:border-forest focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-forest/20",
  "aria-[invalid=true]:border-declined aria-[invalid=true]:focus:ring-declined/20",
  "disabled:bg-paper-2 disabled:text-ink-mute disabled:cursor-not-allowed",
);

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("block text-sm font-medium text-ink mb-1.5", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={cn(controlClass, "py-2.5 leading-relaxed resize-y", className)} {...props} />;
}

/** Select nativo (melhor no celular: abre a roda de opções do sistema). */
export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(controlClass, "appearance-none pr-10 cursor-pointer", className)} {...props}>
        {children}
      </select>
      <ChevronDown
        size={18}
        strokeWidth={1.5}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-mute"
      />
    </div>
  );
}

/** Data nativa: o navegador mostra dd/mm/aaaa em português; o valor é aaaa-mm-dd. */
export function DateInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="date" className={cn(controlClass, "tabular", className)} {...props} />;
}

export function TimeInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="time" className={cn(controlClass, "tabular", className)} {...props} />;
}

export function Checkbox({ label, hint, className, id, ...props }: Omit<ComponentProps<"input">, "type"> & {
  label: string;
  hint?: string;
}) {
  return (
    <label htmlFor={id} className={cn("flex items-start gap-3 min-h-11 py-2 cursor-pointer", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 rounded-[5px] border-line accent-[var(--color-jk)] cursor-pointer"
        {...props}
      />
      <span>
        <span className="block text-[15px] text-ink">{label}</span>
        {hint ? <span className="block text-sm text-ink-mute">{hint}</span> : null}
      </span>
    </label>
  );
}

/** Liga/desliga (checkbox com cara de interruptor; mantém o comportamento nativo de formulário). */
export function Switch({ label, hint, id, className, ...props }: Omit<ComponentProps<"input">, "type"> & {
  label: string;
  hint?: string;
}) {
  return (
    <label htmlFor={id} className={cn("flex items-center justify-between gap-4 min-h-11 py-2 cursor-pointer", className)}>
      <span>
        <span className="block text-[15px] text-ink">{label}</span>
        {hint ? <span className="block text-sm text-ink-mute">{hint}</span> : null}
      </span>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" {...props} />
        <span
          aria-hidden="true"
          className={cn(
            "h-7 w-12 rounded-full bg-paper-3 transition-colors duration-150",
            "peer-checked:bg-forest peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-forest",
            "peer-disabled:opacity-50",
          )}
        />
        <span
          aria-hidden="true"
          className="absolute left-1 top-1 size-5 rounded-full bg-white shadow-sm transition-transform duration-150 peer-checked:translate-x-5"
        />
      </span>
    </label>
  );
}

/** Rótulo + campo + ajuda ou erro. Use `optional` para marcar campos não obrigatórios. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>
        {label}
        {optional ? <span className="font-normal text-ink-mute"> (opcional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-erro`} className="mt-1.5 text-sm text-declined-text" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-ajuda`} className="mt-1.5 text-sm text-ink-mute">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
