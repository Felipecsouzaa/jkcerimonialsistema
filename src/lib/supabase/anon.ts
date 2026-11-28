import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Cliente sem sessão (papel anon) para as páginas públicas por token.
 * O anon não lê nenhuma tabela: só chama as funções públicas que validam o
 * token e devolvem o mínimo necessário (ex.: supplier_portal).
 */
export function createAnonClient() {
  return createClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
