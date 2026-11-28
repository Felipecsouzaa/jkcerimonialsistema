import type { Side } from "@/features/convidados/parse";
import type { MessageKind } from "./message";

/** Canais de envio. Hoje só o WhatsApp manual, o e-mail e "copiar link" funcionam. */
export type Channel = "whatsapp_manual" | "email" | "copia" | "whatsapp_api";

export type QueueGroup = {
  id: string;
  name: string;
  side: Side | null;
  /** Telefone para o WhatsApp: o do contato do grupo ou, se não houver, o da primeira pessoa com telefone. */
  phone: string | null;
  email: string | null;
  link: string | null;
  send_status: "nao_enviado" | "enviado" | "visualizado";
  sent_at: string | null;
  sent_channel: Channel | null;
  reminded_at: string | null;
  people: number;
  pending: number;
};

export type SendQueueData = {
  eventId: string;
  eventTitle: string;
  dateLabel: string;
  messages: Record<MessageKind, string>;
  /** Se a mensagem é a padrão do sistema (não foi editada). */
  customized: Record<MessageKind, boolean>;
  emailSubject: string;
  emailReady: boolean;
  groups: QueueGroup[];
};
