#!/usr/bin/env node
/**
 * Cria (ou convida) um usuário no Supabase e o perfil dele na org.
 * Uso:
 *   npm run criar-usuario -- --email jaciara@... --nome "Jaciara Kananda" --papel admin [--org jk-cerimonial]
 * Sem --senha, o Supabase envia um e-mail de convite para a pessoa criar a própria senha.
 * Lê NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY e NEXT_PUBLIC_APP_URL do .env.local.
 */
import { createClient } from "@supabase/supabase-js";
import { parseArgs } from "node:util";
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
}

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    nome: { type: "string" },
    papel: { type: "string", default: "equipe" },
    org: { type: "string", default: "jk-cerimonial" },
    "org-nome": { type: "string", default: "JK Cerimonial" },
    senha: { type: "string" },
  },
});

if (!values.email || !values.nome || !["admin", "equipe", "parceiro"].includes(values.papel)) {
  console.error('Uso: npm run criar-usuario -- --email x@y --nome "Nome" --papel admin|equipe|parceiro');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

// Org (cria se ainda não existir: primeiro uso em produção)
let { data: org } = await supabase.from("orgs").select("id").eq("slug", values.org).maybeSingle();
if (!org) {
  const res = await supabase
    .from("orgs")
    .insert({ name: values["org-nome"], slug: values.org, settings: { retention_days: 90, rsvp_default_days_before: 15 } })
    .select("id")
    .single();
  if (res.error) throw res.error;
  org = res.data;
  console.log(`Org criada: ${values["org-nome"]}`);
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const email = values.email.trim().toLowerCase();
const { data: created, error } = values.senha
  ? await supabase.auth.admin.createUser({ email, password: values.senha, email_confirm: true })
  : await supabase.auth.admin.inviteUserByEmail(email, { redirectTo: `${appUrl}/auth/confirm` });
if (error) {
  console.error("Erro ao criar usuário:", error.message);
  process.exit(1);
}

const { error: pErr } = await supabase
  .from("profiles")
  .upsert({ id: created.user.id, org_id: org.id, full_name: values.nome, email, role: values.papel });
if (pErr) {
  console.error("Usuário criado, mas o perfil falhou:", pErr.message);
  process.exit(1);
}
console.log(`${values.papel} pronto: ${email}${values.senha ? "" : " (convite enviado por e-mail)"}`);
