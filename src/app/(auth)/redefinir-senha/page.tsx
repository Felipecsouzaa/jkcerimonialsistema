import type { Metadata } from "next";
import { NewPasswordForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Nova senha" };

/** Aberta pelo link do e-mail (recuperação ou convite), que já cria a sessão. */
export default function NewPasswordPage() {
  return (
    <>
      <h1 className="font-display text-[32px] leading-tight font-medium mb-1">Criar nova senha</h1>
      <p className="text-ink-mute mb-6">Escolha uma senha para entrar no JK Gestão.</p>
      <NewPasswordForm />
    </>
  );
}
