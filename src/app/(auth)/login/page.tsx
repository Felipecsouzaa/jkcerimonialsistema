import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/forms";
import { SupabaseMissing } from "@/components/supabase-missing";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <>
      <h1 className="font-display text-[32px] leading-tight font-medium mb-1">Entrar</h1>
      <p className="text-ink-mute mb-6">Acesse a agenda e os eventos da JK.</p>
      <SupabaseMissing />
      <LoginForm next={next} linkError={sp.erro === "link"} />
    </>
  );
}
