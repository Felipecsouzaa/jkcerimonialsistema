"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastTone = "ok" | "error" | "info";
type ToastInput = { title: string; description?: string; tone?: ToastTone; action?: { label: string; onClick: () => void } };
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

const ICON: Record<ToastTone, LucideIcon> = { ok: CircleCheck, error: CircleAlert, info: Info };
const ICON_COLOR: Record<ToastTone, string> = { ok: "text-sage", error: "text-[#F0A48F]", info: "text-sage" };

/** Avisos rápidos ("Convidado salvo", "Enviado — desfazer"). Somem sozinhos em 5 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (t: ToastInput) => {
      const id = nextId.current++;
      setItems((all) => [...all.slice(-2), { ...t, id }]);
      window.setTimeout(() => dismiss(id), t.action ? 8000 : 5000);
    },
    [dismiss],
  );

  const value = useMemo(() => toast, [toast]);

  // Os avisos ficam numa "popover" do navegador (camada do topo): assim aparecem
  // por cima até de um modal aberto. Reabrir a cada aviso novo a traz para a frente.
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current;
    if (!el || typeof el.showPopover !== "function") return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (items.length) el.showPopover();
  }, [items]);

  const last = items.at(-1);

  return (
    <ToastContext value={value}>
      {children}
      {/* Região sempre presente para o leitor de tela anunciar o aviso. */}
      <div aria-live="polite" className="sr-only">
        {last ? `${last.title}${last.description ? `. ${last.description}` : ""}` : ""}
      </div>
      <div
        ref={layer}
        popover="manual"
        className={cn(
          "m-0 p-0 border-0 bg-transparent overflow-visible w-auto h-auto",
          "fixed top-auto left-3 right-3 bottom-[calc(80px+env(safe-area-inset-bottom))]",
          "md:left-auto md:right-6 md:bottom-6 md:w-[380px]",
          "flex-col gap-2 pointer-events-none [&:popover-open]:flex",
        )}
      >
        {items.map((t) => {
          const tone = t.tone ?? "ok";
          const Ico = ICON[tone];
          return (
            <div
              key={t.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-[var(--radius-card)] bg-pine text-paper px-4 py-3",
                "shadow-[0_8px_30px_rgba(13,46,30,.28)] transition duration-200 starting:opacity-0 starting:translate-y-2",
              )}
            >
              <Ico size={20} strokeWidth={1.5} aria-hidden="true" className={cn("mt-0.5 shrink-0", ICON_COLOR[tone])} />
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-medium">{t.title}</p>
                {t.description ? <p className="text-sm text-sage/90 mt-0.5">{t.description}</p> : null}
              </div>
              {t.action ? (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    dismiss(t.id);
                  }}
                  className="shrink-0 min-h-9 px-2 -my-1 rounded-md text-sm font-semibold text-sage hover:text-paper underline-offset-4 hover:underline"
                >
                  {t.action.label}
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => dismiss(t.id)}
                className="shrink-0 -mr-1 -my-1 inline-flex size-9 items-center justify-center rounded-md text-sage/80 hover:text-paper"
              >
                <X size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa estar dentro de <ToastProvider>");
  return ctx;
}
