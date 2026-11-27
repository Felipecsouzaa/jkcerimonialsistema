import type { Role } from "@/lib/auth";

export type NavIcon =
  | "home"
  | "calendar"
  | "sparkles"
  | "mail"
  | "store"
  | "users"
  | "settings"
  | "menu"
  | "globe";

export type NavItem = { href: string; label: string; icon: NavIcon; roles: Role[] };

/** Itens da barra lateral (desktop). */
export const SIDEBAR_ITEMS: NavItem[] = [
  { href: "/inicio", label: "Início", icon: "home", roles: ["admin", "equipe"] },
  { href: "/agenda", label: "Agenda", icon: "calendar", roles: ["admin", "equipe"] },
  { href: "/eventos", label: "Eventos", icon: "sparkles", roles: ["admin", "equipe"] },
  { href: "/convites", label: "Convites", icon: "mail", roles: ["admin"] },
  { href: "/fornecedores", label: "Fornecedores", icon: "store", roles: ["admin", "equipe"] },
  { href: "/equipe", label: "Equipe", icon: "users", roles: ["admin"] },
  { href: "/configuracoes", label: "Configurações", icon: "settings", roles: ["admin"] },
  { href: "/parceiro", label: "Eventos", icon: "globe", roles: ["parceiro"] },
];

/** Barra inferior (celular): 4 ícones. O resto fica em "Mais". */
export const BOTTOM_ITEMS: NavItem[] = [
  { href: "/inicio", label: "Início", icon: "home", roles: ["admin", "equipe"] },
  { href: "/agenda", label: "Agenda", icon: "calendar", roles: ["admin", "equipe"] },
  { href: "/eventos", label: "Eventos", icon: "sparkles", roles: ["admin", "equipe"] },
  { href: "/parceiro", label: "Eventos", icon: "globe", roles: ["parceiro"] },
  { href: "/mais", label: "Mais", icon: "menu", roles: ["admin", "equipe", "parceiro"] },
];

export function itemsFor(items: NavItem[], role: Role) {
  return items.filter((i) => i.roles.includes(role));
}

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
