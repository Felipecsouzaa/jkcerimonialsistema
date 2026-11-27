/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center text-center px-6">
      <img src="/brand/monograma-jk-verde.svg" alt="" width={48} height={46} className="opacity-30 mb-5" />
      <h1 className="font-display text-3xl font-medium">Sem conexão</h1>
      <p className="mt-2 max-w-sm text-ink-mute">
        Assim que a internet voltar, é só tocar em recarregar.
      </p>
    </main>
  );
}
