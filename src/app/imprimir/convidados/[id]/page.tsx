/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { getEvent } from "@/features/eventos/queries";
import { getGuestGroups } from "@/features/convidados/queries";
import { nameKey } from "@/features/convidados/parse";
import { AGE_LABEL } from "@/features/convidados/types";
import { requireProfile } from "@/lib/auth";
import { formatDateLong } from "@/lib/dates";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Lista de presença" };

/**
 * Lista de presença para a recepção: ordem alfabética, com o convite de cada um
 * e um quadradinho para marcar. Padrão: só confirmados (?todos=1 mostra todos).
 */
export default async function ImprimirConvidadosPage({ params, searchParams }: PageProps<"/imprimir/convidados/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const all = sp.todos === "1";
  await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const groups = await getGuestGroups(id);
  const people = groups
    .flatMap((g) => g.people.map((p) => ({ ...p, group: g.name })))
    .filter((p) => all || p.rsvp_status === "confirmado")
    .sort((a, b) => nameKey(a.name).localeCompare(nameKey(b.name)));
  const kids = people.filter((p) => p.age_range !== "adulto").length;

  return (
    <main className="mx-auto max-w-[800px] bg-white text-[12px] leading-snug text-ink p-8 print:p-0 print:max-w-none">
      <style>{`@page { size: A4; margin: 12mm; } @media print { body { background: #fff; } }`}</style>
      <div className="flex flex-wrap justify-end gap-2 mb-4 print:hidden">
        <Link href={all ? `/imprimir/convidados/${id}` : `/imprimir/convidados/${id}?todos=1`} className="inline-flex items-center min-h-11 px-4 rounded-[8px] border border-line text-sm">
          {all ? "Só confirmados" : "Incluir pendentes e recusados"}
        </Link>
        <PrintButton />
      </div>
      <header className="flex items-start justify-between border-b border-line pb-2 mb-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight">Lista de presença · {event.title}</h1>
          <p className="first-letter:uppercase">
            {formatDateLong(event.event_date)} · {people.length} pessoas{kids ? ` (${kids} crianças)` : ""}
            {all ? " · todos os convidados" : " · confirmados"}
          </p>
        </div>
        <img src="/brand/monograma-jk-verde.svg" alt="" className="h-10 w-auto" />
      </header>
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left text-ink-mute border-b border-line">
            <th className="w-7 py-1" aria-label="Chegou" />
            <th className="py-1 font-medium">Nome</th>
            <th className="py-1 font-medium">Convite</th>
            <th className="py-1 font-medium">Obs.</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.id} className={cn("border-b border-line/70 break-inside-avoid", p.rsvp_status !== "confirmado" && "text-ink-mute")}>
              <td className="py-1">
                <span className="inline-block size-3.5 border border-ink/60 rounded-[2px]" />
              </td>
              <td className="py-1 pr-2">
                {p.name}
                {p.age_range !== "adulto" ? <span className="text-ink-mute"> · {AGE_LABEL[p.age_range]}</span> : null}
                {all && p.rsvp_status !== "confirmado" ? <span> ({p.rsvp_status})</span> : null}
              </td>
              <td className="py-1 pr-2 text-ink-soft">{p.group !== p.name ? p.group : ""}</td>
              <td className="py-1 text-ink-soft">{p.notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!people.length ? <p className="py-6 text-center text-ink-mute">Ninguém confirmado ainda.</p> : null}
    </main>
  );
}
