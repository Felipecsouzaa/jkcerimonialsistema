"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { normalizePhoneBR } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type InviteState = { error?: string; ok?: string };

const inviteSchema = z.object({
  full_name: z.string().trim().min(2, "Informe o nome."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  role: z.enum(["equipe", "parceiro", "admin"]),
  phone: z.string().optional(),
});

/** Convida alguém por e-mail: a pessoa recebe o link para criar a senha. */
export async function inviteMember(_: InviteState, formData: FormData): Promise<InviteState> {
  const admin = await requireProfile(["admin"]);
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { full_name, email, role } = parsed.data;
  const phone = parsed.data.phone ? normalizePhoneBR(parsed.data.phone) : null;
  if (parsed.data.phone && !phone) return { error: "Telefone inválido." };

  if (!process.env.SUPABASE_SECRET_KEY) {
    return {
      error:
        "Para convidar pelo sistema falta a chave secreta do Supabase (SUPABASE_SECRET_KEY) nas variáveis da Vercel.",
    };
  }

  const origin = (await headers()).get("origin") ?? publicEnv.appUrl;
  const service = createAdminClient();
  const { data, error } = await service.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origin}/auth/confirm`,
    data: { full_name },
  });
  if (error || !data.user) {
    return {
      error: /already|registered|exists/i.test(error?.message ?? "")
        ? "Já existe um acesso com esse e-mail."
        : "Não foi possível enviar o convite agora.",
    };
  }

  const { error: pErr } = await service
    .from("profiles")
    .insert({ id: data.user.id, org_id: admin.orgId, full_name, email, phone, role });
  if (pErr) return { error: "O convite saiu, mas o perfil não foi criado. Fale com o suporte." };

  revalidatePath("/equipe");
  return { ok: `Convite enviado para ${email}.` };
}

/** Ativar ou desativar o acesso de alguém (a pessoa não entra mais, o histórico fica). */
export async function setMemberActive(profileId: string, active: boolean): Promise<{ error?: string }> {
  const admin = await requireProfile(["admin"]);
  if (profileId === admin.id) return { error: "Você não pode desativar o seu próprio acesso." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ active }).eq("id", profileId);
  if (error) return { error: "Não foi possível alterar o acesso." };
  revalidatePath("/equipe");
  return {};
}
