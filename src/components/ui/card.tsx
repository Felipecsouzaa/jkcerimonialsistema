import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

/** Card branco, borda fina #E4E2D9, raio 12 px. */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("bg-white border border-line rounded-[var(--radius-card)]", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
      <div>
        <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
        {description ? <p className="text-sm text-ink-mute mt-0.5">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

/** Número em destaque (painel do evento). */
export function StatCard({
  label,
  value,
  icon,
  detail,
}: {
  label: string;
  value: number | string;
  icon?: LucideIcon;
  detail?: string;
}) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm text-ink-mute">
        {icon ? <Icon icon={icon} size={16} /> : null}
        {label}
      </p>
      <p className="mt-1 text-[28px] leading-none font-semibold text-ink tabular">{value}</p>
      {detail ? <p className="mt-1.5 text-xs text-ink-mute">{detail}</p> : null}
    </Card>
  );
}

/** Barra "confirmados x pendentes x recusados". Os números ficam escritos ao lado (nunca só a cor). */
export function RsvpBar({
  confirmed,
  pending,
  declined,
  showLegend = true,
}: {
  confirmed: number;
  pending: number;
  declined: number;
  showLegend?: boolean;
}) {
  const total = confirmed + pending + declined;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  return (
    <div>
      <div
        className="flex h-2 w-full overflow-hidden rounded-full bg-paper-2"
        role="img"
        aria-label={`${confirmed} confirmados, ${pending} pendentes, ${declined} recusados`}
      >
        <span className="bg-ok" style={{ width: `${pct(confirmed)}%` }} />
        <span className="bg-pending" style={{ width: `${pct(pending)}%` }} />
        <span className="bg-declined" style={{ width: `${pct(declined)}%` }} />
      </div>
      {showLegend ? (
        <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-ink-mute tabular" aria-hidden="true">
          <span>
            <b className="font-semibold text-forest-deep">{confirmed}</b> confirmados
          </span>
          <span>
            <b className="font-semibold text-pending-text">{pending}</b> pendentes
          </span>
          <span>
            <b className="font-semibold text-declined-text">{declined}</b> recusados
          </span>
        </p>
      ) : null}
    </div>
  );
}

/** Barra de progresso simples ("64% do planejamento concluído"). */
export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span className="text-ink-soft">{label}</span>
        <span className="font-semibold text-ink tabular">{v}%</span>
      </div>
      <div
        className="h-2 rounded-full bg-paper-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className="h-full bg-forest rounded-full transition-[width] duration-200" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

/** Estado vazio com o monograma e uma frase gentil. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-12">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/monograma-jk-verde.svg" alt="" width={40} height={38} className="opacity-25 mb-4" />
      <p className="font-display text-2xl text-ink">{title}</p>
      {children ? <div className="mt-2 max-w-sm text-ink-mute">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Bloco de carregamento. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-paper-2", className)} />;
}

/** Card de carregamento padrão (lista de eventos, convidados...). */
export function SkeletonCard() {
  return (
    <Card className="flex gap-4 p-4" aria-busy="true">
      <Skeleton className="size-16 rounded-[10px]" />
      <div className="flex-1 space-y-2.5 py-1">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <span className="sr-only">Carregando…</span>
    </Card>
  );
}

/** Iniciais num círculo (avatar sem foto). */
export function Avatar({ name, tone = "jk", size = 36 }: { name: string; tone?: "jk" | "client"; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-ZÀ-Ú]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold shrink-0",
        tone === "jk" ? "bg-jk text-sage" : "bg-paper-3 text-jk",
      )}
    >
      {initials}
    </span>
  );
}
