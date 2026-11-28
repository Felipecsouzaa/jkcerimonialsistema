"use client";

import { useState, useTransition } from "react";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { GeneratePlanModal, type TemplateOption } from "@/features/planejamento/generate-plan";
import { EVENT_STATUS_LABEL } from "@/lib/labels";
import type { EventStatus } from "@/types/db";
import { setEventStatus } from "./actions";

/** Troca rápida do status do evento (admin). Ao marcar "contratado", oferece criar o planejamento. */
export function StatusSelect({
  eventId,
  status,
  hasPlan,
  templates,
}: {
  eventId: string;
  status: EventStatus;
  hasPlan: boolean;
  templates: TemplateOption[];
}) {
  const [pending, start] = useTransition();
  const [offerPlan, setOfferPlan] = useState(false);
  const toast = useToast();
  return (
    <div>
      <label htmlFor="status-rapido" className="block text-sm font-medium text-ink mb-1.5">
        Status do evento
      </label>
      <Select
        id="status-rapido"
        defaultValue={status}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as EventStatus;
          start(async () => {
            const r = await setEventStatus(eventId, next);
            if (r.error) {
              toast({ title: r.error, tone: "error" });
              return;
            }
            toast({ title: `Status: ${EVENT_STATUS_LABEL[next]}` });
            if (next === "contratado" && !hasPlan && templates.length) setOfferPlan(true);
          });
        }}
      >
        {Object.entries(EVENT_STATUS_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <GeneratePlanModal eventId={eventId} templates={templates} open={offerPlan} onClose={() => setOfferPlan(false)} />
    </div>
  );
}
