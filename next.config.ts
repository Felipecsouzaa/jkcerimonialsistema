import type { NextConfig } from "next";

// Cache Components fica desligado: quase todas as telas dependem do usuário logado
// ou de um token, e o modelo dinâmico padrão é mais simples de manter.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Fontes lidas do disco pela imagem de prévia (Open Graph): garantir que vão para a Vercel.
  outputFileTracingIncludes: { "/**/*": ["./src/assets/fonts/**"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
    ];
    return [
      {
        // Tudo, menos o widget de RSVP (que define o próprio frame-ancestors por evento).
        source: "/((?!embed/).*)",
        headers: [...base, { key: "X-Frame-Options", value: "DENY" }],
      },
      { source: "/embed/:path*", headers: base },
    ];
  },
};

export default nextConfig;
