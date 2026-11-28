import { beforeAll, describe, expect, it } from "vitest";
import { asUser, createDb, IDS, type Db } from "./harness";

const TOKEN = "C".repeat(43);
let db: Db;
let ids: { ana: string; bia: string; caio: string };

beforeAll(async () => {
  db = await createDb();
  const g = await db.query<{ id: string }>(
    `insert into public.guest_groups (event_id, name, max_seats, token_hash, token_enc)
     values ($1, 'Família Teste', 2, extensions.digest($2::text, 'sha256'), '\\x00') returning id`,
    [IDS.casamento, TOKEN],
  );
  const p = await db.query<{ id: string; name: string }>(
    `insert into public.guests (event_id, group_id, name) values ($1, $2, 'Ana'), ($1, $2, 'Bia'), ($1, $2, 'Caio') returning id, name`,
    [IDS.casamento, g.rows[0].id],
  );
  const by = Object.fromEntries(p.rows.map((r) => [r.name, r.id]));
  ids = { ana: by.Ana, bia: by.Bia, caio: by.Caio };
}, 60_000);

const rsvp = (attending: boolean, people: Array<{ id: string; going: boolean; notes?: string }>, message = "") =>
  db.query<{ v: { going: number } }>(`select public.guest_rsvp($1, $2, $3::jsonb, $4) as v`, [TOKEN, attending, JSON.stringify(people), message]);

describe("convite e RSVP", () => {
  it("token errado não abre; certo mostra só este grupo", async () => {
    await asUser(db, null, async () => {
      await expect(db.query(`select public.guest_invite($1)`, ["Z".repeat(43)])).rejects.toThrow(/convite_invalido/);
      const r = await db.query<{ v: { group: { name: string }; people: Array<{ name: string }>; closed: boolean } }>(
        `select public.guest_invite($1) as v`,
        [TOKEN],
      );
      expect(r.rows[0].v.group.name).toBe("Família Teste");
      expect(r.rows[0].v.people.map((x) => x.name)).toEqual(["Ana", "Bia", "Caio"]);
      expect(r.rows[0].v.closed).toBe(false);
      expect(JSON.stringify(r.rows[0].v)).not.toMatch(/phone|internal_notes|contract/);
    });
  });

  it("confirma quem vai, respeita os lugares e grava o histórico", async () => {
    await asUser(db, null, async () => {
      await expect(rsvp(true, [{ id: ids.ana, going: true }, { id: ids.bia, going: true }, { id: ids.caio, going: true }])).rejects.toThrow(
        /lugares_excedidos/,
      );
      await expect(rsvp(true, [{ id: ids.ana, going: false }])).rejects.toThrow(/ninguem_marcado/);
      const r = await rsvp(true, [{ id: ids.ana, going: true, notes: "vegetariana" }, { id: ids.bia, going: true }, { id: ids.caio, going: false }], "Parabéns!");
      expect(r.rows[0].v.going).toBe(2);
    });
    const s = await db.query<{ name: string; rsvp_status: string; notes: string | null }>(
      `select name, rsvp_status, notes from public.guests where id = any($1::uuid[]) order by name`,
      [[ids.ana, ids.bia, ids.caio]],
    );
    expect(s.rows).toEqual([
      { name: "Ana", rsvp_status: "confirmado", notes: "vegetariana" },
      { name: "Bia", rsvp_status: "confirmado", notes: null },
      { name: "Caio", rsvp_status: "recusado", notes: null },
    ]);
    const h = await db.query<{ message: string; origin: string }>(`select message, origin from public.rsvp_responses order by created_at desc limit 1`);
    expect(h.rows[0]).toEqual({ message: "Parabéns!", origin: "convite" });
  });

  it("'não poderei ir' recusa todos; depois do prazo não aceita", async () => {
    await asUser(db, null, () => rsvp(false, []));
    const s = await db.query<{ n: number }>(`select count(*)::int as n from public.guests where id = any($1::uuid[]) and rsvp_status = 'recusado'`, [
      [ids.ana, ids.bia, ids.caio],
    ]);
    expect(s.rows[0].n).toBe(3);
    await db.query(`update public.events set rsvp_deadline = current_date - 1 where id = $1`, [IDS.casamento]);
    await asUser(db, null, async () => {
      await expect(rsvp(true, [{ id: ids.ana, going: true }])).rejects.toThrow(/prazo_encerrado/);
    });
  });

  it("abrir o convite marca como visualizado", async () => {
    await asUser(db, null, () => db.query(`select public.guest_mark_viewed($1)`, [TOKEN]));
    const g = await db.query<{ send_status: string }>(`select send_status from public.guest_groups where name = 'Família Teste'`);
    expect(g.rows[0].send_status).toBe("visualizado");
  });
});
