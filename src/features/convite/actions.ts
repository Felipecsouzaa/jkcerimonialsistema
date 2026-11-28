"use server";

import { revalidatePath } from "next/cache";
import { createAnonClient } from "@/lib/supabase/anon";
import { isTokenShape } from "@/lib/tokens";

const MESSAGES: Record<string, string> = {
  convite_invalido: "Este convite não está mais disponível.",
  prazo_encerrado: "O prazo para confirmar terminou. Fale com os anfitriões.",
  ninguem_marcado: "Marque quem vai.",
  lugares_excedidos: "Há mais pessoas marcadas do que lugares neste convite.",
};

function friendly(message?: string) {
  const key = Object.keys(MESSAGES).find((k) => message?.includes(k));
  return key ? MESSAGES[key] : "Não foi possível enviar agora. Tente de novo em instantes.";
}

export async function submitRsvp(
  token: string,
  input: { attending: boolean; people: Array<{ id: string; going: boolean; notes?: string }>; message: string },
): Promise<{ error?: string }> {
  if (!isTokenShape(token)) return { error: MESSAGES.convite_invalido };
  const { error } = await createAnonClient().rpc("guest_rsvp", {
    p_token: token,
    p_attending: input.attending,
    p_people: input.people,
    p_message: input.message.slice(0, 1000),
    p_origin: "convite",
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/c/${token}`);
  return {};
}

/** O convidado abriu o convite no navegador (a prévia do WhatsApp não roda isto). */
export async function markViewed(token: string): Promise<void> {
  if (!isTokenShape(token)) return;
  await createAnonClient().rpc("guest_mark_viewed", { p_token: token });
}
