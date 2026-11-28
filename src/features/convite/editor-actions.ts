"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, fromBytea } from "@/lib/tokens";

const schema = z.object({
  display_title: z.string().trim().max(120).nullable(),
  invite_text: z.string().trim().max(600).nullable(),
  style: z.enum(["classico", "romantico", "festa", "infantil", "corporativo"]),
  opening: z.enum(["envelope", "iris"]),
  show_countdown: z.boolean(),
  show_map: z.boolean(),
  host_message: z.string().trim().max(600).nullable(),
});

export type InviteTemplateInput = z.infer<typeof schema>;

export async function saveInviteTemplate(eventId: string, input: InviteTemplateInput): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row = {
    ...parsed.data,
    display_title: parsed.data.display_title || null,
    invite_text: parsed.data.invite_text || null,
    host_message: parsed.data.host_message || null,
  };
  const supabase = await createClient();
  const { error } = await supabase.from("invite_templates").upsert({ event_id: eventId, ...row }, { onConflict: "event_id" });
  if (error) return { error: "Não foi possível salvar o convite." };
  await logActivity(supabase, profile, { eventId, action: "convite.editado", data: { estilo: row.style } });
  revalidatePath(`/eventos/${eventId}/convite`);
  return {};
}

/** Link do convite individual de um grupo (para a JK ver como o convidado vê). */
export async function guestInviteUrl(eventId: string, groupId: string): Promise<{ url?: string; error?: string }> {
  await requireProfile(["admin", "equipe"]);
  const supabase = await createClient();
  const { data } = await supabase.from("guest_groups").select("token_enc").eq("id", groupId).eq("event_id", eventId).maybeSingle();
  if (!data) return { error: "Convite não encontrado." };
  try {
    return { url: `${publicEnv.appUrl.replace(/\/$/, "")}/c/${decryptToken(fromBytea(data.token_enc as string))}` };
  } catch {
    return { error: "Não foi possível ler o link deste convite." };
  }
}
