"use client";

import { useRef, useState, useTransition } from "react";
import { AlertTriangle, ClipboardPaste, FileSpreadsheet, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { normalizePhoneBR } from "@/lib/phone";
import type { GroupInput } from "./actions";
import {
  detectColumns,
  draftStats,
  parsePastedList,
  rowsToGroups,
  suggestGroupName,
  validateDraft,
  type ColumnMap,
  type DraftGroup,
} from "./parse";
import { AGE_LABEL } from "./types";

type Existing = Array<{ name: string; phone: string | null }>;
export type ImportFn = (groups: GroupInput[]) => Promise<{ error?: string; groups?: number; people?: number }>;

/** Prévia: convites e pessoas, com problemas destacados. Dá para corrigir telefone, renomear e pular. */
function DraftPreview({ groups, onChange }: { groups: DraftGroup[]; onChange: (g: DraftGroup[]) => void }) {
  const s = draftStats(groups);
  const setPerson = (gi: number, pi: number, patch: Partial<DraftGroup["people"][number]>) =>
    onChange(groups.map((g, i) => (i !== gi ? g : { ...g, people: g.people.map((p, j) => (j !== pi ? p : { ...p, ...patch })) })));

  return (
    <div>
      <p className="text-sm text-ink-soft mb-3 tabular" aria-live="polite">
        <b className="text-ink">{s.groups}</b> convites · <b className="text-ink">{s.people}</b> pessoas
        {s.skipped ? <> · {s.skipped} pulado{s.skipped > 1 ? "s" : ""}</> : null}
        {s.invalidPhones ? (
          <span className="text-declined-text">
            {" "}
            · {s.invalidPhones} telefone{s.invalidPhones > 1 ? "s" : ""} para corrigir (ou ficam sem telefone)
          </span>
        ) : null}
      </p>
      <ul className="space-y-2 max-h-[46dvh] overflow-y-auto pr-1">
        {groups.map((g, gi) => (
          <li key={g.key} className="rounded-[10px] border border-line p-3">
            <Input
              aria-label={`Nome do convite ${gi + 1}`}
              value={g.name}
              onChange={(e) => onChange(groups.map((x, i) => (i === gi ? { ...x, name: e.target.value, auto: false } : x)))}
              className="min-h-9 font-medium mb-2"
            />
            <ul className="space-y-1.5">
              {g.people.map((p, pi) => {
                const bad = p.issues.includes("telefone inválido");
                return (
                  <li key={pi} className={cn("grid gap-2 sm:grid-cols-[1fr_170px_auto] items-center", p.skip && "opacity-50")}>
                    <span className="text-[14.5px] text-ink">
                      {p.name}
                      {p.age_range !== "adulto" ? <span className="text-ink-mute text-sm"> · {AGE_LABEL[p.age_range]}</span> : null}
                      {p.issues.filter((x) => x !== "telefone inválido").map((x) => (
                        <Badge key={x} tone="pending" className="ml-1.5">
                          {x}
                        </Badge>
                      ))}
                    </span>
                    <Input
                      aria-label={`Telefone de ${p.name}`}
                      value={p.phoneRaw}
                      placeholder="sem telefone"
                      aria-invalid={bad || undefined}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const phone = raw ? normalizePhoneBR(raw) : null;
                        const issues = p.issues.filter((x) => x !== "telefone inválido");
                        setPerson(gi, pi, { phoneRaw: raw, phone, issues: raw && !phone ? [...issues, "telefone inválido"] : issues });
                      }}
                      className="min-h-9 text-sm tabular"
                    />
                    <Checkbox id={`skip-${g.key}-${pi}`} label="Pular" checked={p.skip} onChange={(e) => setPerson(gi, pi, { skip: e.target.checked })} className="min-h-9 py-0" />
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Converte a prévia no formato da ação (telefone inválido vai sem telefone). */
function toPayload(groups: DraftGroup[]) {
  return groups
    .map((g) => ({ ...g, people: g.people.filter((p) => !p.skip) }))
    .filter((g) => g.people.length)
    .map((g) => ({
      // Nome automático é refeito com quem ficou (ex.: pulou o repetido, sobrou uma pessoa).
      name: (g.auto ? suggestGroupName(g.people) : g.name.trim()) || g.people[0].name,
      side: g.side,
      people: g.people.map((p) => ({ name: p.name, phone: p.phone, email: p.email, age_range: p.age_range, side: p.side, notes: p.notes })),
    }));
}

function useImport(save: ImportFn, onDone: () => void) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const run = (groups: DraftGroup[]) =>
    start(async () => {
      const payload = toPayload(groups);
      if (!payload.length) {
        toast({ title: "Nada para importar", tone: "info" });
        return;
      }
      const r = await save(payload);
      if (r.error) toast({ title: r.error, tone: "error" });
      else {
        toast({ title: `${r.groups} convites e ${r.people} pessoas importados` });
        onDone();
      }
    });
  return { pending, run };
}

export function PasteListButton({ save, existing }: { save: ImportFn; existing: Existing }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"bloco" | "linha">("bloco");
  const [draft, setDraft] = useState<DraftGroup[] | null>(null);
  const close = () => {
    setOpen(false);
    setDraft(null);
    setText("");
  };
  const { pending, run } = useImport(save, close);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Icon icon={ClipboardPaste} size={18} /> Colar lista
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Colar lista"
        description={draft ? "Confira antes de salvar." : "Um nome por linha. Pode colar do WhatsApp ou de uma anotação."}
        footer={
          draft ? (
            <>
              <Button variant="secondary" onClick={() => setDraft(null)}>
                Voltar
              </Button>
              <Button loading={pending} onClick={() => run(draft)}>
                Salvar {draftStats(draft).people} pessoas
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={close}>
                Cancelar
              </Button>
              <Button disabled={!text.trim()} onClick={() => setDraft(validateDraft(parsePastedList(text, mode), existing))}>
                Ver prévia
              </Button>
            </>
          )
        }
      >
        {draft ? (
          <DraftPreview groups={draft} onChange={setDraft} />
        ) : (
          <div className="space-y-3">
            <Field label="Como separar os convites" htmlFor="modo-colar">
              <Select id="modo-colar" value={mode} onChange={(e) => setMode(e.target.value as "bloco" | "linha")}>
                <option value="bloco">Linhas juntas são do mesmo convite (linha em branco separa)</option>
                <option value="linha">Cada linha é um convite</option>
              </Select>
            </Field>
            <Textarea
              aria-label="Lista de convidados"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"Família Souza:\nJoão Souza (98) 98888-7777\nMaria Souza\n\nTia Rosa\nCarlos"}
              className="font-mono text-sm"
            />
            <p className="text-xs text-ink-mute">
              Dica: “Família Souza:” numa linha vira o nome do convite. Telefones na mesma linha do nome são reconhecidos.
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}

const FIELD_LABEL: Record<keyof ColumnMap, string> = {
  name: "Nome",
  phone: "Telefone",
  email: "E-mail",
  group: "Convite / família",
  side: "Lado",
  age: "Faixa etária",
  notes: "Observações",
};

export function SpreadsheetButton({ save, existing }: { save: ImportFn; existing: Existing }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<unknown[][] | null>(null);
  const [map, setMap] = useState<ColumnMap>({});
  const [draft, setDraft] = useState<DraftGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = () => {
    setOpen(false);
    setRows(null);
    setDraft(null);
    setError(null);
  };
  const { pending, run } = useImport(save, close);

  async function read(file: File) {
    setError(null);
    try {
      let data: unknown[][];
      if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
        const Papa = (await import("papaparse")).default;
        const text = await file.text();
        data = Papa.parse<string[]>(text, { skipEmptyLines: true }).data;
      } else {
        const { readSheet } = await import("read-excel-file/browser");
        data = (await readSheet(file)) as unknown[][];
      }
      if (data.length < 2) throw new Error("A planilha precisa de um cabeçalho e pelo menos uma linha.");
      setRows(data);
      setMap(detectColumns(data[0].map((c) => String(c ?? ""))));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const headers = rows?.[0].map((c) => String(c ?? "")) ?? [];

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Icon icon={FileSpreadsheet} size={18} /> Importar planilha
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Importar planilha"
        description={draft ? "Confira antes de salvar." : rows ? "Confira quais colunas são quais." : "Arquivo .xlsx ou .csv, com uma linha de títulos."}
        footer={
          draft ? (
            <>
              <Button variant="secondary" onClick={() => setDraft(null)}>
                Voltar
              </Button>
              <Button loading={pending} onClick={() => run(draft)}>
                Salvar {draftStats(draft).people} pessoas
              </Button>
            </>
          ) : rows ? (
            <>
              <Button variant="secondary" onClick={() => setRows(null)}>
                Outro arquivo
              </Button>
              <Button disabled={map.name === undefined} onClick={() => setDraft(validateDraft(rowsToGroups(rows.slice(1), map), existing))}>
                Ver prévia
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={close}>
              Cancelar
            </Button>
          )
        }
      >
        {draft ? (
          <DraftPreview groups={draft} onChange={setDraft} />
        ) : rows ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-mute">{rows.length - 1} linhas encontradas.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(FIELD_LABEL) as Array<keyof ColumnMap>).map((f) => (
                <Field key={f} label={FIELD_LABEL[f]} htmlFor={`col-${f}`} optional={f !== "name"}>
                  <Select
                    id={`col-${f}`}
                    value={map[f]?.toString() ?? ""}
                    onChange={(e) => setMap((m) => ({ ...m, [f]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                  >
                    <option value="">— nenhuma —</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Coluna ${i + 1}`}
                      </option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
            <p className="text-xs text-ink-mute">
              Linhas com o mesmo valor em “Convite / família” viram um convite só. Sem essa coluna, cada linha é um convite.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              ref={input}
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void read(f);
              }}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="w-full flex flex-col items-center gap-2 rounded-[12px] border-2 border-dashed border-line p-8 text-ink-mute hover:border-jk/30 hover:text-jk"
            >
              <Icon icon={Upload} size={28} />
              <span className="font-medium">Escolher arquivo</span>
              <span className="text-xs">Colunas reconhecidas: Nome, Telefone/WhatsApp, E-mail, Família/Grupo, Lado, Idade, Observações</span>
            </button>
            {error ? (
              <p role="alert" className="flex items-center gap-2 text-sm text-declined-text">
                <Icon icon={AlertTriangle} size={16} /> {error}
              </p>
            ) : null}
          </div>
        )}
      </Modal>
    </>
  );
}
