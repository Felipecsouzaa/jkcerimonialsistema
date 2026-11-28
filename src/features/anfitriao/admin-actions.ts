"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, fromBytea, newStoredToken, toBytea } from "@/lib/tokens";

export type HostLinkInfo = { url: string | null; lockedAt: string | null; error?: string };

const base = () => publicEnv.appUrl.replace(/\/$/, "");

/** Link ativo do anfitrião (o mesmo de sempre, para copiar de novo). */
export async function getHostLink(eventId: string): Promise<HostLinkInfo> {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("host_links")
    .select("token_enc, locked_at")
    .eq("event_id", eventId)
    .eq("active", true)
    .maybeSingle();
  if (!data) return { url: null, lockedAt: null };
  try {
    return { url: `${base()}/a/${decryptToken(fromBytea(data.token_enc as string))}`, lockedAt: data.locked_at as string | null };
  } catch {
    return { url: null, lockedAt: null, error: "Não foi possível ler o link (chave TOKEN_ENCRYPTION_KEY diferente?). Gere um novo." };
  }
}

/** Gera um link novo. O anterior para de funcionar na hora. */
export async function createHostLink(eventId: string): Promise<HostLinkInfo> {
  const profile = await requireProfile(["admin"]);
  const supabase = await createClient();
  let t;
  try {
    t = newStoredToken();
  } catch {
    return { url: null, lockedAt: null, error: "Chave de links não configurada (TOKEN_ENCRYPTION_KEY)." };
  }
  const { data: old } = await supabase.from("host_links").select("locked_at").eq("event_id", eventId).eq("active", true).maybeSingle();
  await supabase.from("host_links").update({ active: false }).eq("event_id", eventId).eq("active", true);
  const { error } = await supabase.from("host_links").insert({
    event_id: eventId,
    token_hash: toBytea(t.hash),
    token_enc: toBytea(t.enc),
    locked_at: old?.locked_at ?? null, // a trava continua valendo no link novo
  });
  if (error) return { url: null, lockedAt: null, error: "Não foi possível gerar o link." };
  await logActivity(supabase, profile, { eventId, action: old ? "anfitriao.link_novo" : "anfitriao.link" });
  revalidatePath(`/eventos/${eventId}`);
  return { url: `${base()}/a/${t.token}`, lockedAt: (old?.locked_at as string | null) ?? null };
}

/** Trava a lista de convidados a partir de uma data (ou destrava com null). */
export async function setHostLinkLock(eventId: string, lockedAt: string | null): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  if (lockedAt && Number.isNaN(Date.parse(lockedAt))) return { error: "Data inválida." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("host_links")
    .update({ locked_at: lockedAt }, { count: "exact" })
    .eq("event_id", eventId)
    .eq("active", true);
  if (error) return { error: "Não foi possível alterar a trava." };
  if (!count) return { error: "Gere o link do anfitrião primeiro." };
  await logActivity(supabase, profile, { eventId, action: lockedAt ? "anfitriao.travou" : "anfitriao.destravou", data: { quando: lockedAt } });
  revalidatePath(`/eventos/${eventId}`);
  return {};
}
