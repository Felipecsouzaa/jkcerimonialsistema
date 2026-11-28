import { describe, expect, it } from "vitest";
import {
  detectColumns,
  draftStats,
  nameKey,
  parseAge,
  parsePastedList,
  parseSide,
  rowsToGroups,
  splitNameAndPhone,
  suggestGroupName,
  tidyName,
  validateDraft,
} from "@/features/convidados/parse";

describe("nomes", () => {
  it("compara sem acento, caixa e espaços", () => {
    expect(nameKey("  José  da SILVA ")).toBe(nameKey("jose da silva"));
  });
  it("arruma nome todo maiúsculo e respeita o que foi digitado misturado", () => {
    expect(tidyName("MARIA DA SILVA")).toBe("Maria da Silva");
    expect(tidyName("joão pedro")).toBe("João Pedro");
    expect(tidyName("Ana McLaren")).toBe("Ana McLaren");
  });
  it("separa nome e telefone da mesma linha", () => {
    expect(splitNameAndPhone("Maria Souza (98) 98888-7777")).toEqual({ name: "Maria Souza", phoneRaw: "(98) 98888-7777" });
    expect(splitNameAndPhone("Carlos - 98988887777")).toEqual({ name: "Carlos", phoneRaw: "98988887777" });
    expect(splitNameAndPhone("Tia Rosa")).toEqual({ name: "Tia Rosa", phoneRaw: "" });
    expect(splitNameAndPhone("Carlos Mendes 98 9123")).toEqual({ name: "Carlos Mendes", phoneRaw: "98 9123" });
    expect(splitNameAndPhone("Carlos 123")).toEqual({ name: "Carlos 123", phoneRaw: "" });
  });
  it("sugere 'Família Souza' quando o sobrenome é o mesmo", () => {
    const g = parsePastedList("João Souza\nMaria Souza", "bloco")[0];
    expect(suggestGroupName(g.people)).toBe("Família Souza");
    expect(parsePastedList("Ana\nBeto\nCaio", "bloco")[0].name).toBe("Ana, Beto e Caio");
  });
});

describe("colar lista", () => {
  const text = `Família Souza:
João Souza (98) 98888-7777
Maria Souza

Tia Rosa
Carlos 123

- Pedro Lima`;

  it("modo bloco: linha em branco separa convites e 'Nome:' vira o título", () => {
    const g = parsePastedList(text, "bloco");
    expect(g.map((x) => [x.name, x.people.length])).toEqual([
      ["Família Souza", 2],
      ["Tia Rosa e Carlos", 2],
      ["Pedro Lima", 1],
    ]);
    expect(g[0].people[0].phone).toBe("+5598988887777");
  });

  it("modo linha: cada linha é um convite", () => {
    const g = parsePastedList("Ana\nBeto\n\nCaio", "linha");
    expect(g.map((x) => x.name)).toEqual(["Ana", "Beto", "Caio"]);
  });

  it("aponta telefone inválido, repetido e já cadastrado", () => {
    const g = validateDraft(parsePastedList("Ana 123456789012345\nBeto\nbeto\nJosé da Silva", "linha"), [
      { name: "Jose da Silva", phone: null },
    ]);
    const issues = g.flatMap((x) => x.people.map((p) => [p.name, p.issues.join(","), p.skip]));
    expect(issues).toEqual([
      ["Ana", "telefone inválido", false],
      ["Beto", "", false],
      ["Beto", "repetido na lista", true],
      ["José da Silva", "já cadastrado", true],
    ]);
    expect(draftStats(g)).toEqual({ groups: 2, people: 2, skipped: 2, invalidPhones: 1 });
  });
});

describe("planilha", () => {
  it("reconhece as colunas pelo título", () => {
    expect(detectColumns(["Nome completo", "WhatsApp", "E-mail", "Família", "Lado", "Faixa etária", "Observações"])).toEqual({
      name: 0,
      phone: 1,
      email: 2,
      group: 3,
      side: 4,
      age: 5,
      notes: 6,
    });
  });

  it("linhas com o mesmo grupo viram um convite; sem grupo, convite individual", () => {
    const rows = [
      ["João Souza", "98988887777", "", "Família Souza", "Noiva", "", ""],
      ["Lucas Souza", "", "", "familia souza", "noiva", "8 anos", ""],
      ["Ana Lima", "(98) 3222-1111", "ana@ex.com", "", "noivo", "", "vegetariana"],
    ];
    const g = rowsToGroups(rows, detectColumns(["Nome", "Telefone", "Email", "Grupo", "Lado", "Idade", "Obs"]));
    expect(g.map((x) => [x.name, x.people.map((p) => p.name)])).toEqual([
      ["Família Souza", ["João Souza", "Lucas Souza"]],
      ["Ana Lima", ["Ana Lima"]],
    ]);
    expect(g[0].people[1].age_range).toBe("crianca_6_12");
    expect(g[1].people[0]).toMatchObject({ phone: "+559832221111", email: "ana@ex.com", side: "noivo", notes: "vegetariana" });
  });

  it("lado e faixa etária em texto livre", () => {
    expect(parseSide("Lado da noiva")).toBe("noiva");
    expect(parseSide("")).toBeNull();
    expect(parseAge("bebê")).toBe("crianca_0_5");
    expect(parseAge("3")).toBe("crianca_0_5");
    expect(parseAge("10")).toBe("crianca_6_12");
    expect(parseAge("Criança 6 a 12")).toBe("crianca_6_12");
    expect(parseAge("adulto")).toBe("adulto");
  });
});

describe("CSV para o Excel", async () => {
  const { toCsv } = await import("@/lib/csv");
  it("usa ponto e vírgula, BOM e protege fórmulas", () => {
    const csv = toCsv(["Nome", "Obs"], [["João; Maria", "=SOMA(A1)"], ["Ana", null]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"João; Maria";\'=SOMA(A1)');
    expect(csv).toContain("Ana;\r\n");
  });
});
