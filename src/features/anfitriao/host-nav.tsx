"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, ListChecks, Store, Users, type LucideIcon } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

const ITEMS: Array<{ path: string; label: string; icon: LucideIcon }> = [
  { path: "", label: "Início", icon: House },
  { path: "/convidados", label: "Convidados", icon: Users },
  { path: "/planejamento", label: "Planejamento", icon: ListChecks },
  { path: "/fornecedores", label: "Fornecedores", icon: Store },
];

/** Abas da área do anfitrião: em cima no computador, barra inferior no celular. */
export function HostNav({ base }: { base: string }) {
  const pathname = usePathname();
  const active = (p: string) => (p ? pathname.startsWith(base + p) : pathname === base);
  return (
    <>
      <nav aria-label="Seções" className="hidden md:flex gap-1 border-b border-line mb-6">
        {ITEMS.map((i) => (
          <Link
            key={i.path}
            href={base + i.path}
            aria-current={active(i.path) ? "page" : undefined}
            className={cn(
              "relative inline-flex items-center gap-2 min-h-11 px-3 text-[15px] transition-colors",
              "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full",
              active(i.path) ? "text-jk font-medium after:bg-jk" : "text-ink-mute hover:text-jk",
            )}
          >
            <Icon icon={i.icon} size={18} /> {i.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Seções" className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line safe-bottom">
        <ul className="flex">
          {ITEMS.map((i) => (
            <li key={i.path} className="flex-1">
              <Link
                href={base + i.path}
                aria-current={active(i.path) ? "page" : undefined}
                className={cn("flex flex-col items-center justify-center gap-0.5 h-16 text-[11.5px] font-medium", active(i.path) ? "text-jk" : "text-ink-mute")}
              >
                <Icon icon={i.icon} size={22} className={active(i.path) ? "text-forest" : undefined} />
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
