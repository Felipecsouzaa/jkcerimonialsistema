/**
 * Regras de importação de convidados (sem dependência de servidor: roda no navegador
 * para a prévia e no servidor para validar de novo).
 */
import { normalizePhoneBR } from "@/lib/phone";

export type AgeRange = "adulto" | "crianca_0_5" | "crianca_6_12";
export type Side = "noiva" | "noivo" | "anfitriao" | "empresa";

export type DraftPerson = {
  name: string;
  phoneRaw: string;
  phone: string | null; // +55DDDNÚMERO ou null
  email: string | null;
  age_range: AgeRange;
  side: Side | null;
  notes: string | null;
  issues: string[]; // "telefone inválido", "repetido na lista", "já cadastrado"
  skip: boolean;
};

/** auto: nome sugerido pelo sistema (refeito se pessoas forem puladas); false quando veio do título ou foi editado. */
export type DraftGroup = { key: string; name: string; side: Side | null; people: DraftPerson[]; auto?: boolean };

/** "José  da SILVA" → "jose da silva" (para comparar nomes) */
export function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Primeira letra de cada palavra maiúscula, preposições minúsculas: "MARIA DA SILVA" → "Maria da Silva". */
export function tidyName(name: string): string {
  const small = new Set(["da", "de", "do", "das", "dos", "e"]);
  const clean = name.replace(/\s+/g, " ").trim();
  // Só arruma quando veio tudo maiúsculo ou tudo minúsculo; respeita o que a pessoa digitou.
  if (clean !== clean.toUpperCase() && clean !== clean.toLowerCase()) return clean;
  return clean
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

const PHONE_RE = /(\+?\(?\d[\d\s().-]{8,}\d)/;

/** "Maria Souza (98) 98888-7777" → { name: "Maria Souza", phoneRaw: "(98) 98888-7777" } */
// Número curto/incompleto no fim da linha ("Carlos 98 9123"): vira telefone inválido para corrigir.
const TRAILING_DIGITS_RE = /(\(?\d[\d\s().-]{4,}\d)\s*$/;

export function splitNameAndPhone(line: string): { name: string; phoneRaw: string } {
  const m = PHONE_RE.exec(line) ?? TRAILING_DIGITS_RE.exec(line);
  if (!m) return { name: line.replace(/[;,\-–]+$/, "").trim(), phoneRaw: "" };
  const name = (line.slice(0, m.index) + line.slice(m.index + m[0].length)).replace(/[;,\-–:]+\s*$/, "").replace(/\s+/g, " ").trim();
  return { name, phoneRaw: m[0].trim() };
}

function person(name: string, phoneRaw = "", extra: Partial<DraftPerson> = {}): DraftPerson {
  return {
    name: tidyName(name),
    phoneRaw,
    phone: phoneRaw ? normalizePhoneBR(phoneRaw) : null,
    email: null,
    age_range: "adulto",
    side: null,
    notes: null,
    issues: [],
    skip: false,
    ...extra,
  };
}

/** Nome sugerido para o convite: "Família Souza" (2+ pessoas com o mesmo sobrenome) ou o nome da pessoa. */
export function suggestGroupName(people: DraftPerson[]): string {
  if (people.length === 1) return people[0].name;
  const last = people.map((p) => p.name.split(" ").filter((w) => w.length > 2).at(-1) ?? "");
  if (last[0] && last.every((l) => nameKey(l) === nameKey(last[0]))) return `Família ${last[0]}`;
  // "Tia Rosa", "Dona Maria": o título sozinho não identifica ninguém.
  const titles = new Set(["tia", "tio", "vo", "vovo", "dona", "seu", "dr", "dra", "prima", "primo", "padrinho", "madrinha"]);
  const short = (n: string) => {
    const w = n.split(" ");
    return titles.has(nameKey(w[0])) && w[1] ? `${w[0]} ${w[1]}` : w[0];
  };
  return people.map((p) => short(p.name)).join(", ").replace(/, ([^,]*)$/, " e $1");
}

/**
 * Lista colada:
 *  - modo "linha": cada linha é um convite de uma pessoa;
 *  - modo "bloco": linhas juntas formam um convite; uma linha em branco separa convites.
 *    Uma linha terminada em ":" vira o nome do convite ("Família Souza:").
 */
export function parsePastedList(text: string, mode: "linha" | "bloco"): DraftGroup[] {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim().replace(/^[-•*\d.)]+\s+/, ""));
  const groups: DraftGroup[] = [];
  let n = 0;

  if (mode === "linha") {
    for (const l of lines) {
      if (!l) continue;
      const { name, phoneRaw } = splitNameAndPhone(l);
      if (!name) continue;
      const p = person(name, phoneRaw);
      groups.push({ key: `g${n++}`, name: p.name, side: null, people: [p], auto: true });
    }
    return groups;
  }

  let title: string | null = null;
  let current: DraftPerson[] = [];
  const flush = () => {
    if (current.length) groups.push({ key: `g${n++}`, name: title ?? suggestGroupName(current), side: null, people: current, auto: !title });
    current = [];
    title = null;
  };
  for (const l of lines) {
    if (!l) {
      flush();
      continue;
    }
    if (l.endsWith(":") && !current.length) {
      title = tidyName(l.slice(0, -1));
      continue;
    }
    const { name, phoneRaw } = splitNameAndPhone(l);
    if (name) current.push(person(name, phoneRaw));
  }
  flush();
  return groups;
}

// ---------- planilha ----------

export type ColumnMap = Partial<Record<"name" | "phone" | "email" | "group" | "side" | "age" | "notes", number>>;

const HEADER_HINTS: Record<keyof ColumnMap, RegExp> = {
  name: /^(nome|convidado|nome completo|pessoa)/,
  phone: /(telefone|whats|celular|fone|contato)/,
  email: /(e ?mail)/,
  group: /(grupo|familia|convite|mesa|nucleo)/,
  side: /(lado|noiv)/,
  age: /(faixa|idade|crianca|adulto)/,
  notes: /(obs|restri|alerg|nota)/,
};

/** Descobre qual coluna é qual pelo título ("Nome", "WhatsApp", "Família"...). */
export function detectColumns(headers: string[]): ColumnMap {
  const map: ColumnMap = {};
  headers.forEach((h, i) => {
    const k = nameKey(String(h ?? ""));
    for (const field of Object.keys(HEADER_HINTS) as Array<keyof ColumnMap>) {
      if (map[field] === undefined && HEADER_HINTS[field].test(k)) {
        map[field] = i;
        break;
      }
    }
  });
  if (map.name === undefined && headers.length) map.name = 0;
  return map;
}

export function parseSide(v: unknown): Side | null {
  const k = nameKey(String(v ?? ""));
  if (!k) return null;
  if (k.includes("noiva")) return "noiva";
  if (k.includes("noivo")) return "noivo";
  if (k.includes("empresa")) return "empresa";
  if (k.includes("anfitri") || k.includes("ambos") || k.includes("famil")) return "anfitriao";
  return null;
}

export function parseAge(v: unknown): AgeRange {
  const k = nameKey(String(v ?? ""));
  if (!k) return "adulto";
  if (/bebe|0 a 5|0 5|ate 5/.test(k)) return "crianca_0_5";
  if (/6 a 12|6 12/.test(k)) return "crianca_6_12";
  const n = /^(\d+)( anos?)?$/.exec(k);
  if (n) {
    const age = Number(n[1]);
    return age <= 5 ? "crianca_0_5" : age <= 12 ? "crianca_6_12" : "adulto";
  }
  if (k.includes("crianca")) return "crianca_6_12";
  return "adulto";
}

/** Linhas da planilha (sem o cabeçalho) → convites. Linhas com o mesmo "grupo" viram um convite só. */
export function rowsToGroups(rows: unknown[][], map: ColumnMap): DraftGroup[] {
  const cell = (r: unknown[], i: number | undefined) => (i === undefined ? "" : String(r[i] ?? "").trim());
  const byGroup = new Map<string, DraftGroup>();
  const out: DraftGroup[] = [];
  let n = 0;
  for (const r of rows) {
    const name = cell(r, map.name);
    if (!name) continue;
    const email = cell(r, map.email).toLowerCase();
    const p = person(name, cell(r, map.phone), {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
      age_range: parseAge(cell(r, map.age)),
      side: parseSide(cell(r, map.side)),
      notes: cell(r, map.notes) || null,
    });
    const g = cell(r, map.group);
    if (g) {
      const k = nameKey(g);
      let grp = byGroup.get(k);
      if (!grp) {
        grp = { key: `g${n++}`, name: tidyName(g), side: p.side, people: [] };
        byGroup.set(k, grp);
        out.push(grp);
      }
      grp.people.push(p);
    } else {
      out.push({ key: `g${n++}`, name: p.name, side: p.side, people: [p], auto: true });
    }
  }
  return out;
}

/**
 * Marca problemas: telefone inválido, nome repetido na própria lista e
 * convidado que já existe no evento (mesmo nome ou mesmo telefone).
 * Repetidos começam marcados para pular; a pessoa pode desmarcar.
 */
export function validateDraft(
  groups: DraftGroup[],
  existing: Array<{ name: string; phone: string | null }> = [],
): DraftGroup[] {
  const existingNames = new Set(existing.map((e) => nameKey(e.name)));
  const existingPhones = new Set(existing.map((e) => e.phone).filter(Boolean) as string[]);
  const seen = new Set<string>();
  return groups.map((g) => ({
    ...g,
    people: g.people.map((p) => {
      const issues: string[] = [];
      const k = nameKey(p.name);
      let skip = false;
      if (p.phoneRaw && !p.phone) issues.push("telefone inválido");
      if (existingNames.has(k) || (p.phone && existingPhones.has(p.phone))) {
        issues.push("já cadastrado");
        skip = true;
      } else if (seen.has(k)) {
        issues.push("repetido na lista");
        skip = true;
      }
      seen.add(k);
      return { ...p, issues, skip: p.skip || skip };
    }),
  }));
}

export function draftStats(groups: DraftGroup[]) {
  const people = groups.flatMap((g) => g.people);
  const kept = people.filter((p) => !p.skip);
  return {
    groups: groups.filter((g) => g.people.some((p) => !p.skip)).length,
    people: kept.length,
    skipped: people.length - kept.length,
    invalidPhones: kept.filter((p) => p.issues.includes("telefone inválido")).length,
  };
}
