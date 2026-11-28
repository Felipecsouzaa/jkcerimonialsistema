-- Seed de DESENVOLVIMENTO: `supabase db reset` local, ou a ação "Supabase" do GitHub
-- rodada à mão com a opção "seed" marcada.
-- Não cria usuários nem senhas (o repositório é público). Para entrar, crie o admin com:
--   npm run criar-usuario -- --email <seu-email> --nome "Jaciara Kananda" --papel admin --senha <senha>
-- Pode rodar mais de uma vez: se a org de exemplo já existir, não faz nada.
-- Não use estes dados em produção. 

do $seed$
begin
  if exists (select 1 from public.orgs where id = '00000000-0000-4000-8000-00000000a001') then
    raise notice 'seed já aplicado: nada a fazer';
    return;
  end if;

    -- Organização
    insert into public.orgs (id, name, slug, settings) values (
      '00000000-0000-4000-8000-00000000a001', 'JK Cerimonial', 'jk-cerimonial',
      '{"retention_days": 90, "rsvp_default_days_before": 15, "site_url": "https://www.jkcerimonial.com.br"}'
    );

    -- Categorias de fornecedor (editáveis em Configurações)
    insert into public.supplier_categories (org_id, name, slug, icon, sort)
    select '00000000-0000-4000-8000-00000000a001', c.name, c.slug, c.icon, c.sort
    from (values
      ('Fotografia',       'fotografia',    'camera',        1),
      ('Filmagem',         'filmagem',      'video',         2),
      ('Buffet',           'buffet',        'utensils',      3),
      ('Bolo e doces',     'bolo-e-doces',  'cake',          4),
      ('Decoração',        'decoracao',     'sparkles',      5),
      ('Flores',           'flores',        'flower-2',      6),
      ('Som e DJ',         'som-e-dj',      'disc-3',        7),
      ('Banda',            'banda',         'music',         8),
      ('Iluminação',       'iluminacao',    'lightbulb',     9),
      ('Espaço',           'espaco',        'building-2',   10),
      ('Convites',         'convites',      'mail',         11),
      ('Vestido e traje',  'vestido-traje', 'shirt',        12),
      ('Beleza',           'beleza',        'brush',        13),
      ('Transporte',       'transporte',    'car',          14),
      ('Segurança',        'seguranca',     'shield-check', 15),
      ('Outros',           'outros',        'briefcase',    16)
    ) as c(name, slug, icon, sort);

    -- Três eventos de exemplo (datas relativas a hoje, para a agenda sempre ter algo à frente)
    insert into public.events (id, org_id, type, title, status, service, event_date, start_time, end_time,
                               venue_name, venue_address, venue_map_url, dress_code, rsvp_deadline, guest_limit, created_by)
    values
      ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-00000000a001',
       'casamento', 'Mariana & Pedro', 'em_planejamento', 'completo',
       current_date + 120, '18:30', '02:00',
       'Espaço Villa Reale', 'Av. dos Holandeses, 1000 — Calhau, São Luís – MA',
       'https://maps.google.com/?q=Av.+dos+Holandeses+1000+Sao+Luis', 'Esporte fino',
       current_date + 105, 180, null),
      ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000a001',
       '15_anos', 'Os 15 anos de Sofia', 'contratado', 'cerimonial',
       current_date + 45, '20:00', '02:00',
       'Salão Lumière', 'Rua das Palmeiras, 250 — Renascença, São Luís – MA',
       'https://maps.google.com/?q=Rua+das+Palmeiras+250+Sao+Luis', 'Social',
       current_date + 30, 150, null),
      ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000a001',
       'corporativo', 'Confraternização Vale Norte', 'orcamento', 'assessoria',
       current_date + 6, '19:00', '23:00',
       'Hotel Atlântico', 'Av. Litorânea, 500 — São Marcos, São Luís – MA',
       'https://maps.google.com/?q=Av.+Litoranea+500+Sao+Luis', 'Passeio completo',
       current_date + 1, 120, null);

    insert into public.event_financials (event_id, contract_value) values
      ('00000000-0000-4000-8000-00000000e001', 18500.00),
      ('00000000-0000-4000-8000-00000000e002', 9800.00),
      ('00000000-0000-4000-8000-00000000e003', 6200.00);

    insert into public.event_hosts (event_id, name, phone, email, role, sort) values
      ('00000000-0000-4000-8000-00000000e001', 'Mariana', '+5598988880001', 'mariana@exemplo.test', 'noiva', 0),
      ('00000000-0000-4000-8000-00000000e001', 'Pedro',   '+5598988880002', 'pedro@exemplo.test',   'noivo', 1),
      ('00000000-0000-4000-8000-00000000e002', 'Sofia',   null, null, 'debutante', 0),
      ('00000000-0000-4000-8000-00000000e002', 'Cláudia (mãe da Sofia)', '+5598988880003', 'claudia@exemplo.test', 'responsavel', 1),
      ('00000000-0000-4000-8000-00000000e003', 'Vale Norte Engenharia', '+5598988880004', 'eventos@valenorte.test', 'empresa', 0);
end
$seed$;

-- Modelos de planejamento (primeira versão)
select private.seed_plan_templates('00000000-0000-4000-8000-00000000a001');
