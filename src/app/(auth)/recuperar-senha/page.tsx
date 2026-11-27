import type { Metadata } from "next";
import { ResetRequestForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecoverPage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-tight font-medium mb-1">Esqueci minha senha</h1>
      <p className="text-ink-mute mb-6">Informe o e-mail que você usa para entrar.</p>
      <ResetRequestForm />
    </>
  );
}
