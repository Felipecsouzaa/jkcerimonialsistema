"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Check, ChevronLeft, MapPin, RotateCcw, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TIME_ZONE } from "@/lib/dates";
import { eventMinutes, firstStartOf, timeLabel } from "@/lib/schedule";
import { setDayItemDone } from "./actions";
import type { RoteiroItem, RoteiroSupplier } from "./queries";

/** Hora atual em São Luís, em minutos desde a meia-noite. */
function nowMinutes() {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  return Number(p.slice(0, 2)) * 60 + Number(p.slice(3, 5));
}

/** Modo dia D: bloco atual em destaque, o próximo com contagem regressiva, um toque para "realizado". */
export function DiaD({
  eventId,
  eventTitle,
  isToday,
  items,
  suppliers,
  people,
}: {
  eventId: string;
  eventTitle: string;
  isToday: boolean;
  items: RoteiroItem[];
  suppliers: RoteiroSupplier[];
  people: Array<{ id: string; name: string }>;
}) {
  const [now, setNow] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  useEffect(() => {
    const tick = () => setNow(nowMinutes());
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);

  const first = firstStartOf(items.map((i) => i.starts_at));
  const ordered = [...items].sort((a, b) => eventMinutes(a.starts_at, first) - eventMinutes(b.starts_at, first) || a.sort - b.sort);
  const currentIdx = ordered.findIndex((i) => !i.done_at);
  const current = currentIdx >= 0 ? ordered[currentIdx] : null;
  const next = currentIdx >= 0 ? ordered[currentIdx + 1] : null;
  const lastDone = [...ordered].reverse().find((i) => i.done_at);

  let countdown = "";
  if (next && isToday && now !== null) {
    const diff = eventMinutes(next.starts_at, first) - (now < 360 && first >= 600 ? now + 1440 : now);
    countdown = diff > 0 ? `em ${diff >= 60 ? `${Math.floor(diff / 60)}h${String(diff % 60).padStart(2, "0")}` : `${diff} min`}` : "agora";
  }

  const mark = (id: string, done: boolean) =>
    start(async () => {
      const r = await setDayItemDone(eventId, id, done);
      if (r.error) toast({ title: r.error, tone: "error" });
    });

  const chips = (ids: string[]) =>
    suppliers
      .filter((s) => ids.includes(s.id))
      .map((s) => (
        <span key={s.id} className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-white/15 text-sm">
          <CategoryIcon name={s.icon} size={15} /> {s.name}
        </span>
      ));

  return (
    <div className="max-w-xl mx-auto">
      <Link href={`/eventos/${eventId}/roteiro`} className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-jk mb-3 -ml-1 min-h-9">
        <Icon icon={ChevronLeft} size={18} /> Roteiro
      </Link>
      <p className="text-sm text-ink-mute">{eventTitle}</p>
      <h1 className="font-display text-[34px] leading-tight mb-4">Modo dia D</h1>

      {!items.length ? (
        <p className="text-ink-mute">O roteiro ainda não tem blocos.</p>
      ) : current ? (
        <>
          <section aria-live="polite" className="rounded-[16px] bg-jk text-paper p-5 shadow-[0_10px_30px_rgba(13,46,30,.25)]">
            <p className="text-sm uppercase tracking-[.1em] text-sage">Agora</p>
            <p className="mt-1 text-[44px] leading-none font-semibold tabular">{timeLabel(current.starts_at)}</p>
            <h2 className="mt-2 font-display text-[30px] leading-tight text-paper">{current.title}</h2>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sage text-[15px]">
              {current.location ? (
                <span className="inline-flex items-center gap-1">
                  <Icon icon={MapPin} size={16} /> {current.location}
                </span>
              ) : null}
              {current.staff_profile_id ? (
                <span className="inline-flex items-center gap-1">
                  <Icon icon={User} size={16} /> {people.find((p) => p.id === current.staff_profile_id)?.name}
                </span>
              ) : null}
            </div>
            {current.description ? <p className="mt-2 text-paper/90 whitespace-pre-line">{current.description}</p> : null}
            <div className="mt-3 flex flex-wrap gap-1.5">{chips(current.supplier_ids)}</div>
            <Button
              size="lg"
              variant="secondary"
              className="mt-5 w-full border-0"
              loading={pending}
              onClick={() => mark(current.id, true)}
            >
              <Icon icon={Check} size={20} /> Realizado
            </Button>
          </section>

          {next ? (
            <section className="mt-3 rounded-[16px] border border-line bg-white p-4">
              <p className="text-sm text-ink-mute">
                Próximo {countdown ? <b className="text-forest-deep tabular">{countdown}</b> : null}
              </p>
              <p className="mt-0.5 text-[17px] text-ink">
                <span className="font-semibold tabular">{timeLabel(next.starts_at)}</span> · {next.title}
              </p>
            </section>
          ) : (
            <p className="mt-3 text-sm text-ink-mute">Este é o último bloco do roteiro.</p>
          )}
        </>
      ) : (
        <section className="rounded-[16px] border border-ok/40 bg-ok-bg p-5 text-center">
          <p className="font-display text-[28px] text-ink">Roteiro concluído</p>
          <p className="text-ink-mute">Todos os blocos foram marcados como realizados.</p>
        </section>
      )}

      {lastDone ? (
        <Button variant="ghost" className="mt-3" disabled={pending} onClick={() => mark(lastDone.id, false)}>
          <Icon icon={RotateCcw} size={18} /> Desfazer “{lastDone.title}”
        </Button>
      ) : null}

      <ol className="mt-6 space-y-1">
        {ordered.map((i) => (
          <li key={i.id} className={cn("flex items-center gap-3 rounded-[8px] px-3 py-2", i.id === current?.id ? "bg-paper-2" : "", i.done_at && "text-ink-mute")}>
            <span className="w-14 tabular text-sm">{timeLabel(i.starts_at)}</span>
            <span className={cn("flex-1", i.done_at && "line-through")}>{i.title}</span>
            {i.done_at ? <Icon icon={Check} size={16} className="text-ok" aria-label="Realizado" /> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
