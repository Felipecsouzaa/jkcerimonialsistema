"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Globe,
  House,
  LogOut,
  Mail,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth";
import { signOut } from "@/features/auth/actions";
import { BOTTOM_ITEMS, SIDEBAR_ITEMS, isActive, itemsFor, type NavIcon } from "./nav-items";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  calendar: CalendarDays,
  sparkles: Sparkles,
  mail: Mail,
  store: Store,
  users: Users,
  settings: Settings,
  menu: Menu,
  globe: Globe,
};

const ROLE_LABEL: Record<Role, string> = { admin: "Administradora", equipe: "Equipe", parceiro: "Parceiro de sites" };

/** Barra lateral em verde-pinho (desktop). */
export function Sidebar({ role, name }: { role: Role; name: string }) {
  const pathname = usePathname();
  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col bg-pine text-sage z-30">
      <Link href="/" className="flex items-center gap-3 px-6 h-20 shrink-0" aria-label="JK Gestão — início">
        <img src="/brand/monograma-jk-branco.svg" alt="" className="h-9 w-auto" />
        <span className="text-paper text-[15px] font-medium tracking-wide">JK Gestão</span>
      </Link>
      <nav aria-label="Principal" className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
        {itemsFor(SIDEBAR_ITEMS, role).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 px-3 min-h-11 rounded-[var(--radius-btn)] text-[14.5px] transition-colors duration-150",
                active ? "bg-pine-panel text-paper" : "text-sage hover:bg-pine-panel/60 hover:text-paper",
              )}
            >
              <Icon icon={ICONS[item.icon]} className={active ? "text-sage" : "opacity-80"} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-4 py-4">
        <p className="text-paper text-sm font-medium truncate">{name}</p>
        <p className="text-xs text-sage/80 mb-3">{ROLE_LABEL[role]}</p>
        <form action={signOut}>
          <button
            type="submit"
            className="flex items-center gap-2 text-sm text-sage hover:text-paper min-h-11 transition-colors"
          >
            <Icon icon={LogOut} size={18} /> Sair
          </button>
        </form>
      </div>
    </aside>
  );
}

/** Barra inferior com 4 ícones (celular). */
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line safe-bottom"
    >
      <ul className="flex">
        {itemsFor(BOTTOM_ITEMS, role).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 h-16 text-[11.5px] font-medium transition-colors",
                  active ? "text-jk" : "text-ink-mute",
                )}
              >
                <Icon icon={ICONS[item.icon]} size={22} className={active ? "text-forest" : undefined} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Botão flutuante "+ Novo evento" (celular, só admin). */
export function NewEventFab() {
  const pathname = usePathname();
  if (pathname.startsWith("/eventos/novo")) return null;
  return (
    <Link
      href="/eventos/novo"
      className="md:hidden fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 inline-flex items-center gap-2 h-12 pl-4 pr-5 rounded-full bg-jk text-paper text-sm font-medium shadow-[0_6px_20px_rgba(13,46,30,.28)] active:scale-[.98] transition"
    >
      <Icon icon={Plus} size={20} /> Novo evento
    </Link>
  );
}
