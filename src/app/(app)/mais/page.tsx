import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { SIDEBAR_ITEMS, BOTTOM_ITEMS, itemsFor } from "@/components/layout/nav-items";
import { signOut } from "@/features/auth/actions";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Mais" };

/** Celular: itens que não cabem na barra inferior + sair. */
export default async function MaisPage() {
  const profile = await requireProfile();
  const inBottom = new Set(BOTTOM_ITEMS.map((i) => i.href));
  const items = itemsFor(SIDEBAR_ITEMS, profile.role).filter((i) => !inBottom.has(i.href));

  return (
    <>
      <PageHeader title="Mais" description={profile.fullName} />
      {items.length ? (
        <Card className="divide-y divide-line mb-4">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between px-4 min-h-14 text-ink hover:bg-paper-2 first:rounded-t-[var(--radius-card)] last:rounded-b-[var(--radius-card)]"
            >
              {item.label}
              <Icon icon={ChevronRight} className="text-ink-mute" />
            </Link>
          ))}
        </Card>
      ) : null}
      <Card>
        <form action={signOut}>
          <button type="submit" className="flex w-full items-center gap-2 px-4 min-h-14 text-declined-text">
            <Icon icon={LogOut} /> Sair
          </button>
        </form>
      </Card>
    </>
  );
}
