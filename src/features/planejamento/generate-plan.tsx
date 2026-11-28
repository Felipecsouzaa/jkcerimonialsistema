"use client";

import { useState, useTransition } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { generatePlan } from "./actions";

export type TemplateOption = { id: string; name: string; items: number };

/** Pergunta "Criar planejamento a partir do modelo?" (ao contratar, ou na aba vazia). */
export function GeneratePlanModal({
  eventId,
  templates,
  open,
  onClose,
  onDone,
}: {
  eventId: string;
  templates: TemplateOption[];
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Criar o planejamento?"
      description="As tarefas do modelo entram com prazos calculados a partir da data do evento. Depois você ajusta, apaga e acrescenta."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Agora não
          </Button>
          <Button
            disabled={!templateId}
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await generatePlan(eventId, templateId);
                if (r.error) toast({ title: r.error, tone: "error" });
                else {
                  toast({ title: `Planejamento criado com ${r.count} tarefas` });
                  onClose();
                  onDone?.();
                }
              })
            }
          >
            <Icon icon={ListChecks} size={18} /> Criar planejamento
          </Button>
        </>
      }
    >
      {templates.length ? (
        <Field label="Modelo" htmlFor="modelo-plano" hint="O serviço contratado do evento define quais tarefas entram.">
          <Select id="modelo-plano" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.items} tarefas no modelo)
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <p className="text-sm text-ink-mute">Nenhum modelo cadastrado. Crie em Configurações → Modelos de planejamento.</p>
      )}
    </Modal>
  );
}

export function GeneratePlanButton({ eventId, templates }: { eventId: string; templates: TemplateOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon icon={ListChecks} size={18} /> Criar a partir do modelo
      </Button>
      <GeneratePlanModal eventId={eventId} templates={templates} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
