# JK Gestão

Sistema de gestão de eventos da **JK Cerimonial & Assessoria**: agenda, eventos, convidados, convites digitais com RSVP, planejamento com o cliente, roteiro do dia e fornecedores.

- Escopo e etapas: [`PROMPT_SISTEMA_JK.md`](PROMPT_SISTEMA_JK.md)
- Decisões e perguntas em aberto: [`DECISOES.md`](DECISOES.md)
- Plano técnico (Etapa 0): [`docs/etapa-0-plano.md`](docs/etapa-0-plano.md)

Stack: Next.js 16 (App Router) · TypeScript · Tailwind 4 · Supabase (Postgres, Auth, Storage, RLS) · Vercel.

---

## Como fica online

```
GitHub (main) ──push──► Vercel ............ publica o app
              └──push──► Ação "Supabase" ... aplica as migrações novas no banco
              └──push──► Ação "Verificação"  lint + tipos + testes
```

### 1. Supabase → GitHub (migrações automáticas)

1. No Supabase: **Connect → Session pooler** e copie a string `postgresql://postgres.<ref>:[SENHA]@...pooler.supabase.com:5432/postgres`, já com a senha do banco.
2. No GitHub: **Settings → Secrets and variables → Actions → New repository secret**, com o nome `SUPABASE_DB_URL` e a string copiada como valor.
3. A cada push na `main` que mexa em `supabase/migrations`, a ação **Supabase** aplica só as migrações que faltam. Ela também pode ser rodada à mão em **Actions → Supabase → Run workflow**. Marcar "seed" cria os dados de exemplo; se eles já existirem, não faz nada.

O banco de desenvolvimento foi criado colando o SQL no editor. Por isso, na primeira execução a ação só registra as 13 migrações já aplicadas (`scripts/ci/bootstrap-historico.sh`).

**Regra:** nunca altere o banco pelo painel. Toda mudança é um arquivo novo em `supabase/migrations`, uma mudança por arquivo.

### 2. Vercel (o app)

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório `jkcerimonialsistema`. O framework Next.js é detectado sozinho e não é preciso mudar nada.
2. Em **Environment Variables**, cadastre os nomes do [`.env.example`](.env.example):

   | Variável | Valor |
   |---|---|
   | `NEXT_PUBLIC_APP_URL` | o endereço da Vercel, ex.: `https://jkcerimonialsistema.vercel.app` |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://wigeailoljaovqptlqxn.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | a chave `sb_publishable_...` |
   | `SUPABASE_SECRET_KEY` | a chave `sb_secret_...` (Supabase → Project Settings → API Keys) |
   | `TOKEN_ENCRYPTION_KEY`, `PUBLIC_SESSION_SECRET`, `IP_HASH_SALT` | 32 bytes em base64 cada (comando no `.env.example`) |

   Atenção: depois que existirem links enviados, **não troque o `TOKEN_ENCRYPTION_KEY`**. Sem a chave antiga, os links já enviados não podem mais ser copiados de novo.
3. No Supabase: em **Authentication → URL Configuration**, coloque o endereço da Vercel em **Site URL** e acrescente `https://<endereço-da-vercel>/auth/confirm` em **Redirect URLs**.

A cada push na `main`, a Vercel publica sozinha. Cada pull request ganha um endereço de prévia.

---

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local   # preencha
npm run dev                  # http://localhost:3000
```

| Comando | O quê |
|---|---|
| `npm run lint` · `npm run typecheck` · `npm test` | o que roda antes de dizer que uma etapa está pronta |
| `npm run criar-usuario -- --email x@y --nome "Nome" --papel admin` | cria um usuário e o perfil dele (usa `SUPABASE_SECRET_KEY`) |

Os testes do banco (`tests/db`) aplicam todas as migrações e o seed num Postgres em memória (PGlite) e conferem as regras de RLS. Não precisam de Docker.

O seed ([`supabase/seed.sql`](supabase/seed.sql)) cria só dados de exemplo (org, eventos, categorias), **nunca usuários ou senhas**, porque este repositório é público. Para entrar, crie o admin com `npm run criar-usuario` (precisa de `SUPABASE_SECRET_KEY` no `.env.local`).
