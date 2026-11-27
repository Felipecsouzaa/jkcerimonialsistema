import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  Clock,
  Eye,
  FileText,
  Handshake,
  Hourglass,
  Lightbulb,
  Send,
  Star,
  type LucideIcon,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type Tone = "ok" | "pending" | "declined" | "cancelled" | "neutral" | "info";

const TONES: Record<Tone, string> = {
  ok: "bg-ok-bg text-forest-deep border-ok/25",
  pending: "bg-pending-bg text-pending-text border-pending/30",
  declined: "bg-declined-bg text-declined-text border-declined/30",
  cancelled: "bg-cancelled-bg text-ink-mute border-cancelled/40",
  neutral: "bg-paper-2 text-ink-soft border-line",
  info: "bg-white text-jk border-jk/20",
};

/** Badge de status: sempre ícone + texto, nunca só a cor. */
export function Badge({
  tone,
  icon,
  children,
  className,
}: {
  tone: Tone;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 h-6 px-2 rounded-full border text-[12.5px] font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {icon ? <Icon icon={icon} size={14} /> : null}
      {children}
    </span>
  );
}

type StatusDef = { label: string; tone: Tone; icon: LucideIcon };

/** Todos os status do sistema, por tipo. Um lugar só para rótulo, cor e ícone. */
export const STATUS = {
  evento: {
    orcamento: { label: "Orçamento", tone: "neutral", icon: FileText },
    contratado: { label: "Contratado", tone: "info", icon: CircleDot },
    em_planejamento: { label: "Em planejamento", tone: "info", icon: CircleDashed },
    realizado: { label: "Realizado", tone: "ok", icon: CircleCheck },
    cancelado: { label: "Cancelado", tone: "cancelled", icon: Ban },
  },
  rsvp: {
    confirmado: { label: "Confirmado", tone: "ok", icon: CircleCheck },
    pendente: { label: "Pendente", tone: "pending", icon: Hourglass },
    recusado: { label: "Recusado", tone: "declined", icon: CircleX },
  },
  envio: {
    nao_enviado: { label: "Não enviado", tone: "neutral", icon: Clock },
    enviado: { label: "Enviado", tone: "info", icon: Send },
    visualizado: { label: "Visualizado", tone: "ok", icon: Eye },
  },
  tarefa: {
    a_fazer: { label: "A fazer", tone: "neutral", icon: CircleDashed },
    em_andamento: { label: "Em andamento", tone: "info", icon: CircleDot },
    aguardando_cliente: { label: "Aguardando cliente", tone: "pending", icon: Hourglass },
    concluida: { label: "Concluída", tone: "ok", icon: CircleCheck },
  },
  fornecedor: {
    indicado: { label: "Indicado", tone: "neutral", icon: Lightbulb },
    escolhido_pelo_cliente: { label: "Escolhido pelo cliente", tone: "pending", icon: Star },
    contratado: { label: "Contratado", tone: "ok", icon: Handshake },
    descartado: { label: "Descartado", tone: "cancelled", icon: Ban },
  },
} satisfies Record<string, Record<string, StatusDef>>;

export type StatusKind = keyof typeof STATUS;

export function StatusBadge({ kind, status }: { kind: StatusKind; status: string }) {
  const defs = STATUS[kind] as Record<string, StatusDef>;
  const s = defs[status];
  if (!s) return null;
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {s.label}
    </Badge>
  );
}

export function EventStatusBadge({ status }: { status: string }) {
  return <StatusBadge kind="evento" status={status} />;
}
