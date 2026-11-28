"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { deleteEvent } from "./actions";

/** Excluir evento: pede para digitar o nome, porque apaga convidados, tarefas e tudo do evento. */
export function DeleteEvent({ eventId, title }: { eventId: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const ok = typed.trim().toLowerCase() === title.trim().toLowerCase();

  return (
    <>
      <Button variant="danger" type="button" onClick={() => setOpen(true)}>
        <Icon icon={Trash2} size={18} /> Excluir evento
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Excluir evento"
        description="Isso apaga o evento e tudo o que está nele: convidados, confirmações, tarefas, roteiro e imagens. Não dá para desfazer."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={!ok}
              loading={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteEvent(eventId);
                  if (r?.error) toast({ title: r.error, tone: "error" });
                })
              }
            >
              Excluir de vez
            </Button>
          </>
        }
      >
        <Field label={`Para confirmar, digite: ${title}`} htmlFor="confirm-delete">
          <Input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
      </Modal>
    </>
  );
}
