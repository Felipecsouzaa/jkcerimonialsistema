"use client";

import { useTransition } from "react";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { EVENT_STATUS_LABEL } from "@/lib/labels";
import type { EventStatus } from "@/types/db";
import { setEventStatus } from "./actions";

/** Troca rápida do status do evento (admin). */
export function StatusSelect({ eventId, status }: { eventId: string; status: EventStatus }) {
  const [pending, start] = useTransition();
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
          const next = e.target.value;
          start(async () => {
            const r = await setEventStatus(eventId, next);
            toast(
              r.error
                ? { title: r.error, tone: "error" }
                : { title: `Status: ${EVENT_STATUS_LABEL[next as EventStatus]}` },
            );
          });
        }}
      >
        {Object.entries(EVENT_STATUS_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
    </div>
  );
}
