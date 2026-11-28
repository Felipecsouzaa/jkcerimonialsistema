/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { getEvent } from "@/features/eventos/queries";
import { getRoteiroData } from "@/features/roteiro/queries";
import { requireProfile } from "@/lib/auth";
import { formatDateLong } from "@/lib/dates";
import { formatPhoneBR } from "@/lib/phone";
import { eventMinutes, firstStartOf, timeLabel } from "@/lib/schedule";

export const metadata: Metadata = { title: "Roteiro para imprimir" };

/**
 * Roteiro em uma página A4 (roteiro + contatos de cada fornecedor no dia).
 * "Salvar como PDF" na janela de impressão do navegador gera o PDF.
 */
export default async function ImprimirRoteiroPage({ params }: PageProps<"/imprimir/roteiro/[id]">) {
  const { id } = await params;
  await requireProfile(["admin", "equipe"]);
  const event = await getEvent(id);
  if (!event) notFound();
  const { items, suppliers, people } = await getRoteiroData(id);
  const first = firstStartOf(items.map((i) => i.starts_at));
  const ordered = [...items].sort((a, b) => eventMinutes(a.starts_at, first) - eventMinutes(b.starts_at, first) || a.sort - b.sort);
  const contracted = suppliers.filter((s) => s.status === "contratado");

  return (
    <main className="mx-auto max-w-[800px] bg-white text-[12.5px] leading-snug text-ink p-8 print:p-0 print:max-w-none">
      <style>{`@page { size: A4; margin: 14mm; } @media print { body { background: #fff; } }`}</style>
      <div className="flex justify-end mb-4 print:hidden">
        <PrintButton />
      </div>
      <header className="flex items-start justify-between border-b border-line pb-3 mb-4">
        <div>
          <h1 className="font-display text-[28px] leading-tight">{event.title}</h1>
          <p className="first-letter:uppercase">
            {formatDateLong(event.event_date)}
            {event.venue_name ? ` · ${event.venue_name}` : ""}
          </p>
          {event.venue_address ? <p className="text-ink-mute">{event.venue_address}</p> : null}
        </div>
        <img src="/brand/logo-jk-verde.svg" alt="JK Cerimonial" className="h-12 w-auto" />
      </header>

      <h2 className="text-[11px] font-semibold uppercase tracking-[.1em] text-forest-deep mb-1">Roteiro do dia</h2>
      <table className="w-full border-collapse mb-5">
        <tbody>
          {ordered.map((i) => {
            const names = suppliers.filter((s) => i.supplier_ids.includes(s.id)).map((s) => s.name);
            const staff = people.find((p) => p.id === i.staff_profile_id)?.name;
            return (
              <tr key={i.id} className="border-b border-line align-top break-inside-avoid">
                <td className="py-1.5 pr-3 w-[74px] font-semibold tabular whitespace-nowrap">
                  {timeLabel(i.starts_at)}
                  {i.ends_at ? <span className="block font-normal text-ink-mute">até {timeLabel(i.ends_at)}</span> : null}
                </td>
                <td className="py-1.5 pr-3">
                  <b>{i.title}</b>
                  {i.location ? <span className="text-ink-mute"> · {i.location}</span> : null}
                  {i.description ? <span className="block text-ink-soft">{i.description}</span> : null}
                </td>
                <td className="py-1.5 w-[220px] text-ink-soft">
                  {[staff ? `JK: ${staff}` : "", names.join(", ")].filter(Boolean).join(" · ")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {contracted.length ? (
        <>
          <h2 className="text-[11px] font-semibold uppercase tracking-[.1em] text-forest-deep mb-1">Fornecedores no dia</h2>
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-ink-mute border-b border-line">
                <th className="py-1 font-medium">Fornecedor</th>
                <th className="py-1 font-medium">Chegada</th>
                <th className="py-1 font-medium">Contato no dia</th>
              </tr>
            </thead>
            <tbody>
              {contracted.map((s) => (
                <tr key={s.id} className="border-b border-line">
                  <td className="py-1.5">
                    <b>{s.name}</b> <span className="text-ink-mute">{s.category}</span>
                  </td>
                  <td className="py-1.5 tabular">
                    {timeLabel(s.arrival_time)}
                    {s.departure_time ? ` – ${timeLabel(s.departure_time)}` : ""}
                  </td>
                  <td className="py-1.5 tabular">
                    {[s.day_contact_name, formatPhoneBR(s.day_contact_phone ?? s.whatsapp)].filter(Boolean).join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
      <p className="mt-6 text-[10px] text-ink-mute">JK Cerimonial & Assessoria · jkcerimonial.com.br</p>
    </main>
  );
}
