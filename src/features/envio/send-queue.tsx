"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Copy, Eye, Mail, MessageCircle, PhoneOff, RefreshCw, Search, Send, SkipForward, Undo2 } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, StatCard } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { SIDE_LABEL } from "@/features/convidados/types";
import type { Side } from "@/features/convidados/parse";
import { cn } from "@/lib/cn";
import { formatPhoneBR, whatsappLink } from "@/lib/phone";
import { markSent, regenerateInviteLink, saveMessages, sendEmails, undoSent } from "./actions";
import { DEFAULT_MESSAGES, MESSAGE_VARS, fillMessage, messageWarnings, type MessageKind } from "./message";
import type { Channel, QueueGroup, SendQueueData } from "./types";

type Prev = { sent_at: string | null; sent_channel: string | null; reminded_at: string | null };
type Done = { group: QueueGroup; kind: MessageKind; channel: Channel; prev: Prev | null };

/** Quem entra na fila de cada modo (antes de filtrar por telefone). */
function inMode(g: QueueGroup, kind: MessageKind) {
  return kind === "convite" ? g.send_status === "nao_enviado" : g.send_status !== "nao_enviado" && g.pending > 0;
}
/** Quem faz parte do "universo" do modo, para o "4 de 86". */
function inUniverse(g: QueueGroup, kind: MessageKind) {
  return kind === "convite" ? true : g.send_status !== "nao_enviado" && g.pending > 0;
}

/**
 * Fila de envio um a um pelo WhatsApp: "Enviar" abre o WhatsApp com a mensagem pronta,
 * marca como enviado e já mostra o próximo. Enter envia (no computador). Desfazer no aviso.
 */
export function SendQueue({ data }: { data: SendQueueData }) {
  const [groups, setGroups] = useState(data.groups);
  const [kind, setKind] = useState<MessageKind>("convite");
  const [side, setSide] = useState<Side | "">("");
  const [q, setQ] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [history, setHistory] = useState<Done[]>([]);
  const [messages, setMessages] = useState(data.messages);
  const [, start] = useTransition();
  const toast = useToast();

  const vars = (g: QueueGroup) => ({ nome_grupo: g.name, nome_evento: data.eventTitle, data: data.dateLabel, link: g.link ?? "" });
  const textFor = (g: QueueGroup) => fillMessage(messages[kind], vars(g));
  const needle = q.trim().toLowerCase();
  const matches = (g: QueueGroup) => (!side || g.side === side) && (!needle || g.name.toLowerCase().includes(needle));

  const ready = (g: QueueGroup) => !!g.phone && !!g.link;
  const universe = groups.filter((g) => inUniverse(g, kind) && ready(g) && matches(g));
  const waiting = groups.filter((g) => inMode(g, kind) && ready(g) && matches(g) && !history.some((h) => h.kind === kind && h.group.id === g.id));
  // Os pulados vão para o fim.
  const queue = [...waiting.filter((g) => !skipped.includes(g.id)), ...waiting.filter((g) => skipped.includes(g.id))];
  const current = queue[0] ?? null;
  const position = universe.length - queue.length + 1;
  // Sem telefone ou sem link (link ilegível): não entram na fila, para nunca sair mensagem sem link.
  const toFix = groups.filter((g) => !ready(g) && inMode(g, kind));

  const stats = {
    total: groups.length,
    sent: groups.filter((g) => g.send_status !== "nao_enviado").length,
    viewed: groups.filter((g) => g.send_status === "visualizado").length,
    pendingGroups: groups.filter((g) => g.send_status !== "nao_enviado" && g.pending > 0).length,
    withEmail: groups.filter((g) => g.email).length,
  };

  function applyLocal(id: string, k: MessageKind, channel: Channel, undo?: Prev) {
    setGroups((all) =>
      all.map((g) => {
        if (g.id !== id) return g;
        if (k === "lembrete") return { ...g, reminded_at: undo ? undo.reminded_at : new Date().toISOString() };
        if (undo) {
          const status = g.send_status === "visualizado" ? "visualizado" : undo.sent_at ? "enviado" : "nao_enviado";
          return { ...g, sent_at: undo.sent_at, sent_channel: undo.sent_channel as Channel | null, send_status: status };
        }
        return { ...g, sent_at: new Date().toISOString(), sent_channel: channel, send_status: g.send_status === "visualizado" ? "visualizado" : "enviado" };
      }),
    );
  }

  function undo(done: Done) {
    setHistory((h) => h.filter((x) => x !== done));
    if (done.prev) applyLocal(done.group.id, done.kind, done.channel, done.prev);
    start(async () => {
      const r = await undoSent(data.eventId, done.group.id, done.kind, done.prev ?? { sent_at: null, sent_channel: null, reminded_at: null });
      toast(r.error ? { title: r.error, tone: "error" } : { title: `Desfeito: ${done.group.name} voltou para a fila` });
    });
  }

  function record(g: QueueGroup, channel: Channel) {
    const done: Done = { group: g, kind, channel, prev: { sent_at: g.sent_at, sent_channel: g.sent_channel, reminded_at: g.reminded_at } };
    setHistory((h) => [done, ...h]);
    setSkipped((s) => s.filter((id) => id !== g.id));
    applyLocal(g.id, kind, channel);
    start(async () => {
      const r = await markSent(data.eventId, g.id, channel, kind);
      if (r.error) {
        setHistory((h) => h.filter((x) => x !== done));
        applyLocal(g.id, kind, channel, done.prev ?? undefined);
        toast({ title: r.error, tone: "error" });
        return;
      }
      toast({
        title: kind === "convite" ? `Marcado como enviado: ${g.name}` : `Lembrete marcado: ${g.name}`,
        action: { label: "Desfazer", onClick: () => undo(done) },
      });
    });
  }

  function send(g: QueueGroup) {
    if (!g.phone || !g.link) return;
    // Abre já no clique (senão o navegador bloqueia a janela). No celular abre o app do WhatsApp.
    window.open(whatsappLink(g.phone, textFor(g)), "_blank", "noopener");
    record(g, "whatsapp_manual");
  }

  function newLink(g: QueueGroup) {
    start(async () => {
      const r = await regenerateInviteLink(data.eventId, g.id);
      if (r.error || !r.link) {
        toast({ title: r.error ?? "Não foi possível gerar o link.", tone: "error" });
        return;
      }
      setGroups((all) => all.map((x) => (x.id === g.id ? { ...x, link: r.link as string } : x)));
      toast({ title: `Novo link gerado para ${g.name}` });
    });
  }

  async function copyLink(g: QueueGroup, withMessage: boolean) {
    if (!g.link) return;
    try {
      await navigator.clipboard.writeText(withMessage ? textFor(g) : g.link);
    } catch {
      toast({ title: "Não foi possível copiar.", tone: "error" });
      return;
    }
    record(g, "copia");
  }

  // Enter = enviar e ir para o próximo (fora de campos de texto).
  const sendRef = useRef<() => void>(() => {});
  useEffect(() => {
    sendRef.current = () => {
      if (current) send(current);
    };
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Enter" || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, button, a, [contenteditable]")) return;
      e.preventDefault();
      sendRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sessionDone = history.filter((h) => h.kind === kind);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Enviados" value={`${stats.sent} de ${stats.total}`} icon={Send} />
        <StatCard label="Visualizados" value={stats.viewed} icon={Eye} />
        <StatCard label="Com gente pendente" value={stats.pendingGroups} icon={MessageCircle} detail="Convites enviados sem resposta de todos" />
        <StatCard label="Sem telefone" value={groups.filter((g) => !g.phone).length} icon={PhoneOff} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px] items-start">
        <div className="space-y-5 min-w-0">
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[var(--radius-btn)] border border-line bg-white p-0.5" role="tablist" aria-label="O que enviar">
                {(["convite", "lembrete"] as const).map((k) => (
                  <button
                    key={k}
                    role="tab"
                    type="button"
                    aria-selected={kind === k}
                    onClick={() => setKind(k)}
                    className={cn("min-h-10 px-3 rounded-[6px] text-sm font-medium", kind === k ? "bg-jk text-paper" : "text-ink-mute hover:text-jk")}
                  >
                    {k === "convite" ? "Convites" : "Lembretes"}
                  </button>
                ))}
              </div>
              <Select aria-label="Lado" value={side} onChange={(e) => setSide(e.target.value as Side | "")} className="w-auto min-w-36">
                <option value="">Todos os lados</option>
                {(Object.keys(SIDE_LABEL) as Side[]).map((s) => (
                  <option key={s} value={s}>
                    {SIDE_LABEL[s]}
                  </option>
                ))}
              </Select>
              <div className="relative flex-1 min-w-44">
                <Icon icon={Search} size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
                <Input aria-label="Buscar grupo" placeholder="Buscar grupo" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
              </div>
            </div>

            {current ? (
              <div className="mt-5">
                <p className="text-sm text-ink-mute" aria-live="polite">
                  {kind === "convite" ? "Próximo" : "Próximo lembrete"}:{" "}
                  <strong className="font-semibold text-ink">{current.name}</strong> — {position} de {universe.length}
                </p>
                <div className="mt-3 rounded-[10px] border border-line bg-paper-2/60 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="font-medium text-ink">{formatPhoneBR(current.phone)}</span>
                    <span className="text-ink-mute">
                      {current.people} {current.people === 1 ? "pessoa" : "pessoas"}
                      {kind === "lembrete" ? ` · ${current.pending} sem resposta` : ""}
                    </span>
                    {current.side ? <span className="text-ink-mute">{SIDE_LABEL[current.side]}</span> : null}
                    <StatusBadge kind="envio" status={current.send_status} />
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-ink-soft">{textFor(current)}</p>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <Button size="lg" onClick={() => send(current)} className="w-full">
                    <Icon icon={Send} size={18} /> Enviar pelo WhatsApp
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => copyLink(current, true)}>
                    <Icon icon={Copy} size={18} /> Copiar mensagem
                  </Button>
                  <Button size="lg" variant="ghost" onClick={() => setSkipped((s) => [...s.filter((id) => id !== current.id), current.id])} disabled={queue.length < 2}>
                    <Icon icon={SkipForward} size={18} /> Pular
                  </Button>
                </div>
                <p className="mt-2 hidden text-xs text-ink-mute md:block">
                  Dica: <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-sans">Enter</kbd> envia e vai para o próximo.
                </p>
              </div>
            ) : (
              <EmptyState title={kind === "convite" ? "Nenhum convite na fila" : "Nenhum lembrete na fila"}>
                {kind === "convite"
                  ? "Todos os convites com telefone já foram enviados. Para quem ainda não respondeu, use Lembretes."
                  : "Ninguém com resposta pendente entre os convites enviados."}
              </EmptyState>
            )}
          </Card>

          {sessionDone.length ? (
            <Card>
              <CardHeader title="Enviados agora" description="Clicou sem mandar? Desfaça e o grupo volta para a fila." />
              <ul className="divide-y divide-line border-t border-line">
                {sessionDone.map((h) => (
                  <li key={`${h.group.id}-${h.kind}`} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span className="flex min-w-0 items-center gap-2 text-sm">
                      <Icon icon={Check} size={16} className="text-ok shrink-0" />
                      <span className="truncate text-ink">{h.group.name}</span>
                      <span className="text-ink-mute shrink-0">{h.channel === "copia" ? "copiado" : "WhatsApp"}</span>
                    </span>
                    <Button variant="ghost" onClick={() => undo(h)}>
                      <Icon icon={Undo2} size={16} /> Desfazer
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {toFix.length ? (
            <Card>
              <CardHeader
                title={`Corrigir antes de enviar (${toFix.length})`}
                description="Sem telefone válido: corrija na lista de convidados ou copie o link. Sem link: gere um novo."
                actions={
                  <Link href={`/eventos/${data.eventId}/convidados`} className="text-sm font-medium text-jk underline underline-offset-2 shrink-0">
                    Abrir convidados
                  </Link>
                }
              />
              <ul className="divide-y divide-line border-t border-line">
                {toFix.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-ink">{g.name}</span>
                      <span className="block text-xs text-ink-mute">{!g.link ? "Link do convite indisponível" : "Sem telefone válido"}</span>
                    </span>
                    {g.link ? (
                      <Button variant="ghost" onClick={() => copyLink(g, false)}>
                        <Icon icon={Copy} size={16} /> Copiar link
                      </Button>
                    ) : (
                      <Button variant="ghost" onClick={() => newLink(g)}>
                        <Icon icon={RefreshCw} size={16} /> Gerar novo link
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <MessagesCard eventId={data.eventId} messages={messages} setMessages={setMessages} subject={data.emailSubject} kind={kind} />
          <EmailCard data={data} groups={groups} kind={kind} withEmail={stats.withEmail} />
        </div>
      </div>
    </div>
  );
}

function MessagesCard({
  eventId,
  messages,
  setMessages,
  subject: initialSubject,
  kind,
}: {
  eventId: string;
  messages: Record<MessageKind, string>;
  setMessages: (m: Record<MessageKind, string>) => void;
  subject: string;
  kind: MessageKind;
}) {
  const [subject, setSubject] = useState(initialSubject);
  const [pending, start] = useTransition();
  const toast = useToast();
  const ref = useRef<HTMLTextAreaElement>(null);
  const warnings = messageWarnings(messages[kind]);

  function insert(v: string) {
    const el = ref.current;
    const text = messages[kind];
    const pos = el ? el.selectionStart : text.length;
    setMessages({ ...messages, [kind]: text.slice(0, pos) + v + text.slice(el ? el.selectionEnd : pos) });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos + v.length, pos + v.length);
    });
  }

  return (
    <Card className="p-5 space-y-3">
      <h2 className="text-[15px] font-semibold text-ink">{kind === "convite" ? "Mensagem do convite" : "Mensagem do lembrete"}</h2>
      <Textarea
        ref={ref}
        id="envio-msg"
        aria-label={kind === "convite" ? "Mensagem do convite" : "Mensagem do lembrete"}
        rows={8}
        value={messages[kind]}
        onChange={(e) => setMessages({ ...messages, [kind]: e.target.value })}
      />
      <div className="flex flex-wrap gap-1.5" aria-label="Inserir variável">
        {MESSAGE_VARS.map((v) => (
          <button key={v} type="button" onClick={() => insert(v)} className="rounded-full border border-line bg-paper-2 px-2.5 py-1 text-xs font-medium text-jk hover:border-jk/40">
            {v}
          </button>
        ))}
      </div>
      {warnings.map((w) => (
        <p key={w} className="text-sm text-declined-text" role="alert">
          {w}
        </p>
      ))}
      {kind === "convite" ? (
        <Field label="Assunto do e-mail" htmlFor="envio-assunto">
          <Input id="envio-assunto" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
      ) : null}
      <div className="flex gap-2">
        <Button
          className="flex-1"
          loading={pending}
          onClick={() =>
            start(async () => {
              const r = await saveMessages(eventId, { convite: messages.convite, lembrete: messages.lembrete, email_subject: subject });
              toast(r.error ? { title: r.error, tone: "error" } : { title: "Mensagens salvas" });
            })
          }
        >
          Salvar mensagens
        </Button>
        <Button variant="ghost" onClick={() => setMessages({ ...messages, [kind]: DEFAULT_MESSAGES[kind] })}>
          Restaurar padrão
        </Button>
      </div>
    </Card>
  );
}

function EmailCard({ data, groups, kind, withEmail }: { data: SendQueueData; groups: QueueGroup[]; kind: MessageKind; withEmail: number }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const targets = groups.filter((g) => g.email && inMode(g, kind)).length;
  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <Icon icon={Mail} size={18} /> E-mail
      </h2>
      <p className="mt-1 text-sm text-ink-mute">
        {withEmail} {withEmail === 1 ? "grupo tem" : "grupos têm"} e-mail.{" "}
        {kind === "convite" ? `${targets} ainda sem convite.` : `${targets} com gente pendente.`}
      </p>
      {data.emailReady ? (
        <Button
          className="mt-3 w-full"
          variant="secondary"
          loading={pending}
          disabled={!targets}
          onClick={() => {
            if (!window.confirm(`Enviar ${kind === "convite" ? "o convite" : "o lembrete"} por e-mail para ${targets} ${targets === 1 ? "grupo" : "grupos"}?`)) return;
            start(async () => {
              const r = await sendEmails(data.eventId, kind);
              toast(
                r.error
                  ? { title: r.error, tone: "error" }
                  : { title: `${r.sent} e-mails enviados${r.failed ? `, ${r.failed} com erro` : ""}` },
              );
              if (r.sent) window.location.reload();
            });
          }}
        >
          Enviar {kind === "convite" ? "convites" : "lembretes"} por e-mail ({targets})
        </Button>
      ) : (
        <p className="mt-3 rounded-[8px] bg-paper-2 p-3 text-sm text-ink-soft">
          O envio por e-mail precisa de uma conta no Resend (gratuita até 3.000 e-mails/mês) e de um domínio verificado. Quando estiver pronto,
          configure <code className="text-xs">RESEND_API_KEY</code> e <code className="text-xs">EMAIL_FROM</code> na Vercel.
        </p>
      )}
    </Card>
  );
}
