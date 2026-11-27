import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Cliente com a chave secreta: IGNORA o RLS.
 * Só use em rotas públicas DEPOIS de resolver o token (lib/public-access) e sempre
 * filtrando pelo event_id / group_id que o token liberou, ou em tarefas administrativas
 * do servidor (convidar usuário, cron).
 */
export function createAdminClient() {
  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
