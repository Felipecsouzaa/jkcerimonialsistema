"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { recalcDueDates } from "./actions";

/** "A data do evento mudou. Recalcular os prazos das tarefas não concluídas?" */
export function RecalcPrompt({ eventId, openTasks }: { eventId: string; openTasks: number }) {
  const [open, setOpen] = useState(true);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();

  const close = () => {
    setOpen(false);
    router.replace(pathname, { scroll: false });
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="A data do evento mudou"
      description={`Recalcular os prazos das ${openTasks} tarefas não concluídas a partir da nova data? Tarefas com data mudada à mão ficam como estão.`}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Manter os prazos
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await recalcDueDates(eventId);
                toast(r.error ? { title: r.error, tone: "error" } : { title: `${r.count} prazos recalculados` });
                close();
              })
            }
          >
            Recalcular
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-mute">Exemplo: “Escolher fotógrafo — 240 dias antes” acompanha a nova data.</p>
    </Modal>
  );
}
