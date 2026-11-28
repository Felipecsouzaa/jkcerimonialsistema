import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CurrentProfile } from "@/lib/auth";

/**
 * Registra uma ação de admin/equipe no log de atividade.
 * Falha no log nunca derruba a ação principal (só aparece no console do servidor).
 */
export async function logActivity(
  supabase: SupabaseClient,
  profile: CurrentProfile,
  entry: { eventId?: string | null; action: string; entity?: string; entityId?: string; data?: Record<string, unknown> },
) {
  if (profile.role === "parceiro") return;
  const { error } = await supabase.from("activity_log").insert({
    org_id: profile.orgId,
    event_id: entry.eventId ?? null,
    actor_type: profile.role,
    actor_profile: profile.id,
    actor_label: profile.fullName,
    action: entry.action,
    entity: entry.entity ?? null,
    entity_id: entry.entityId ?? null,
    data: entry.data ?? {},
  });
  if (error) console.error("activity_log:", error.message);
}
