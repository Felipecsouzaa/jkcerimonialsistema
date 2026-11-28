/**
 * Banco de teste em memória (PGlite = Postgres real em WASM) que imita o mínimo
 * do Supabase: papéis anon/authenticated/service_role, auth.uid(), auth.users e
 * storage. Aplica as migrações e o seed na ordem, para testar esquema e RLS sem Docker.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";

const ROOT = join(__dirname, "..", "..", "supabase");

const SUPABASE_STUB = /* sql */ `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text,
    encrypted_password text, email_confirmed_at timestamptz,
    raw_app_meta_data jsonb, raw_user_meta_data jsonb,
    created_at timestamptz, updated_at timestamptz,
    confirmation_token text, email_change text, email_change_token_new text, recovery_token text
  );
  create table auth.identities (
    id uuid primary key, user_id uuid references auth.users(id), provider_id text,
    identity_data jsonb, provider text, last_sign_in_at timestamptz,
    created_at timestamptz, updated_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated;
`;

export type Db = PGlite;

export async function createDb(opts: { seed?: boolean } = {}): Promise<Db> {
  const db = await PGlite.create({ extensions: { pgcrypto, pg_trgm, unaccent } });
  await db.exec(SUPABASE_STUB);

  const dir = join(ROOT, "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(join(dir, file), "utf8"));
    } catch (err) {
      throw new Error(`Falha na migração ${file}: ${(err as Error).message}`);
    }
  }
  if (opts.seed !== false) {
    await db.exec(readFileSync(join(ROOT, "seed.sql"), "utf8"));
  }
  return db;
}

/** Executa `fn` como um usuário logado (papel authenticated + auth.uid()). */
export async function asUser<T>(db: Db, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${userId ? "authenticated" : "anon"}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

/** Cria um usuário em auth.users + profiles (como a chave de serviço faria). */
export async function createProfile(
  db: Db,
  p: { id: string; orgId: string; role: "admin" | "equipe" | "parceiro"; name?: string },
) {
  await db.query(`insert into auth.users (id, email) values ($1, $2)`, [p.id, `${p.id}@jk.test`]);
  await db.query(
    `insert into public.profiles (id, org_id, full_name, role) values ($1, $2, $3, $4)`,
    [p.id, p.orgId, p.name ?? p.role, p.role],
  );
}

export const IDS = {
  org: "00000000-0000-4000-8000-00000000a001",
  admin: "00000000-0000-4000-8000-00000000b001",
  casamento: "00000000-0000-4000-8000-00000000e001",
  quinze: "00000000-0000-4000-8000-00000000e002",
  corporativo: "00000000-0000-4000-8000-00000000e003",
} as const;
