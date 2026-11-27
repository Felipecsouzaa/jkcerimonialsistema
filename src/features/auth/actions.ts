"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { homeFor, type Role } from "@/lib/auth";
import { publicEnv } from "@/lib/env";

export type FormState = { error?: string; ok?: string; email?: string };

const emailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.");

/** Só aceita caminhos internos em ?next= (evita redirecionar para fora). */
function safeNext(next: unknown): string | null {
  return typeof next === "string" && /^\/(?!\/)[\w\-/]*$/.test(next) ? next : null;
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  if (!email.success) return { error: email.error.issues[0].message };
  if (!password) return { error: "Informe a senha.", email: email.data };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error || !data.user) {
    return { error: "E-mail ou senha incorretos.", email: email.data };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile || !profile.active) {
    await supabase.auth.signOut();
    return { error: "Seu acesso não está ativo. Fale com a administradora.", email: email.data };
  }

  redirect(safeNext(formData.get("next")) ?? homeFor(profile.role as Role));
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };

  const origin = (await headers()).get("origin") ?? publicEnv.appUrl;
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/auth/confirm?next=/redefinir-senha`,
  });
  // Mesma resposta exista ou não a conta: não revela quem tem acesso.
  return { ok: "Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha." };
}

const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "A senha pode ter no máximo 72 caracteres.");

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };
  if (formData.get("confirm") !== password.data) return { error: "As senhas não conferem." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) {
    return { error: "O link expirou. Peça um novo em “Esqueci minha senha”." };
  }
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: "Não foi possível salvar a nova senha. Tente outra." };

  redirect("/inicio");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
