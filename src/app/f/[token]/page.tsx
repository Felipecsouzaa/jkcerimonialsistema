/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { CheckCircle2, Clock, MapPin, MessageCircle, Navigation } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatDateLong } from "@/lib/dates";
import { formatPhoneBR, whatsappLink } from "@/lib/phone";
import { timeLabel } from "@/lib/schedule";
import { createAnonClient } from "@/lib/supabase/anon";
import { isTokenShape } from "@/lib/tokens";

export const metadata: Metadata = {
  title: "Roteiro do fornecedor",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Portal = {
  supplier: string;
  event: {
    title: string;
    date: string;
    start_time: string | null;
    venue_name: string | null;
    venue_address: string | null;
    venue_map_url: string | null;
  };
  arrival_time: string | null;
  departure_time: string | null;
  notes: string | null;
  acknowledged_at: string | null;
  jk_contact: { name: string; phone: string | null } | null;
  blocks: Array<{ starts_at: string; ends_at: string | null; title: string; description: string | null; location: string | null }>;
};

async function load(token: string): Promise<Portal | null> {
  if (!isTokenShape(token)) return null;
  const { data } = await createAnonClient().rpc("supplier_portal", { p_token: token });
  return (data as Portal | null) ?? null;
}

/** Link do fornecedor: vê só os blocos dele, endereço, horário de chegada e o contato da JK. */
export default async function FornecedorPublicoPage({ params }: PageProps<"/f/[token]">) {
  const { token } = await params;
  const portal = await load(token);

  async function acknowledge() {
    "use server";
    if (!isTokenShape(token)) return;
    await createAnonClient().rpc("supplier_acknowledge", { p_token: token });
    revalidatePath(`/f/${token}`);
  }

  if (!portal) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center text-center px-6">
        <img src="/brand/monograma-jk-verde.svg" alt="" width={48} height={46} className="opacity-30 mb-5" />
        <h1 className="font-display text-3xl">Link indisponível</h1>
        <p className="mt-2 max-w-sm text-ink-mute">Este link não é mais válido. Peça um novo para a equipe da JK Cerimonial.</p>
      </main>
    );
  }

  const ev = portal.event;
  const mapHref = ev.venue_map_url ?? (ev.venue_address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue_address)}` : null);

  return (
    <main className="min-h-dvh bg-paper">
      <div className="mx-auto max-w-lg px-5 py-8">
        <img src="/brand/logo-jk-verde.svg" alt="JK Cerimonial & Assessoria" className="h-12 w-auto mb-6" />
        <p className="text-sm text-ink-mute">Olá, {portal.supplier}</p>
        <h1 className="font-display text-[34px] leading-tight text-ink">{ev.title}</h1>
        <p className="text-ink-soft first-letter:uppercase">{formatDateLong(ev.date)}</p>

        <section className="mt-5 rounded-[12px] bg-jk text-paper p-5">
          <p className="text-sm uppercase tracking-[.1em] text-sage">Sua chegada</p>
          <p className="mt-1 text-[40px] leading-none font-semibold tabular">{portal.arrival_time ? timeLabel(portal.arrival_time) : "A combinar"}</p>
          {portal.departure_time ? <p className="mt-1 text-sage">Saída prevista: {timeLabel(portal.departure_time)}</p> : null}
        </section>

        <section className="mt-4 rounded-[12px] border border-line bg-white p-5 space-y-3">
          {ev.venue_name || ev.venue_address ? (
            <p className="flex items-start gap-2.5">
              <Icon icon={MapPin} className="mt-0.5 text-forest shrink-0" />
              <span>
                <b className="text-ink font-medium">{ev.venue_name}</b>
                {ev.venue_address ? <span className="block text-ink-mute">{ev.venue_address}</span> : null}
              </span>
            </p>
          ) : null}
          {mapHref ? (
            <a href={mapHref} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "w-full")}>
              <Icon icon={Navigation} size={18} /> Como chegar
            </a>
          ) : null}
          {portal.jk_contact?.phone ? (
            <a href={whatsappLink(portal.jk_contact.phone)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "w-full")}>
              <Icon icon={MessageCircle} size={18} /> Falar com {portal.jk_contact.name.split(" ")[0]} da JK
            </a>
          ) : null}
          {portal.jk_contact?.phone ? (
            <p className="text-center text-sm text-ink-mute tabular">WhatsApp da JK: {formatPhoneBR(portal.jk_contact.phone)}</p>
          ) : null}
        </section>

        {portal.notes ? (
          <section className="mt-4 rounded-[12px] bg-pending-bg p-4 text-pending-text">
            <p className="text-sm font-semibold">Observações da JK</p>
            <p className="mt-1 whitespace-pre-line">{portal.notes}</p>
          </section>
        ) : null}

        <section className="mt-6">
          <h2 className="text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep mb-2">Seus momentos no roteiro</h2>
          {portal.blocks.length ? (
            <ol className="space-y-2">
              {portal.blocks.map((b, i) => (
                <li key={i} className="flex gap-3 rounded-[12px] border border-line bg-white p-4">
                  <span className="w-14 shrink-0 font-semibold text-ink tabular">{timeLabel(b.starts_at)}</span>
                  <span className="min-w-0">
                    <span className="block text-ink font-medium">{b.title}</span>
                    <span className="block text-sm text-ink-mute">
                      {[b.ends_at ? `até ${timeLabel(b.ends_at)}` : "", b.location ?? ""].filter(Boolean).join(" · ")}
                    </span>
                    {b.description ? <span className="block mt-1 text-sm text-ink-soft">{b.description}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-ink-mute flex items-center gap-2">
              <Icon icon={Clock} size={18} /> A JK ainda vai detalhar seus horários.
            </p>
          )}
        </section>

        <section className="mt-8">
          {portal.acknowledged_at ? (
            <p className="flex items-center justify-center gap-2 rounded-[12px] bg-ok-bg p-4 text-forest-deep font-medium" role="status">
              <Icon icon={CheckCircle2} /> Obrigado! A JK já sabe que você está ciente.
            </p>
          ) : (
            <form action={acknowledge}>
              <button type="submit" className={buttonClass("primary", "w-full", "lg")}>
                <Icon icon={CheckCircle2} size={20} /> Estou ciente
              </button>
              <p className="mt-2 text-center text-xs text-ink-mute">Toque para avisar a JK que você viu o roteiro.</p>
            </form>
          )}
        </section>

        <footer className="mt-10 flex items-center justify-center gap-2 text-xs text-ink-mute">
          <img src="/brand/monograma-jk-verde.svg" alt="" className="h-5 w-auto opacity-60" />
          Cerimonial e assessoria: JK Cerimonial
        </footer>
      </div>
    </main>
  );
}
