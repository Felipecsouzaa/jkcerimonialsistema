/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { HostNav } from "@/features/anfitriao/host-nav";
import { getHostPortal } from "@/features/anfitriao/queries";
import { daysUntil, formatDateLong } from "@/lib/dates";
import { publicImageUrl } from "@/lib/storage";

export const metadata: Metadata = {
  title: { default: "Área do anfitrião", template: "%s · JK Cerimonial" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** "Mariana & Pedro"; com 3 ou mais: "Ana, Beto & Caio". */
function hostNames(names: string[]) {
  const first = names.map((n) => n.split(" ")[0]);
  return first.length > 1 ? `${first.slice(0, -1).join(", ")} & ${first.at(-1)}` : (first[0] ?? "");
}

export default async function HostLayout({ children, params }: LayoutProps<"/a/[token]">) {
  const { token } = await params;
  const portal = await getHostPortal(token);

  if (!portal) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center text-center px-6">
        <img src="/brand/monograma-jk-verde.svg" alt="" width={48} height={46} className="opacity-30 mb-5" />
        <h1 className="font-display text-3xl">Link indisponível</h1>
        <p className="mt-2 max-w-sm text-ink-mute">Este link não é mais válido. Peça um novo para a JK Cerimonial.</p>
      </main>
    );
  }

  const { event } = portal;
  const cover = publicImageUrl(event.cover);
  const days = daysUntil(event.date);
  const base = `/a/${token}`;

  return (
    <div className="min-h-dvh bg-paper pb-24 md:pb-10">
      <header className="relative">
        <div className="relative h-52 sm:h-64 md:h-72 overflow-hidden bg-pine">
          {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-pine/85 via-pine/35 to-pine/10" />
          <img src="/brand/monograma-jk-branco.svg" alt="JK Cerimonial" className="absolute left-5 top-5 h-9 w-auto opacity-90" />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-5 pb-5 text-paper">
            <p className="font-display text-[38px] sm:text-[46px] leading-[1.05]">Olá, {hostNames(portal.hosts) || event.title}</p>
            <p className="mt-1 text-sage first-letter:uppercase">
              {event.title !== hostNames(portal.hosts) ? `${event.title} · ` : ""}
              {formatDateLong(event.date)}
              {days > 0 ? ` · faltam ${days} dias` : days === 0 ? " · é hoje!" : ""}
            </p>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 sm:px-5 pt-5">
        <HostNav base={base} />
        {children}
        <footer className="mt-12 flex flex-col items-center gap-2 text-xs text-ink-mute text-center">
          <a href={portal.jk.site ?? "https://www.jkcerimonial.com.br"} target="_blank" rel="noopener" className="inline-flex items-center gap-2 hover:text-jk">
            <img src="/brand/monograma-jk-verde.svg" alt="" className="h-5 w-auto opacity-70" />
            Cerimonial e assessoria: JK Cerimonial
          </a>
          <Link href={`${base}#privacidade`} className="underline underline-offset-4 hover:text-jk">
            Como usamos os dados
          </Link>
        </footer>
      </div>
    </div>
  );
}
