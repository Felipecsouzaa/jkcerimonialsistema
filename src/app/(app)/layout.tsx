import { BottomNav, NewEventFab, Sidebar } from "@/components/layout/app-nav";
import { requireProfile } from "@/lib/auth";

/** Área logada: barra lateral no desktop, barra inferior + botão flutuante no celular. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const profile = await requireProfile();
  return (
    <div className="min-h-dvh">
      <Sidebar role={profile.role} name={profile.fullName} />
      <main className="md:pl-60">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 md:px-10 pt-6 md:pt-10 pb-32 md:pb-16">{children}</div>
      </main>
      <BottomNav role={profile.role} />
      {profile.role === "admin" ? <NewEventFab /> : null}
    </div>
  );
}
