import { requireProfile } from "@/lib/auth";

/**
 * Páginas de desenvolvimento (kit de componentes).
 * No computador (npm run dev) abrem sem login; publicadas, exigem login da JK.
 */
export default async function DevLayout({ children }: LayoutProps<"/dev">) {
  if (process.env.NODE_ENV === "production") {
    await requireProfile(["admin", "equipe"]);
  }
  return (
    <main className="mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pt-6 md:pt-10 pb-24">
      <p className="mb-2 text-xs uppercase tracking-[.08em] text-ink-mute">JK Gestão · desenvolvimento</p>
      {children}
    </main>
  );
}
