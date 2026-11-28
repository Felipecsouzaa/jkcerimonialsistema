#!/usr/bin/env bash
# O banco de desenvolvimento foi criado colando as migrações no SQL Editor, então o
# Supabase não tem o histórico delas. Na primeira execução da ação, se as tabelas já
# existirem e o histórico estiver vazio, marcamos como aplicadas SÓ as migrações que
# estavam no arquivo colado. As próximas seguem o fluxo normal do `db push`.
set -euo pipefail

COLADAS=(
  20261127000001 20261127000002 20261127000003 20261127000004 20261127000005
  20261127000006 20261127000007 20261127000008 20261127000009 20261127000010
  20261127000011 20261127000012 20261127000013 20261127000014
  20261128000015 20261128000016 20261128000017 20261128000018
)

tem_tabelas=$(psql "$SUPABASE_DB_URL" -tAc "select to_regclass('public.orgs') is not null")
tem_historico=$(psql "$SUPABASE_DB_URL" -tAc "
  select case when to_regclass('supabase_migrations.schema_migrations') is null then false
              else exists (select 1 from supabase_migrations.schema_migrations) end")

if [ "$tem_tabelas" = "t" ] && [ "$tem_historico" = "f" ]; then
  echo "Banco criado à mão: registrando ${#COLADAS[@]} migrações como aplicadas."
  npx supabase migration repair --status applied "${COLADAS[@]}" --remote="$SUPABASE_DB_URL" --yes
else
  echo "Histórico em ordem (tabelas: $tem_tabelas, histórico: $tem_historico). Nada a fazer."
fi
