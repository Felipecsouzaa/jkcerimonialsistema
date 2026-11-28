import { beforeAll, describe, expect, it } from "vitest";
import { asUser, createDb, createProfile, IDS, type Db } from "./harness";

const EQUIPE = "00000000-0000-4000-8000-0000000c0001";
const PARCEIRO = "00000000-0000-4000-8000-0000000c0002";
const OUTRA_ORG = "00000000-0000-4000-8000-00000000a002";
const ADMIN_OUTRA = "00000000-0000-4000-8000-0000000c0003";

let db: Db;

beforeAll(async () => {
  db = await createDb();
  await createProfile(db, { id: IDS.admin, orgId: IDS.org, role: "admin" });
  await createProfile(db, { id: EQUIPE, orgId: IDS.org, role: "equipe" });
  await createProfile(db, { id: PARCEIRO, orgId: IDS.org, role: "parceiro" });
  await db.query(`insert into public.orgs (id, name, slug) values ($1, 'Outra', 'outra')`, [OUTRA_ORG]);
  await createProfile(db, { id: ADMIN_OUTRA, orgId: OUTRA_ORG, role: "admin" });
  // equipe escalada só no casamento; parceiro vinculado só ao casamento
  await db.query(`insert into public.event_staff (event_id, profile_id) values ($1, $2)`, [IDS.casamento, EQUIPE]);
  await db.query(`insert into public.event_partners (event_id, profile_id) values ($1, $2)`, [IDS.casamento, PARCEIRO]);
  const g = await db.query<{ id: string }>(
    `insert into public.guest_groups (event_id, name, token_hash, token_enc)
     values ($1, 'Família Souza', extensions.digest('t1', 'sha256'), '\\x00') returning id`,
    [IDS.casamento],
  );
  await db.query(
    `insert into public.guests (event_id, group_id, name, phone, rsvp_status) values
       ($1, $2, 'José da Silva', '+5598911112222', 'confirmado'),
       ($1, $2, 'Maria Souza', null, 'pendente')`,
    [IDS.casamento, g.rows[0].id],
  );
}, 60_000);

const count = async (sql: string, params: unknown[] = []) =>
  Number((await db.query<{ n: number }>(`select count(*)::int as n from (${sql}) x`, params)).rows[0].n);

describe("migrações e seed", () => {
  it("criam a org, o admin e os 3 eventos", async () => {
    expect(await count(`select * from public.events`)).toBe(3);
    expect(await count(`select * from public.supplier_categories`)).toBe(16);
  });

  it("filhos herdam o org_id do evento", async () => {
    const r = await db.query<{ org_id: string }>(`select org_id from public.event_hosts limit 1`);
    expect(r.rows[0].org_id).toBe(IDS.org);
  });

  it("busca por nome ignora acentos e maiúsculas", async () => {
    const r = await db.query<{ name: string }>(
      `select name from public.guests where name_search like '%' || private.search_text($1) || '%'`,
      ["JOSE"],
    );
    expect(r.rows.map((x) => x.name)).toEqual(["José da Silva"]);
  });
});

describe("RLS", () => {
  it("anon não lê nada", async () => {
    await expect(asUser(db, null, () => db.query(`select * from public.events`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, null, () => db.query(`select * from public.guests`))).rejects.toThrow(/permission denied/);
  });

  it("admin vê tudo da própria org, inclusive valores", async () => {
    await asUser(db, IDS.admin, async () => {
      expect(await count(`select * from public.events`)).toBe(3);
      expect(await count(`select * from public.event_financials`)).toBe(3);
      expect(await count(`select * from public.guests`)).toBe(2);
    });
  });

  it("admin de outra org não vê nada da JK", async () => {
    await asUser(db, ADMIN_OUTRA, async () => {
      expect(await count(`select * from public.events`)).toBe(0);
      expect(await count(`select * from public.supplier_categories`)).toBe(0);
      expect(await count(`select * from public.agenda_events(current_date - 1, current_date + 400)`)).toBe(0);
    });
  });

  it("equipe vê detalhes só do evento em que está escalada e nunca valores", async () => {
    await asUser(db, EQUIPE, async () => {
      expect(await count(`select * from public.events`)).toBe(1);
      expect(await count(`select * from public.guests`)).toBe(2);
      expect(await count(`select * from public.event_financials`)).toBe(0);
      expect(await count(`select * from public.host_links`)).toBe(0);
    });
  });

  it("equipe vê todos os eventos na agenda, só com campos neutros", async () => {
    await asUser(db, EQUIPE, async () => {
      const r = await db.query<{ title: string; is_mine: boolean }>(
        `select title, is_mine from public.agenda_events(current_date - 1, current_date + 400)`,
      );
      expect(r.rows).toHaveLength(3);
      expect(r.rows.filter((x) => x.is_mine).map((x) => x.title)).toEqual(["Mariana & Pedro"]);
    });
  });

  it("equipe não cria evento nem muda o próprio papel", async () => {
    await asUser(db, EQUIPE, async () => {
      await expect(
        db.query(`insert into public.events (type, title, event_date) values ('outro', 'X', current_date)`),
      ).rejects.toThrow(/row-level security/);
      await expect(db.query(`update public.profiles set role = 'admin' where id = auth.uid()`)).rejects.toThrow(
        /administradora/,
      );
    });
  });

  it("parceiro não lê tabelas; só os totais pela função", async () => {
    await asUser(db, PARCEIRO, async () => {
      expect(await count(`select * from public.events`)).toBe(0);
      expect(await count(`select * from public.guests`)).toBe(0);
      expect(await count(`select * from public.event_financials`)).toBe(0);
      expect(await count(`select * from public.agenda_events(current_date - 1, current_date + 400)`)).toBe(0);
      const r = await db.query<{ title: string; hosts: string; confirmed: number; pending: number }>(
        `select title, hosts, confirmed, pending from public.partner_events()`,
      );
      expect(r.rows).toEqual([{ title: "Mariana & Pedro", hosts: "Mariana & Pedro", confirmed: 1, pending: 1 }]);
    });
  });

  it("todas as tabelas de public têm RLS ligado", async () => {
    const r = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(r.rows).toEqual([]);
  });
});

describe("planejamento", () => {
  it("gera tarefas do modelo com prazo relativo e recalcula ao mudar a data", async () => {
    const tpl = await db.query<{ id: string }>(
      `insert into public.plan_templates (org_id, event_type, name) values ($1, 'casamento', 'Teste') returning id`,
      [IDS.org],
    );
    await db.query(
      `insert into public.plan_template_items (org_id, template_id, phase_name, phase_order, title, days_before, default_assignee)
       values ($1, $2, 'Fornecedores', 2, 'Escolher fotógrafo', 100, 'jk'),
              ($1, $2, 'Convidados', 4, 'Enviar lista', 60, 'cliente')`,
      [IDS.org, tpl.rows[0].id],
    );
    await asUser(db, IDS.admin, async () => {
      const n = await db.query<{ n: number }>(`select public.create_plan_from_template($1, $2) as n`, [
        IDS.casamento,
        tpl.rows[0].id,
      ]);
      expect(n.rows[0].n).toBe(2);
      const t = await db.query<{ title: string; offset: number; host_can_complete: boolean }>(
        `select t.title, e.event_date - t.due_date as offset, t.host_can_complete
         from public.event_tasks t join public.events e on e.id = t.event_id order by t.days_before desc`,
      );
      expect(t.rows).toEqual([
        { title: "Escolher fotógrafo", offset: 100, host_can_complete: false },
        { title: "Enviar lista", offset: 60, host_can_complete: true },
      ]);
      await db.query(`update public.events set event_date = event_date + 10 where id = $1`, [IDS.casamento]);
      await db.query(`select public.recalc_task_due_dates($1)`, [IDS.casamento]);
      const after = await db.query<{ offset: number }>(
        `select e.event_date - t.due_date as offset from public.event_tasks t join public.events e on e.id = t.event_id order by 1 desc`,
      );
      expect(after.rows.map((r) => r.offset)).toEqual([100, 60]);
    });
  });
});

describe("etapa 3: uploads, log e contagens", () => {
  const capa = (eventId: string) => `${IDS.org}/${eventId}/capa-1-1600.webp`;

  it("equipe escalada envia a capa do evento dela, mas não de outro", async () => {
    await asUser(db, EQUIPE, async () => {
      await db.query(`insert into storage.objects (bucket_id, name) values ('event-public', $1)`, [capa(IDS.casamento)]);
      await expect(
        db.query(`insert into storage.objects (bucket_id, name) values ('event-public', $1)`, [capa(IDS.quinze)]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("caminho de outra org é recusado mesmo para a admin", async () => {
    await asUser(db, IDS.admin, async () => {
      await expect(
        db.query(`insert into storage.objects (bucket_id, name) values ('event-public', $1)`, [
          `${OUTRA_ORG}/${IDS.casamento}/x.webp`,
        ]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("usuário registra a própria ação no log, não a de outra pessoa", async () => {
    await asUser(db, IDS.admin, async () => {
      await db.query(
        `insert into public.activity_log (org_id, event_id, actor_type, actor_profile, action)
         values ($1, $2, 'admin', auth.uid(), 'evento.editado')`,
        [IDS.org, IDS.casamento],
      );
      await expect(
        db.query(
          `insert into public.activity_log (org_id, event_id, actor_type, actor_profile, action)
           values ($1, $2, 'admin', $3, 'evento.editado')`,
          [IDS.org, IDS.casamento, EQUIPE],
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("conta confirmações só dos eventos visíveis", async () => {
    const all = `array['${IDS.casamento}','${IDS.quinze}']::uuid[]`;
    await asUser(db, IDS.admin, async () => {
      const r = await db.query<{ confirmed: number; pending: number }>(
        `select confirmed, pending from public.event_rsvp_counts(${all})`,
      );
      expect(r.rows).toEqual([{ confirmed: 1, pending: 1 }]);
    });
    await asUser(db, PARCEIRO, async () => {
      expect(await count(`select * from public.event_rsvp_counts(${all})`)).toBe(0);
    });
  });
});

describe("etapa 3B: fornecedores", () => {
  let supplierId = "";
  let categoryId = "";

  beforeAll(async () => {
    const c = await db.query<{ id: string }>(`select id from public.supplier_categories where slug = 'fotografia'`);
    categoryId = c.rows[0].id;
    const s = await db.query<{ id: string }>(
      `insert into public.suppliers (org_id, category_id, name) values ($1, $2, 'Foto Lume') returning id`,
      [IDS.org, categoryId],
    );
    supplierId = s.rows[0].id;
    await db.query(`insert into public.supplier_private (supplier_id, org_id, price_range, rating) values ($1, $2, 'R$ 5 a 8 mil', 5)`, [
      supplierId,
      IDS.org,
    ]);
  });

  it("admin envia foto do portfólio; equipe não", async () => {
    const path = `${IDS.org}/fornecedores/${supplierId}/f1-1600.webp`;
    await asUser(db, IDS.admin, () =>
      db.query(`insert into storage.objects (bucket_id, name) values ('supplier-media', $1)`, [path]),
    );
    await asUser(db, EQUIPE, async () => {
      await expect(
        db.query(`insert into storage.objects (bucket_id, name) values ('supplier-media', $1)`, [
          `${IDS.org}/fornecedores/${supplierId}/f2.webp`,
        ]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("equipe vê o catálogo, mas não faixa de preço nem avaliação", async () => {
    await asUser(db, EQUIPE, async () => {
      expect(await count(`select * from public.suppliers`)).toBe(1);
      expect(await count(`select * from public.supplier_private`)).toBe(0);
    });
  });

  it("equipe escalada indica fornecedor no evento; categoria é corrigida pelo fornecedor", async () => {
    const outra = await db.query<{ id: string }>(`select id from public.supplier_categories where slug = 'buffet'`);
    await asUser(db, EQUIPE, async () => {
      const r = await db.query<{ category_id: string; status: string }>(
        `insert into public.event_suppliers (event_id, supplier_id, category_id) values ($1, $2, $3) returning category_id, status`,
        [IDS.casamento, supplierId, outra.rows[0].id],
      );
      expect(r.rows[0]).toEqual({ category_id: categoryId, status: "indicado" });
      const chosen = await db.query<{ chosen_at: string | null }>(
        `update public.event_suppliers set status = 'escolhido_pelo_cliente' where event_id = $1 returning chosen_at`,
        [IDS.casamento],
      );
      expect(chosen.rows[0].chosen_at).not.toBeNull();
    });
  });
});

describe("etapa 3C: modelos, tarefa automática e link do fornecedor", () => {
  const TOKEN = "A".repeat(43);

  it("cria os modelos de planejamento dos 4 tipos", async () => {
    const r = await db.query<{ event_type: string; n: number }>(
      `select t.event_type, count(i.*)::int as n from public.plan_templates t
       join public.plan_template_items i on i.template_id = t.id group by 1 order by 1`,
    );
    expect(r.rows.map((x) => x.event_type)).toEqual(["casamento", "15_anos", "1_ano", "corporativo"]);
    expect(r.rows.every((x) => x.n >= 8)).toBe(true);
  });

  it("serviço cerimonial gera menos tarefas que o completo", async () => {
    await db.query(`update public.events set service = 'cerimonial' where id = $1`, [IDS.quinze]);
    const tpl = await db.query<{ id: string }>(`select id from public.plan_templates where event_type = '15_anos'`);
    await asUser(db, IDS.admin, async () => {
      const n = await db.query<{ n: number }>(`select public.create_plan_from_template($1, $2) as n`, [IDS.quinze, tpl.rows[0].id]);
      const total = await db.query<{ n: number }>(`select count(*)::int as n from public.plan_template_items where template_id = $1`, [
        tpl.rows[0].id,
      ]);
      expect(n.rows[0].n).toBeGreaterThan(0);
      expect(n.rows[0].n).toBeLessThan(total.rows[0].n);
    });
  });

  it("cliente escolher o fornecedor cria a tarefa 'Fechar contrato' uma vez só", async () => {
    const titles = await db.query<{ title: string }>(
      `select title from public.event_tasks where event_id = $1 and title like 'Fechar contrato com%'`,
      [IDS.casamento],
    );
    expect(titles.rows.map((t) => t.title)).toEqual(["Fechar contrato com Foto Lume"]);
  });

  it("link do fornecedor: só com o token certo, só os blocos dele, e 'ciente' grava", async () => {
    const es = await db.query<{ id: string }>(`select id from public.event_suppliers where event_id = $1`, [IDS.casamento]);
    await db.query(
      `update public.event_suppliers set status = 'contratado', arrival_time = '15:30',
         token_hash = extensions.digest($2::text, 'sha256'), token_enc = '\\x00' where id = $1`,
      [es.rows[0].id, TOKEN],
    );
    const a = await db.query<{ id: string }>(
      `insert into public.day_schedule_items (event_id, starts_at, title) values ($1, '18:30', 'Cerimônia') returning id`,
      [IDS.casamento],
    );
    await db.query(`insert into public.day_schedule_items (event_id, starts_at, title) values ($1, '21:30', 'Bolo')`, [IDS.casamento]);
    await db.query(`insert into public.day_item_suppliers (event_id, item_id, event_supplier_id) values ($1, $2, $3)`, [
      IDS.casamento,
      a.rows[0].id,
      es.rows[0].id,
    ]);

    await asUser(db, null, async () => {
      expect((await db.query(`select public.supplier_portal($1) as v`, ["B".repeat(43)])).rows[0]).toEqual({ v: null });
      const r = await db.query<{ v: { supplier: string; blocks: Array<{ title: string }>; arrival_time: string } }>(
        `select public.supplier_portal($1) as v`,
        [TOKEN],
      );
      expect(r.rows[0].v.supplier).toBe("Foto Lume");
      expect(r.rows[0].v.arrival_time).toBe("15:30:00");
      expect(r.rows[0].v.blocks.map((b) => b.title)).toEqual(["Cerimônia"]);
      const ack = await db.query<{ v: string | null }>(`select public.supplier_acknowledge($1) as v`, [TOKEN]);
      expect(ack.rows[0].v).not.toBeNull();
      // anon continua sem acesso às tabelas
      await expect(db.query(`select * from public.event_suppliers`)).rejects.toThrow(/permission denied/);
    });
  });
});

describe("exemplo: casamento completo", () => {
  it("o script roda (duas vezes) e monta planejamento, 4 fornecedores e roteiro", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const sql = readFileSync(join(__dirname, "..", "..", "supabase", "exemplos", "casamento-completo.sql"), "utf8");
    // Testes anteriores criaram blocos neste evento; o script só monta roteiro vazio.
    await db.query(`delete from public.day_schedule_items where event_id = $1`, [IDS.casamento]);
    await db.query(`delete from public.event_tasks where event_id = $1`, [IDS.casamento]);
    await db.exec(sql);
    await db.exec(sql); // idempotente
    const one = async (q: string) => Number((await db.query<{ n: number }>(q, [IDS.casamento])).rows[0].n);
    expect(await one(`select count(*)::int as n from public.event_suppliers where event_id = $1 and status = 'contratado'`)).toBe(4);
    expect(await one(`select count(*)::int as n from public.day_schedule_items where event_id = $1`)).toBeGreaterThanOrEqual(9);
    expect(await one(`select count(*)::int as n from public.event_tasks where event_id = $1 and template_item_id is not null`)).toBeGreaterThan(15);
    expect(await one(`select count(*)::int as n from public.task_change_requests where event_id = $1 and status = 'pendente'`)).toBe(1);
  });
});

describe("etapa 5: link do anfitrião", () => {
  const HOST = "H".repeat(43);
  const hex = (s: string) => Buffer.from(s).toString("hex");

  beforeAll(async () => {
    await db.query(
      `insert into public.host_links (event_id, token_hash, token_enc) values ($1, extensions.digest($2::text, 'sha256'), '\\x00')`,
      [IDS.casamento, HOST],
    );
  });

  it("token errado não vê nada; certo vê só o próprio evento", async () => {
    await asUser(db, null, async () => {
      await expect(db.query(`select public.host_portal($1)`, ["X".repeat(43)])).rejects.toThrow(/link_invalido/);
      const r = await db.query<{ v: { event: { title: string }; hosts: string[] } }>(`select public.host_portal($1) as v`, [HOST]);
      expect(r.rows[0].v.event.title).toBe("Mariana & Pedro");
      expect(r.rows[0].v.hosts).toEqual(["Mariana", "Pedro"]);
    });
  });

  it("anfitrião cria e edita convite; travar a lista bloqueia", async () => {
    await asUser(db, null, async () => {
      const id = await db.query<{ v: string }>(`select public.host_save_group($1, $2::jsonb) as v`, [
        HOST,
        JSON.stringify({
          name: "Família Teste",
          token_hash: hex("a".repeat(32)),
          token_enc: hex("x"),
          people: [{ name: "Fulano" }, { name: "Ciclana", age_range: "crianca_0_5" }],
        }),
      ]);
      const groups = await db.query<{ v: Array<{ name: string; people: unknown[] }> }>(`select public.host_guest_groups($1) as v`, [HOST]);
      const g = groups.rows[0].v.find((x) => x.name === "Família Teste")!;
      expect(g.people).toHaveLength(2);
      // tira uma pessoa
      const people = (g.people as Array<{ id: string; name: string }>).filter((p) => p.name === "Fulano");
      await db.query(`select public.host_save_group($1, $2::jsonb)`, [HOST, JSON.stringify({ id: id.rows[0].v, name: "Família Teste", people })]);
      const after = await db.query<{ v: Array<{ name: string; people: unknown[] }> }>(`select public.host_guest_groups($1) as v`, [HOST]);
      expect(after.rows[0].v.find((x) => x.name === "Família Teste")!.people).toHaveLength(1);
    });
    await db.query(`update public.host_links set locked_at = now() - interval '1 minute' where event_id = $1`, [IDS.casamento]);
    await asUser(db, null, async () => {
      await expect(
        db.query(`select public.host_save_group($1, $2::jsonb)`, [HOST, JSON.stringify({ name: "X", token_hash: hex("b".repeat(32)), token_enc: hex("x"), people: [{ name: "Y" }] })]),
      ).rejects.toThrow(/lista_travada/);
    });
    await db.query(`update public.host_links set locked_at = null where event_id = $1`, [IDS.casamento]);
  });

  it("planejamento: só tarefas visíveis; conclui só as dele; pede mudança uma vez", async () => {
    await asUser(db, null, async () => {
      const r = await db.query<{ v: { tasks: Array<{ id: string; title: string; host_can_complete: boolean }> } }>(`select public.host_plan($1) as v`, [HOST]);
      const tasks = r.rows[0].v.tasks;
      expect(tasks.some((t) => t.title === "Avaliar os fornecedores")).toBe(false); // interna
      const mine = tasks.find((t) => t.host_can_complete)!;
      const jk = tasks.find((t) => !t.host_can_complete)!;
      await db.query(`select public.host_set_task_done($1, $2, true)`, [HOST, mine.id]);
      await expect(db.query(`select public.host_set_task_done($1, $2, true)`, [HOST, jk.id])).rejects.toThrow(/tarefa_nao_permitida/);
      await db.query(`select public.host_comment($1, $2, 'Mariana', 'Oi!')`, [HOST, jk.id]);
      await db.query(`select public.host_request_change($1, $2, 'due_date', '2027-01-10', 'viagem', 'Mariana')`, [HOST, jk.id]);
      await expect(
        db.query(`select public.host_request_change($1, $2, 'due_date', '2027-01-11', null, 'Mariana')`, [HOST, jk.id]),
      ).rejects.toThrow(/pedido_ja_existe/);
    });
  });

  it("vitrine sem dados internos e 'Escolhemos este' cria a tarefa", async () => {
    const buffet = await db.query<{ id: string }>(`select id from public.suppliers where name like 'Buffet%'`);
    const cat = await db.query<{ id: string }>(`select category_id as id from public.suppliers where id = $1`, [buffet.rows[0].id]);
    const outro = await db.query<{ id: string }>(
      `insert into public.suppliers (org_id, category_id, name) values ($1, $2, 'Buffet Concorrente') returning id`,
      [IDS.org, cat.rows[0].id],
    );
    const es = await db.query<{ id: string }>(
      `insert into public.event_suppliers (event_id, supplier_id, category_id, note_for_host) values ($1, $2, $3, 'Boa opção') returning id`,
      [IDS.casamento, outro.rows[0].id, cat.rows[0].id],
    );
    await asUser(db, null, async () => {
      const v = await db.query<{ v: Array<Record<string, unknown>> }>(`select public.host_suppliers($1) as v`, [HOST]);
      const json = JSON.stringify(v.rows[0].v);
      expect(json).not.toMatch(/price_range|internal_notes|rating/);
      expect(json).toContain("Boa opção");
      await db.query(`select public.host_choose_supplier($1, $2)`, [HOST, es.rows[0].id]);
      await expect(db.query(`select public.host_choose_supplier($1, $2)`, [HOST, es.rows[0].id])).rejects.toThrow(/fornecedor_indisponivel/);
    });
    const t = await db.query<{ n: number }>(`select count(*)::int as n from public.event_tasks where title = 'Fechar contrato com Buffet Concorrente'`);
    expect(t.rows[0].n).toBe(1);
  });
});
