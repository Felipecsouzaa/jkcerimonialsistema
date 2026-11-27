/** Aviso de desenvolvimento quando o .env.local ainda não tem o Supabase. */
export function SupabaseMissing() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  return (
    <p role="status" className="mb-5 rounded-[var(--radius-btn)] bg-pending-bg text-pending-text text-sm px-3.5 py-2.5">
      Supabase não configurado. No computador: preencha o <code>.env.local</code>. Na Vercel: cadastre as
      variáveis em Settings → Environment Variables e publique de novo.
    </p>
  );
}
