"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { requestPasswordReset, signIn, updatePassword, type FormState } from "./actions";

function FormError({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="rounded-[var(--radius-btn)] bg-declined-bg text-declined-text text-sm px-3.5 py-2.5">
      {state.error}
    </p>
  );
}

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState(
    signIn,
    linkError ? { error: "O link expirou ou já foi usado. Peça um novo." } : {},
  );
  return (
    <form action={action} className="space-y-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <FormError state={state} />
      <Field label="E-mail" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          aria-invalid={Boolean(state.error) || undefined}
        />
      </Field>
      <Field label="Senha" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/recuperar-senha" className="text-forest-deep underline-offset-4 hover:underline">
          Esqueci minha senha
        </Link>
      </p>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {});
  if (state.ok) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-[var(--radius-btn)] bg-ok-bg text-forest-deep text-sm px-3.5 py-3">
          {state.ok}
        </p>
        <Link href="/login" className="block text-center text-sm text-forest-deep hover:underline underline-offset-4">
          Voltar para o login
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError state={state} />
      <Field label="E-mail" htmlFor="email" hint="Enviaremos um link para você criar uma nova senha.">
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Enviando…" : "Enviar link"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="text-forest-deep underline-offset-4 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError state={state} />
      <Field label="Nova senha" htmlFor="password" hint="Pelo menos 8 caracteres.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Repita a senha" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Salvando…" : "Salvar senha"}
      </Button>
    </form>
  );
}
