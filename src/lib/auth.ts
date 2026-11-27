import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "equipe" | "parceiro";

export type CurrentProfile = {
  id: string;
  orgId: string;
  fullName: string;
  email: string | null;
  role: Role;
};

/** Perfil do usuário logado (uma consulta por requisição), ou null. */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, org_id, full_name, email, role, active")
    .eq("id", userId)
    .maybeSingle();
  if (!data || !data.active) return null;

  return {
    id: data.id,
    orgId: data.org_id,
    fullName: data.full_name,
    email: data.email,
    role: data.role as Role,
  };
});

/** Exige login (e, opcionalmente, um dos papéis). Redireciona se não atender. */
export async function requireProfile(roles?: Role[]): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (roles && !roles.includes(profile.role)) {
    redirect(homeFor(profile.role));
  }
  return profile;
}

export function homeFor(role: Role) {
  return role === "parceiro" ? "/parceiro" : "/inicio";
}

export function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}
