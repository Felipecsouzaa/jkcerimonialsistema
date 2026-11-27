import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Rotas que não exigem login (públicas por token, autenticação e arquivos). */
const PUBLIC_PREFIXES = [
  "/login",
  "/recuperar-senha",
  "/auth/",
  "/a/", // anfitrião
  "/c/", // convite
  "/e/", // site do evento
  "/r/", // confirmação do site personalizado
  "/f/", // fornecedor
  "/embed/",
  "/docs/",
  "/privacidade",
  "/api/public/",
  "/offline",
];

function isPublic(pathname: string) {
  // Kit de componentes: livre só no computador (npm run dev).
  if (process.env.NODE_ENV !== "production" && pathname.startsWith("/dev/")) return true;
  return PUBLIC_PREFIXES.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p));
}

/**
 * Renova a sessão do Supabase a cada requisição e manda para /login quem
 * não estiver logado na área administrativa. A autorização de verdade
 * acontece no servidor (requireProfile) e no RLS; isto é só a checagem otimista.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return response; // sem Supabase configurado: as telas mostram o aviso
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });

  // Não coloque código entre createServerClient e getClaims: é o que renova a sessão.
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  if (!loggedIn && !isPublic(pathname)) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(to);
  }
  if (loggedIn && pathname === "/login") {
    const to = request.nextUrl.clone();
    to.pathname = "/inicio";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto arquivos estáticos, imagens e o service worker.
    "/((?!_next/static|_next/image|brand/|sw.js|manifest.webmanifest|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|js|css|txt)$).*)",
  ],
};
