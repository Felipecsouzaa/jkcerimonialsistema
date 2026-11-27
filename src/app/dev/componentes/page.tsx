import type { Metadata } from "next";
import { Mail, Plus, Send, Trash2, Users, UserCheck, Hourglass, Baby } from "lucide-react";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Badge, STATUS, StatusBadge, type StatusKind } from "@/components/ui/badge";
import {
  Avatar,
  Card,
  CardHeader,
  EmptyState,
  Progress,
  RsvpBar,
  Skeleton,
  SkeletonCard,
  StatCard,
} from "@/components/ui/card";
import { Checkbox, DateInput, Field, Input, Select, Switch, Textarea, TimeInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneInput } from "@/components/ui/phone-input";
import { GuestTableDemo, OverlaysDemo, TabsDemo } from "./demos";

export const metadata: Metadata = { title: "Kit de componentes" };

const KIND_LABEL: Record<StatusKind, string> = {
  evento: "Evento",
  rsvp: "Confirmação (RSVP)",
  envio: "Envio do convite",
  tarefa: "Tarefa do planejamento",
  fornecedor: "Fornecedor no evento",
};

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="mb-12" aria-labelledby={`s-${title}`}>
      <h2 id={`s-${title}`} className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep">
        {title}
      </h2>
      {description ? <p className="text-sm text-ink-mute mt-1">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Etapa 2: vitrine de todos os componentes da interface (o login é exigido no layout de /dev). */
export default function ComponentesPage() {
  return (
    <>
      <PageHeader
        title="Kit de componentes"
        description="Peças da interface do JK Gestão. Tudo o que aparece no sistema sai daqui."
      />

      <Section title="Tipografia" description="Cormorant Garamond só em títulos de página, nome do evento e convite.">
        <Card className="p-5 space-y-3">
          <p className="font-display text-[40px] leading-tight text-ink font-medium">Mariana & Pedro</p>
          <p className="font-display text-2xl text-ink">Título de seção em Cormorant</p>
          <p className="text-[15px]">
            Corpo em Montserrat 15 px. Números com algarismos tabulares:{" "}
            <span className="tabular font-semibold text-ink">142 de 180</span>.
          </p>
          <p className="text-sm text-ink-mute">Legenda e texto secundário (contraste AA sobre o papel).</p>
        </Card>
      </Section>

      <Section title="Botões" description="Principal sólido #0D2E1E, 44 px de altura, raio 8 px. Sem brilho animado.">
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <Icon icon={Plus} /> Novo evento
          </Button>
          <Button variant="secondary">Cancelar</Button>
          <Button variant="ghost">Ver todos</Button>
          <Button variant="danger">
            <Icon icon={Trash2} /> Excluir
          </Button>
          <Button loading>Salvando…</Button>
          <Button disabled>Desativado</Button>
          <IconButton label="Enviar por e-mail">
            <Icon icon={Mail} />
          </IconButton>
          <ButtonLink href="/inicio" variant="secondary">
            Link com cara de botão
          </ButtonLink>
        </div>
        <div className="mt-4 max-w-sm">
          <Button size="lg" className="w-full">
            <Icon icon={Send} /> Enviar e ir para o próximo
          </Button>
          <p className="text-xs text-ink-mute mt-1.5">Tamanho grande: ações principais no celular (envio, check-in).</p>
        </div>
      </Section>

      <Section title="Campos" description="Rótulo sempre visível, ajuda abaixo, erro em terracota com texto.">
        <Card className="p-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Nome do evento" htmlFor="c-nome" hint="Ex.: Mariana & Pedro, Os 15 anos de Sofia">
              <Input id="c-nome" defaultValue="Mariana & Pedro" />
            </Field>
            <Field label="E-mail" htmlFor="c-email" error="Informe um e-mail válido.">
              <Input id="c-email" type="email" defaultValue="mariana@" aria-invalid="true" aria-describedby="c-email-erro" />
            </Field>
            <Field label="WhatsApp" htmlFor="c-tel" hint="Formata enquanto digita; salvo como +55DDDNÚMERO.">
              <PhoneInput id="c-tel" defaultValue="98988887777" />
            </Field>
            <Field label="Tipo de evento" htmlFor="c-tipo">
              <Select id="c-tipo" defaultValue="casamento">
                <option value="casamento">Casamento</option>
                <option value="15_anos">15 anos</option>
                <option value="1_ano">1 ano</option>
                <option value="aniversario">Aniversário</option>
                <option value="corporativo">Corporativo</option>
                <option value="outro">Outro</option>
              </Select>
            </Field>
            <Field label="Data" htmlFor="c-data" hint="O navegador mostra dd/mm/aaaa.">
              <DateInput id="c-data" defaultValue="2027-03-20" />
            </Field>
            <Field label="Hora de início" htmlFor="c-hora">
              <TimeInput id="c-hora" defaultValue="18:30" />
            </Field>
            <Field label="Observações" htmlFor="c-obs" optional>
              <Textarea id="c-obs" placeholder="Restrição alimentar, mobilidade…" />
            </Field>
            <Field label="Campo desativado" htmlFor="c-off">
              <Input id="c-off" defaultValue="Lista travada" disabled />
            </Field>
          </div>
          <div className="mt-5 grid gap-1 md:grid-cols-2 border-t border-line pt-4">
            <Checkbox id="c-chk" label="Visível ao cliente" hint="O anfitrião vê esta tarefa na jornada." defaultChecked />
            <Switch id="c-sw" label="Mostrar contagem regressiva" hint="No convite e no site do evento." defaultChecked />
          </div>
        </Card>
      </Section>

      <Section title="Badges de status" description="Sempre ícone + texto, nunca só a cor.">
        <Card className="divide-y divide-line">
          {(Object.keys(STATUS) as StatusKind[]).map((kind) => (
            <div key={kind} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-5 py-3.5">
              <p className="w-52 shrink-0 text-sm text-ink-mute">{KIND_LABEL[kind]}</p>
              <div className="flex flex-wrap gap-2">
                {Object.keys(STATUS[kind]).map((s) => (
                  <StatusBadge key={s} kind={kind} status={s} />
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-5 py-3.5">
            <p className="w-52 shrink-0 text-sm text-ink-mute">Outros</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral" icon={Users}>
                Família Souza · 4
              </Badge>
              <Badge tone="info">Parceiro preferencial</Badge>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Cards e números">
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-4">
          <StatCard label="Convidados" value={180} icon={Users} detail="54 grupos" />
          <StatCard label="Confirmados" value={112} icon={UserCheck} detail="62% do total" />
          <StatCard label="Pendentes" value={58} icon={Hourglass} detail="prazo em 12 dias" />
          <StatCard label="Crianças" value={14} icon={Baby} detail="6 de 0 a 5 anos" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader title="Confirmações" description="Mariana & Pedro" />
            <div className="px-5 pb-5">
              <RsvpBar confirmed={112} pending={58} declined={10} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Planejamento" description="Faltam 87 dias" />
            <div className="px-5 pb-5">
              <Progress value={64} label="Planejamento concluído" />
            </div>
          </Card>
          <Card className="p-5 flex items-center gap-3">
            <Avatar name="Jaciara Kananda" />
            <Avatar name="Mariana e Pedro" tone="client" />
            <div>
              <p className="text-ink font-medium">Avatares</p>
              <p className="text-sm text-ink-mute">JK (verde) e cliente (papel)</p>
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Tabela que vira cards" description="Diminua a janela (ou abra no celular) para ver a versão em cards.">
        <GuestTableDemo />
      </Section>

      <Section title="Abas">
        <TabsDemo />
      </Section>

      <Section title="Drawer, modal e toast">
        <OverlaysDemo />
      </Section>

      <Section title="Estado vazio">
        <Card>
          <EmptyState
            title="Nenhum convidado ainda"
            action={
              <Button>
                <Icon icon={Plus} /> Adicionar convidados
              </Button>
            }
          >
            Comece colando a lista, importando uma planilha ou enviando o link para os anfitriões.
          </EmptyState>
        </Card>
      </Section>

      <Section title="Carregando (skeleton)">
        <div className="grid gap-3 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <Card className="p-5 mt-3 space-y-3" aria-hidden="true">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      </Section>
    </>
  );
}
