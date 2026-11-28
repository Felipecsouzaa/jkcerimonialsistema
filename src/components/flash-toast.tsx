"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/toast";

/**
 * Mostra um aviso a partir de ?param=1 na URL (ex.: depois de salvar e redirecionar)
 * e limpa o parâmetro para o aviso não voltar ao recarregar.
 */
export function FlashToast({ messages }: { messages: Record<string, string> }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    const key = Object.keys(messages).find((k) => params.get(k));
    if (!key) return;
    shown.current = true;
    toast({ title: messages[key] });
    // Veio de um formulário longo: volta ao topo para mostrar o resultado.
    window.scrollTo({ top: 0 });
    const next = new URLSearchParams(params);
    next.delete(key);
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [params, pathname, router, toast, messages]);

  return null;
}
