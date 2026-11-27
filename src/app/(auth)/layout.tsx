/* eslint-disable @next/next/no-img-element */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-5 py-10 bg-paper">
      <img src="/brand/logo-jk-verde.svg" alt="JK Cerimonial & Assessoria" className="h-16 w-auto mb-8" />
      <div className="w-full max-w-[400px] bg-white border border-line rounded-[var(--radius-card)] p-6 sm:p-8">
        {children}
      </div>
      <p className="mt-6 text-xs text-ink-mute">JK Gestão · uso interno da JK Cerimonial</p>
    </main>
  );
}
