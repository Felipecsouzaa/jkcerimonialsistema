"use client";

import { useState } from "react";
import { CalendarDays, MapPin, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Drawer, Modal } from "@/components/ui/dialog";
import { Field, Input, Textarea, DateInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

type Guest = { id: string; group: string; people: number; side: string; rsvp: string; send: string };

const GUESTS: Guest[] = [
  { id: "1", group: "Família Souza", people: 4, side: "Noiva", rsvp: "confirmado", send: "visualizado" },
  { id: "2", group: "Tia Rosa e Carlos", people: 2, side: "Noivo", rsvp: "pendente", send: "enviado" },
  { id: "3", group: "Amigos da faculdade", people: 6, side: "Noiva", rsvp: "pendente", send: "nao_enviado" },
  { id: "4", group: "Família Lima", people: 3, side: "Noivo", rsvp: "recusado", send: "visualizado" },
];

const COLUMNS: Column<Guest>[] = [
  { key: "group", header: "Grupo", mobile: "title", cell: (g) => <span className="text-ink font-medium">{g.group}</span> },
  { key: "people", header: "Pessoas", numeric: true, cell: (g) => g.people },
  { key: "side", header: "Lado", cell: (g) => g.side },
  { key: "send", header: "Envio", cell: (g) => <StatusBadge kind="envio" status={g.send} /> },
  { key: "rsvp", header: "Presença", cell: (g) => <StatusBadge kind="rsvp" status={g.rsvp} /> },
];

export function GuestTableDemo() {
  return <DataTable rows={GUESTS} columns={COLUMNS} rowKey={(g) => g.id} caption="Convidados de exemplo" />;
}

export function TabsDemo() {
  return (
    <Card className="p-5">
      <Tabs
        label="Abas do evento (exemplo)"
        items={[
          { id: "resumo", label: "Resumo", content: <p>Dados, anfitriões, equipe, status e números do evento.</p> },
          { id: "convidados", label: "Convidados", count: 180, content: <p>Lista, grupos, importar e filtros.</p> },
          { id: "planejamento", label: "Planejamento", content: <p>Jornada, quadro e calendário.</p> },
          { id: "roteiro", label: "Roteiro do dia", content: <p>Cronograma do grande dia com fornecedores.</p> },
          { id: "fornecedores", label: "Fornecedores", count: 4, content: <p>Grade por categoria e indicações.</p> },
          { id: "envio", label: "Envio", content: <p>Fila do WhatsApp, um a um.</p> },
        ]}
      />
      <p className="text-xs text-ink-mute mt-4">
        No teclado: setas trocam de aba. No celular, a barra rola para o lado.
      </p>
    </Card>
  );
}

export function OverlaysDemo() {
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState(false);
  const toast = useToast();

  return (
    <Card className="p-5">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => setDrawer(true)}>
          Abrir drawer (resumo do evento)
        </Button>
        <Button variant="secondary" onClick={() => setModal(true)}>
          Abrir modal (pedido de mudança)
        </Button>
        <Button variant="secondary" onClick={() => toast({ title: "Convidado salvo" })}>
          Toast de sucesso
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast({
              title: "Marcado como enviado",
              description: "Família Souza",
              tone: "info",
              action: { label: "Desfazer", onClick: () => toast({ title: "Envio desfeito", tone: "info" }) },
            })
          }
        >
          Toast com desfazer
        </Button>
        <Button
          variant="secondary"
          onClick={() => toast({ title: "Telefone inválido", description: "Corrija antes de enviar.", tone: "error" })}
        >
          Toast de erro
        </Button>
      </div>
      <p className="text-xs text-ink-mute mt-3">Esc ou clique fora fecham. No celular, os dois sobem de baixo.</p>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        title="Mariana & Pedro"
        description="Casamento · em planejamento"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawer(false)}>
              Fechar
            </Button>
            <Button onClick={() => setDrawer(false)}>Abrir evento</Button>
          </>
        }
      >
        <div className="space-y-4">
          <StatusBadge kind="evento" status="em_planejamento" />
          <p className="flex items-center gap-2">
            <Icon icon={CalendarDays} className="text-forest" /> sábado, 20 de março de 2027 · 18h30
          </p>
          <p className="flex items-center gap-2">
            <Icon icon={MapPin} className="text-forest" /> Espaço Villa Reale, Calhau
          </p>
          <p className="flex items-center gap-2">
            <Icon icon={MessageCircle} className="text-forest" /> 112 confirmados de 180
          </p>
          <p className="text-sm text-ink-mute">
            O drawer abre o resumo sem sair da agenda. Na Etapa 3 ele mostra dados reais.
          </p>
        </div>
      </Drawer>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Sugerir nova data"
        description="Tarefa: Escolher fotógrafo"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setModal(false);
                toast({ title: "Pedido enviado para a Jaciara" });
              }}
            >
              Enviar pedido
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nova data" htmlFor="m-data">
            <DateInput id="m-data" defaultValue="2026-12-15" />
          </Field>
          <Field label="Motivo" htmlFor="m-motivo" optional>
            <Textarea id="m-motivo" placeholder="Conte para a Jaciara o porquê" />
          </Field>
          <Field label="Seu nome" htmlFor="m-nome">
            <Input id="m-nome" defaultValue="Mariana" />
          </Field>
        </div>
      </Modal>
    </Card>
  );
}
