import { CircleCheck, CircleDashed, CircleDot, CircleX, FileText, Ban, type LucideIcon } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type Tone = "ok" | "pending" | "declined" | "cancelled" | "neutral" | "info";

const TONES: Record<Tone, string> = {
  ok: "bg-ok-bg text-forest-deep border-ok/25",
  pending: "bg-pending-bg text-pending-text border-pending/30",
  declined: "bg-declined-bg text-declined-text border-declined/30",
  cancelled: "bg-cancelled-bg text-ink-mute border-cancelled/40",
  neutral: "bg-paper-2 text-ink-soft border-line",
  info: "bg-white text-jk border-jk/20",
};

/** Badge de status: sempre ícone + texto, nunca só a cor. */
export function Badge({ tone, icon, children }: { tone: Tone; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 h-6 px-2 rounded-full border text-[12.5px] font-medium whitespace-nowrap",
        TONES[tone],
      )}
    >
      {icon ? <Icon icon={icon} size={14} /> : null}
      {children}
    </span>
  );
}

export const EVENT_STATUS: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  orcamento: { label: "Orçamento", tone: "neutral", icon: FileText },
  contratado: { label: "Contratado", tone: "info", icon: CircleDot },
  em_planejamento: { label: "Em planejamento", tone: "pending", icon: CircleDashed },
  realizado: { label: "Realizado", tone: "ok", icon: CircleCheck },
  cancelado: { label: "Cancelado", tone: "cancelled", icon: Ban },
};

export const RSVP_STATUS: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  confirmado: { label: "Confirmado", tone: "ok", icon: CircleCheck },
  pendente: { label: "Pendente", tone: "pending", icon: CircleDashed },
  recusado: { label: "Recusado", tone: "declined", icon: CircleX },
};

export function EventStatusBadge({ status }: { status: string }) {
  const s = EVENT_STATUS[status] ?? EVENT_STATUS.orcamento;
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {s.label}
    </Badge>
  );
}
