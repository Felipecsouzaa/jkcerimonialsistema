/**
 * Mensagens de convite e lembrete com variáveis:
 * {nome_grupo} {nome_evento} {data} {link}
 */

export const MESSAGE_VARS = ["{nome_grupo}", "{nome_evento}", "{data}", "{link}"] as const;

export type MessageKind = "convite" | "lembrete";

export type MessageVars = {
  nome_grupo: string;
  nome_evento: string;
  data: string;
  link: string;
};

export const DEFAULT_MESSAGES: Record<MessageKind, string> = {
  convite:
    "Olá, {nome_grupo}! 💌\n\nVocês são nossos convidados para *{nome_evento}*.\n📅 {data}\n\nToque no link para abrir o convite e confirmar a presença:\n{link}\n\nCom carinho,\nJK Cerimonial",
  lembrete:
    "Olá, {nome_grupo}! 😊\n\nPassando para lembrar de confirmar a presença em *{nome_evento}* ({data}). Leva menos de um minuto:\n{link}\n\nObrigada!\nJK Cerimonial",
};

/** Troca as variáveis pelos valores. Variável desconhecida fica como está. */
export function fillMessage(template: string, vars: MessageVars): string {
  return template.replace(/\{(nome_grupo|nome_evento|data|link)\}/g, (_, k: keyof MessageVars) => vars[k]);
}

/** Avisos sobre o texto: sem {link} o convidado não tem onde confirmar. */
export function messageWarnings(template: string): string[] {
  const out: string[] = [];
  if (!template.includes("{link}")) out.push("A mensagem está sem {link}: o convidado não vai ter onde confirmar.");
  const unknown = template.match(/\{[^}\s]+\}/g)?.filter((v) => !(MESSAGE_VARS as readonly string[]).includes(v)) ?? [];
  if (unknown.length) out.push(`Variável desconhecida: ${[...new Set(unknown)].join(", ")}`);
  return out;
}
