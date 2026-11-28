"use client";

import { useMemo, useState, useTransition } from "react";
import { ExternalLink, Monitor, RotateCcw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { guestInviteUrl, saveInviteTemplate, type InviteTemplateInput } from "./editor-actions";
import { InviteView } from "./invite-view";
import { STYLES, defaultInviteText, type InviteStyle } from "./styles";
import type { InviteData } from "./types";

/** Editor do convite com prévia ao vivo (celular e computador) e os 5 estilos. */
export function InviteEditor({
  eventId,
  initial,
  sample,
  coverUrl,
  groups,
}: {
  eventId: string;
  initial: InviteTemplateInput;
  sample: InviteData;
  coverUrl: string | null;
  groups: Array<{ id: string; name: string }>;
}) {
  const [f, setF] = useState<InviteTemplateInput>(initial);
  const [device, setDevice] = useState<"celular" | "computador">("celular");
  const [replay, setReplay] = useState(0);
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();
  const set = <K extends keyof InviteTemplateInput>(k: K, v: InviteTemplateInput[K]) => setF((x) => ({ ...x, [k]: v }));

  const preview: InviteData = useMemo(() => ({ ...sample, template: { ...f } }), [sample, f]);

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr] items-start">
      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink mb-3">Estilo</h2>
          <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Estilo do convite">
            {(Object.keys(STYLES) as InviteStyle[]).map((k) => {
              const s = STYLES[k];
              const on = f.style === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("style", k)}
                  className={cn("flex items-center gap-3 rounded-[10px] border p-2.5 text-left transition-colors", on ? "border-jk bg-paper-2" : "border-line hover:border-jk/30")}
                >
                  <span className="flex h-10 w-14 shrink-0 overflow-hidden rounded-[6px] border border-black/10" aria-hidden="true">
                    <span className="flex-1" style={{ background: s.button }} />
                    <span className="flex-1" style={{ background: s.bg }} />
                    <span className="w-2" style={{ background: s.accent }} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-ink">{s.label}</span>
                    <span className="block text-xs text-ink-mute">{s.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <Field label="Nome no convite" htmlFor="cv-titulo" hint="Ex.: Mariana & Pedro, Os 15 anos de Sofia">
            <Input id="cv-titulo" value={f.display_title ?? ""} onChange={(e) => set("display_title", e.target.value)} placeholder={sample.event.title} />
          </Field>
          <Field label="Frase do convite" htmlFor="cv-frase">
            <Textarea
              id="cv-frase"
              rows={3}
              value={f.invite_text ?? ""}
              onChange={(e) => set("invite_text", e.target.value)}
              placeholder={defaultInviteText(sample.event.type, sample.hosts)}
            />
          </Field>
          <Field label="Recado dos anfitriões" htmlFor="cv-recado" optional>
            <Textarea id="cv-recado" rows={2} value={f.host_message ?? ""} onChange={(e) => set("host_message", e.target.value)} />
          </Field>
          <Field label="Abertura" htmlFor="cv-abertura" hint="Uma animação só, de cerca de 1 segundo.">
            <Select id="cv-abertura" value={f.opening} onChange={(e) => set("opening", e.target.value as InviteTemplateInput["opening"])}>
              <option value="envelope">Envelope que se abre ao tocar</option>
              <option value="iris">Revelação em círculo (íris)</option>
            </Select>
          </Field>
          <div className="grid gap-1">
            <Switch id="cv-contagem" label="Contagem regressiva" checked={f.show_countdown} onChange={(e) => set("show_countdown", e.target.checked)} />
            <Switch id="cv-mapa" label="Botões de mapa e “Como chegar”" checked={f.show_map} onChange={(e) => set("show_map", e.target.checked)} />
          </div>
          <Button
            className="w-full"
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await saveInviteTemplate(eventId, f);
                toast(r.error ? { title: r.error, tone: "error" } : { title: "Convite salvo" });
              })
            }
          >
            Salvar convite
          </Button>
          <p className="text-xs text-ink-mute">Data, local, traje e foto de capa vêm do cadastro do evento.</p>
        </Card>

        {groups.length ? (
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">Ver um convite de verdade</h2>
            <p className="text-sm text-ink-mute mb-3">Abre o convite de um grupo como o convidado vai ver (salve antes).</p>
            <div className="flex gap-2">
              <Select aria-label="Grupo" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
              <Button
                variant="secondary"
                disabled={!groupId || pending}
                onClick={() =>
                  start(async () => {
                    const r = await guestInviteUrl(eventId, groupId);
                    if (r.url) window.open(r.url, "_blank", "noopener");
                    else toast({ title: r.error ?? "Erro", tone: "error" });
                  })
                }
              >
                <Icon icon={ExternalLink} size={18} /> Abrir
              </Button>
            </div>
          </Card>
        ) : null}
      </div>

      <div className="lg:sticky lg:top-6">
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex rounded-[var(--radius-btn)] border border-line bg-white p-0.5" role="tablist" aria-label="Tamanho da prévia">
            {(["celular", "computador"] as const).map((d) => (
              <button
                key={d}
                role="tab"
                type="button"
                aria-selected={device === d}
                onClick={() => setDevice(d)}
                className={cn("inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[6px] text-sm font-medium", device === d ? "bg-jk text-paper" : "text-ink-mute hover:text-jk")}
              >
                <Icon icon={d === "celular" ? Smartphone : Monitor} size={16} /> {d === "celular" ? "Celular" : "Computador"}
              </button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => setReplay((n) => n + 1)}>
            <Icon icon={RotateCcw} size={16} /> Ver a abertura
          </Button>
        </div>
        <div
          className={cn(
            "mx-auto overflow-hidden rounded-[28px] border-[10px] border-pine bg-pine shadow-[0_20px_60px_rgba(13,46,30,.25)]",
            device === "celular" ? "w-[390px] max-w-full" : "w-full rounded-[14px] border-[6px]",
          )}
        >
          <div className="relative h-[720px] overflow-y-auto bg-white">
            <InviteView key={`${replay}-${f.style}-${f.opening}`} data={preview} token={null} coverUrl={coverUrl} contained showOpening />
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-ink-mute">Prévia com o grupo “{sample.group.name}”. A confirmação só funciona no convite enviado.</p>
      </div>
    </div>
  );
}
