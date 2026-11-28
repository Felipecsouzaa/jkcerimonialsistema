import type { EventStatus, EventType, HostRole, ServiceType } from "@/types/db";

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  casamento: "Casamento",
  "15_anos": "15 anos",
  "1_ano": "1 ano",
  aniversario: "Aniversário",
  corporativo: "Corporativo",
  outro: "Outro",
};

/**
 * Cor por tipo de evento na agenda. Usada só em detalhes (barra lateral do card,
 * ponto); o tipo também aparece escrito, então a cor nunca é a única informação.
 */
export const EVENT_TYPE_COLOR: Record<EventType, string> = {
  casamento: "#3F7D53",
  "15_anos": "#B5677D",
  "1_ano": "#5B8FB0",
  aniversario: "#B7892F",
  corporativo: "#4A5560",
  outro: "#7A837D",
};

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  orcamento: "Orçamento",
  contratado: "Contratado",
  em_planejamento: "Em planejamento",
  realizado: "Realizado",
  cancelado: "Cancelado",
};

export const SERVICE_LABEL: Record<ServiceType, string> = {
  assessoria: "Assessoria",
  cerimonial: "Cerimonial",
  completo: "Completo (assessoria + cerimonial)",
};

export const HOST_ROLE_LABEL: Record<HostRole, string> = {
  noiva: "Noiva",
  noivo: "Noivo",
  debutante: "Debutante",
  responsavel: "Responsável",
  empresa: "Empresa",
  outro: "Outro",
};

/** Papel padrão do anfitrião conforme o tipo do evento (para o primeiro cadastro). */
export function defaultHostRoles(type: EventType): HostRole[] {
  switch (type) {
    case "casamento":
      return ["noiva", "noivo"];
    case "15_anos":
      return ["debutante", "responsavel"];
    case "1_ano":
    case "aniversario":
      return ["responsavel"];
    case "corporativo":
      return ["empresa"];
    default:
      return ["responsavel"];
  }
}
