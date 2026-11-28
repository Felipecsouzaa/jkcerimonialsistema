import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ListChecks, Lock, MessageCircle, ShieldCheck, Store, Users } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Card, RsvpBar } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { getHostPlan, getHostPortal } from "@/features/anfitriao/queries";
import { formatDate, todayISO } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";

// O título-modelo do layout não vale para a página do mesmo nível: título completo aqui.
export const metadata: Metadata = { title: { absolute: "Área do anfitrião · JK Cerimonial" } };

export default async function HostHomePage({ params }: PageProps<"/a/[token]">) {
  const { token } = await params;
  const portal = await getHostPortal(token);
  if (!portal) return null;
  const plan = await getHostPlan(token);
  const base = `/a/${token}`;
  const c = portal.counts;
  const today = todayISO();
  const mine = plan.tasks.filter((t) => t.assignee_type === "cliente" && t.status !== "concluida").slice(0, 3);

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <p className="font-display text-[26px] leading-tight text-ink">Aqui você monta a sua lista de convidados.</p>
        <p className="mt-1 text-ink-soft">A JK cuida do resto: convites, confirmações e o grande dia.</p>
        {portal.locked ? (
          <p className="mt-3 flex items-center gap-2 rounded-[10px] bg-pending-bg px-3 py-2 text-sm text-pending-text">
            <Icon icon={Lock} size={16} /> A lista de convidados foi fechada. Você ainda acompanha as confirmações.
          </p>
        ) : null}
        <Link href={`${base}/convidados`} className={buttonClass("primary", "mt-4 w-full sm:w-auto")}>
          <Icon icon={Users} size={18} /> {c.people ? "Ver e editar a lista" : "Começar a lista"}
        </Link>
      </Card>

      <Card className="p-5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep">Confirmações</h2>
        <p className="mt-2 font-display text-[34px] leading-none text-ink tabular">
          {c.confirmed} <span className="text-[20px] text-ink-mute">de {c.people} convidados</span>
        </p>
        {c.people ? (
          <div className="mt-3">
            <RsvpBar confirmed={c.confirmed} pending={c.pending} declined={c.declined} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-mute">As confirmações aparecem aqui quando os convites forem enviados.</p>
        )}
        {portal.event.rsvp_deadline ? (
          <p className="mt-2 text-sm text-ink-mute">Prazo para confirmar: {formatDate(portal.event.rsvp_deadline)}</p>
        ) : null}
      </Card>

      {plan.tasks.length ? (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep">Suas próximas tarefas</h2>
            <Link href={`${base}/planejamento`} className="text-sm text-forest-deep hover:underline underline-offset-4 min-h-9 inline-flex items-center">
              Planejamento
            </Link>
          </div>
          {mine.length ? (
            <ul className="mt-2 divide-y divide-line">
              {mine.map((t) => (
                <li key={t.id}>
                  <Link href={`${base}/planejamento?tarefa=${t.id}`} className="flex items-center gap-3 py-2.5">
                    <Icon icon={ListChecks} className="text-forest shrink-0" />
                    <span className="flex-1">
                      <span className="block text-ink">{t.title}</span>
                      {t.due_date ? (
                        <span className={t.due_date < today ? "text-sm text-declined-text" : "text-sm text-ink-mute"}>
                          {t.due_date < today ? "Atrasada · " : "Até "}
                          {formatDate(t.due_date)}
                        </span>
                      ) : null}
                    </span>
                    <Icon icon={ChevronRight} size={18} className="text-ink-mute" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-mute">Nenhuma tarefa pendente com vocês agora. 💚</p>
          )}
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href={`${base}/fornecedores`} className="block">
          <Card className="p-4 flex items-center gap-3 h-full hover:border-jk/25">
            <Icon icon={Store} className="text-forest" />
            <span className="flex-1">
              <span className="block text-ink font-medium">Fornecedores</span>
              <span className="block text-sm text-ink-mute">Indicações da JK para vocês escolherem</span>
            </span>
            <Icon icon={ChevronRight} size={18} className="text-ink-mute" />
          </Card>
        </Link>
        {portal.jk.whatsapp ? (
          <a href={whatsappLink(portal.jk.whatsapp, `Olá, Jaciara! Aqui é da festa ${portal.event.title}.`)} target="_blank" rel="noopener noreferrer" className="block">
            <Card className="p-4 flex items-center gap-3 h-full hover:border-jk/25">
              <Icon icon={MessageCircle} className="text-forest" />
              <span className="flex-1">
                <span className="block text-ink font-medium">Falar com a JK</span>
                <span className="block text-sm text-ink-mute">WhatsApp da Jaciara</span>
              </span>
            </Card>
          </a>
        ) : null}
      </div>

      <section id="privacidade" className="rounded-[var(--radius-card)] border border-line bg-white p-5 scroll-mt-6">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Icon icon={ShieldCheck} className="text-forest" /> Seus dados e os dos convidados
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          Usamos nomes, telefones e observações dos convidados só para enviar os convites, receber as confirmações e organizar a
          recepção deste evento. Não pedimos CPF nem data de nascimento; para crianças, só a faixa de idade. Ninguém além da
          equipe da JK vê a lista. Telefones e e-mails são apagados até 90 dias depois do evento.
        </p>
      </section>
    </div>
  );
}
