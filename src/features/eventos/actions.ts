"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, parseEventForm, type EventInput } from "./schema";

export type EventFormState = { error?: string; fields?: Record<string, string> };

function eventColumns(e: EventInput) {
  return {
    type: e.type,
    title: e.title,
    status: e.status,
    service: e.service,
    event_date: e.event_date,
    start_time: e.start_time,
    end_time: e.end_time,
    venue_name: e.venue_name,
    venue_address: e.venue_address,
    venue_map_url: e.venue_map_url,
    dress_code: e.dress_code,
    rsvp_deadline: e.rsvp_deadline,
    guest_limit: e.guest_limit,
    internal_notes: e.internal_notes,
  };
}

/** Sincroniza os anfitriões: atualiza os que vieram com id, cria os novos, apaga os removidos. */
async function syncHosts(supabase: Awaited<ReturnType<typeof createClient>>, eventId: string, hosts: EventInput["hosts"]) {
  const { data: current } = await supabase.from("event_hosts").select("id").eq("event_id", eventId);
  const keep = new Set(hosts.filter((h) => h.id).map((h) => h.id));
  const remove = (current ?? []).map((h) => h.id as string).filter((id) => !keep.has(id));
  if (remove.length) {
    const { error } = await supabase.from("event_hosts").delete().in("id", remove);
    if (error) throw error;
  }
  for (const [sort, h] of hosts.entries()) {
    const row = { event_id: eventId, name: h.name, role: h.role, phone: h.phone, email: h.email, sort };
    const { error } = h.id
      ? await supabase.from("event_hosts").update(row).eq("id", h.id).eq("event_id", eventId)
      : await supabase.from("event_hosts").insert(row);
    if (error) throw error;
  }
}

export async function createEvent(_: EventFormState, formData: FormData): Promise<EventFormState> {
  const profile = await requireProfile(["admin"]);
  const parsed = parseEventForm(formData);
  if (!parsed.success) return { error: "Confira os campos destacados.", fields: fieldErrors(parsed.error) };
  const e = parsed.data;

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("events")
    .insert({ ...eventColumns(e), created_by: profile.id })
    .select("id")
    .single();
  if (error || !created) return { error: "Não foi possível salvar o evento. Tente de novo." };

  try {
    if (e.contract_value !== null) {
      await supabase.from("event_financials").insert({ event_id: created.id, contract_value: e.contract_value });
    }
    await syncHosts(supabase, created.id, e.hosts);
  } catch {
    return { error: "O evento foi criado, mas os anfitriões ou o valor não foram salvos. Abra o evento e confira." };
  }

  await logActivity(supabase, profile, { eventId: created.id, action: "evento.criado", entity: "event", entityId: created.id });
  revalidatePath("/inicio");
  revalidatePath("/agenda");
  revalidatePath("/eventos");
  redirect(`/eventos/${created.id}?novo=1`);
}

export async function updateEvent(eventId: string, _: EventFormState, formData: FormData): Promise<EventFormState> {
  const profile = await requireProfile(["admin"]);
  const parsed = parseEventForm(formData);
  if (!parsed.success) return { error: "Confira os campos destacados.", fields: fieldErrors(parsed.error) };
  const e = parsed.data;

  const supabase = await createClient();
  const { data: before } = await supabase.from("events").select("event_date, status").eq("id", eventId).maybeSingle();
  if (!before) return { error: "Evento não encontrado." };

  const { error } = await supabase.from("events").update(eventColumns(e)).eq("id", eventId);
  if (error) return { error: "Não foi possível salvar as alterações." };

  try {
    await supabase
      .from("event_financials")
      .upsert({ event_id: eventId, contract_value: e.contract_value }, { onConflict: "event_id" });
    await syncHosts(supabase, eventId, e.hosts);
  } catch {
    return { error: "Os dados do evento foram salvos, mas os anfitriões não. Confira os telefones e e-mails." };
  }

  await logActivity(supabase, profile, {
    eventId,
    action: "evento.editado",
    entity: "event",
    entityId: eventId,
    data: before.event_date !== e.event_date ? { data_de: before.event_date, data_para: e.event_date } : {},
  });
  revalidatePath(`/eventos/${eventId}`, "layout");
  revalidatePath("/agenda");
  revalidatePath("/inicio");

  // Data mudou e há tarefas com prazo relativo ainda abertas: pergunta se recalcula.
  if (before.event_date !== e.event_date) {
    const { count } = await supabase
      .from("event_tasks")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "concluida")
      .not("days_before", "is", null);
    if (count) redirect(`/eventos/${eventId}?salvo=1&recalcular=${count}`);
  }
  redirect(`/eventos/${eventId}?salvo=1`);
}

export async function deleteEvent(eventId: string): Promise<{ error?: string }> {
  await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data: ev } = await supabase.from("events").select("org_id").eq("id", eventId).maybeSingle();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) return { error: "Não foi possível excluir o evento." };

  // Limpa as imagens do evento (melhor esforço).
  if (ev) {
    for (const bucket of ["event-originals", "event-public"]) {
      const prefix = `${ev.org_id}/${eventId}`;
      const { data: files } = await supabase.storage.from(bucket).list(prefix);
      if (files?.length) await supabase.storage.from(bucket).remove(files.map((f) => `${prefix}/${f.name}`));
    }
  }
  revalidatePath("/eventos");
  revalidatePath("/agenda");
  revalidatePath("/inicio");
  redirect("/eventos?excluido=1");
}

const statusSchema = z.enum(["orcamento", "contratado", "em_planejamento", "realizado", "cancelado"]);

export async function setEventStatus(eventId: string, status: string): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { error: "Status inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("events").update({ status: parsed.data }).eq("id", eventId);
  if (error) return { error: "Não foi possível mudar o status." };
  await logActivity(supabase, profile, { eventId, action: "evento.status", data: { status: parsed.data } });
  revalidatePath(`/eventos/${eventId}`, "layout");
  revalidatePath("/agenda");
  revalidatePath("/inicio");
  return {};
}

/** Grava a capa já enviada ao Storage pelo navegador e apaga a anterior. */
export async function setEventCover(
  eventId: string,
  paths: { original: string; large: string; thumb: string },
): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin", "equipe"]);
  const prefix = `${profile.orgId}/${eventId}/`;
  if (![paths.original, paths.large, paths.thumb].every((p) => p.startsWith(prefix) && !p.includes(".."))) {
    return { error: "Caminho de imagem inválido." };
  }
  const supabase = await createClient();
  const { data: old } = await supabase
    .from("events")
    .select("cover_image_path, cover_public_path, cover_thumb_path")
    .eq("id", eventId)
    .maybeSingle();
  if (!old) return { error: "Evento não encontrado." };

  const { error } = await supabase
    .from("events")
    .update({ cover_image_path: paths.original, cover_public_path: paths.large, cover_thumb_path: paths.thumb })
    .eq("id", eventId);
  if (error) return { error: "Você não tem permissão para trocar a capa deste evento." };

  if (old.cover_image_path) await supabase.storage.from("event-originals").remove([old.cover_image_path]);
  const oldPublic = [old.cover_public_path, old.cover_thumb_path].filter(Boolean) as string[];
  if (oldPublic.length) await supabase.storage.from("event-public").remove(oldPublic);

  await logActivity(supabase, profile, { eventId, action: "evento.capa" });
  revalidatePath(`/eventos/${eventId}`, "layout");
  return {};
}

export async function addStaff(eventId: string, profileId: string, dayRole: string): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("event_staff")
    .insert({ event_id: eventId, profile_id: profileId, day_role: dayRole.trim() || null });
  if (error) return { error: error.code === "23505" ? "Essa pessoa já está escalada." : "Não foi possível escalar." };
  await logActivity(supabase, profile, { eventId, action: "equipe.escalada", data: { profile_id: profileId } });
  revalidatePath(`/eventos/${eventId}`, "layout");
  revalidatePath("/inicio");
  return {};
}

export async function removeStaff(eventId: string, staffId: string): Promise<{ error?: string }> {
  const profile = await requireProfile(["admin"]);
  const supabase = await createClient();
  const { error } = await supabase.from("event_staff").delete().eq("id", staffId).eq("event_id", eventId);
  if (error) return { error: "Não foi possível remover." };
  await logActivity(supabase, profile, { eventId, action: "equipe.removida", data: { staff_id: staffId } });
  revalidatePath(`/eventos/${eventId}`, "layout");
  return {};
}
