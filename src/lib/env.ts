/**
 * Leitura das variáveis de ambiente com erro claro quando faltar alguma.
 * As NEXT_PUBLIC_* precisam ser acessadas literalmente para o Next embutir no cliente.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Variável de ambiente ausente: ${name}. Veja .env.example.`);
  }
  return value;
}

export const publicEnv = {
  get appUrl() {
    return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  },
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  },
  get supabasePublishableKey() {
    return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  },
};

/** Só no servidor. */
export const serverEnv = {
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
  },
  get tokenEncryptionKey() {
    return required("TOKEN_ENCRYPTION_KEY", process.env.TOKEN_ENCRYPTION_KEY);
  },
  get publicSessionSecret() {
    return required("PUBLIC_SESSION_SECRET", process.env.PUBLIC_SESSION_SECRET);
  },
  get ipHashSalt() {
    return required("IP_HASH_SALT", process.env.IP_HASH_SALT);
  },
};
