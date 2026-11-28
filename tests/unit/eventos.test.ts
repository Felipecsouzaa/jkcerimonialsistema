import { describe, expect, it } from "vitest";
import { addMonths, monthGrid, startOfWeek, weekDays } from "@/lib/calendar";
import { buildIcs, icsFilename } from "@/lib/ics";
import { defaultRsvpDeadline, parseBRL, parseEventForm } from "@/features/eventos/schema";

describe("calendário", () => {
  it("semana começa no domingo", () => {
    expect(startOfWeek("2026-11-27")).toBe("2026-11-22"); // sexta → domingo anterior
    expect(weekDays("2026-11-22")).toHaveLength(7);
  });

  it("grade do mês tem semanas completas cobrindo o mês todo", () => {
    const g = monthGrid("2026-11-15");
    expect(g[0][0]).toBe("2026-11-01"); // 1º de novembro de 2026 é domingo
    expect(g.flat()).toContain("2026-11-30");
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(monthGrid("2027-02-10")[0][0]).toBe("2027-01-31");
  });

  it("soma meses sem pular para o mês errado", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });
});

describe("arquivo .ics", () => {
  const ics = buildIcs(
    {
      uid: "abc@jkgestao",
      title: "Mariana & Pedro, casamento",
      date: "2027-03-20",
      startTime: "18:30:00",
      endTime: "02:00:00",
      location: "Espaço Villa Reale; Calhau",
    },
    new Date("2026-11-27T12:00:00Z"),
  );

  it("usa o fuso de São Luís e vira o dia quando termina depois da meia-noite", () => {
    expect(ics).toContain("DTSTART;TZID=America/Fortaleza:20270320T183000");
    expect(ics).toContain("DTEND;TZID=America/Fortaleza:20270321T020000");
  });

  it("escapa vírgula e ponto e vírgula e usa CRLF", () => {
    expect(ics).toContain("SUMMARY:Mariana & Pedro\\, casamento");
    expect(ics).toContain("LOCATION:Espaço Villa Reale\\; Calhau");
    expect(ics.split("\r\n").length).toBeGreaterThan(10);
  });

  it("sem horário vira evento de dia inteiro", () => {
    const allDay = buildIcs({ uid: "x", title: "X", date: "2027-03-20" });
    expect(allDay).toContain("DTSTART;VALUE=DATE:20270320");
    expect(allDay).toContain("DTEND;VALUE=DATE:20270321");
  });

  it("nome de arquivo sem acentos", () => {
    expect(icsFilename("Os 15 anos de Sofia")).toBe("os-15-anos-de-sofia.ics");
    expect(icsFilename("Confraternização & Cia")).toBe("confraternizacao-cia.ics");
  });
});

describe("formulário do evento", () => {
  const base = () => {
    const f = new FormData();
    f.set("type", "casamento");
    f.set("title", "Mariana & Pedro");
    f.set("event_date", "2027-03-20");
    f.set("hosts", JSON.stringify([{ name: "Mariana", role: "noiva", phone: "(98) 98888-0001", email: "" }]));
    return f;
  };

  it("valores em reais no formato brasileiro", () => {
    expect(parseBRL("18.500,00")).toBe(18500);
    expect(parseBRL("R$ 9.800,5")).toBe(9800.5);
    expect(parseBRL("6200")).toBe(6200);
    expect(parseBRL("")).toBeNull();
  });

  it("aceita o mínimo e normaliza o telefone do anfitrião", () => {
    const r = parseEventForm(base());
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.hosts[0].phone).toBe("+5598988880001");
      expect(r.data.status).toBe("orcamento");
      expect(r.data.start_time).toBeNull();
    }
  });

  it("recusa prazo de RSVP depois do evento", () => {
    const f = base();
    f.set("rsvp_deadline", "2027-04-01");
    const r = parseEventForm(f);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toContain("rsvp_deadline");
  });

  it("recusa telefone de anfitrião inválido", () => {
    const f = base();
    f.set("hosts", JSON.stringify([{ name: "Pedro", role: "noivo", phone: "123" }]));
    const r = parseEventForm(f);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toContain("hosts");
  });

  it("prazo de RSVP padrão é N dias antes", () => {
    expect(defaultRsvpDeadline("2027-03-20")).toBe("2027-03-05");
    expect(defaultRsvpDeadline("2027-03-20", 30)).toBe("2027-02-18");
  });
});

describe("fornecedor: normalização", async () => {
  const { normalizeInstagram, parseCities } = await import("@/features/fornecedores/schema");
  it("instagram aceita @, link ou nome", () => {
    expect(normalizeInstagram("@FotoLume")).toBe("fotolume");
    expect(normalizeInstagram("https://www.instagram.com/foto.lume/?hl=pt")).toBe("foto.lume");
    expect(normalizeInstagram("nome com espaço")).toBeNull();
  });
  it("cidades separadas por vírgula, sem repetir", () => {
    expect(parseCities("São Luís, Raposa; São Luís\nPaço do Lumiar")).toEqual(["São Luís", "Raposa", "Paço do Lumiar"]);
  });
});

describe("roteiro: horários que viram a madrugada", async () => {
  const { eventMinutes, firstStartOf, minutesLabel } = await import("@/lib/schedule");
  it("02h00 vem depois das 22h00 num roteiro que começa às 15h00", () => {
    const times = ["15:00", "18:30", "22:00", "02:00"];
    const first = firstStartOf(times);
    expect(first).toBe(900);
    const sorted = [...times].sort((a, b) => eventMinutes(a, first) - eventMinutes(b, first));
    expect(sorted).toEqual(["15:00", "18:30", "22:00", "02:00"]);
    expect(minutesLabel(eventMinutes("02:00", first))).toBe("02h00");
  });
  it("roteiro de manhã não empurra nada para o dia seguinte", () => {
    const first = firstStartOf(["08:00", "10:30", "12:00"]);
    expect(eventMinutes("08:00", first)).toBe(480);
  });
});
