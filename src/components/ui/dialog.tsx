"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

/**
 * Modal e drawer sobre o <dialog> nativo: foco preso dentro, Esc fecha,
 * leitor de tela anuncia o título. Clique fora também fecha.
 *  - modal: centralizado (no celular sobe de baixo, como folha)
 *  - drawer: painel na lateral direita (no celular, folha de baixo quase em tela cheia)
 */
function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  variant: "modal" | "drawer";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && el.open) {
      el.close();
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // clique no fundo escuro
      }}
      className={cn(
        "m-0 max-w-none max-h-none p-0 bg-transparent text-ink-soft backdrop:bg-pine/45",
        "transition-[opacity,translate,display,overlay] duration-200 ease-out transition-discrete",
        "opacity-0 [&[open]]:opacity-100 starting:[&[open]]:opacity-0",
        "backdrop:transition-opacity backdrop:duration-200 starting:[&[open]]:backdrop:opacity-0",
        // celular: folha que sobe de baixo
        "fixed inset-x-0 bottom-0 top-auto w-full translate-y-6 [&[open]]:translate-y-0 starting:[&[open]]:translate-y-6",
        variant === "modal"
          ? "md:inset-0 md:m-auto md:w-[min(520px,calc(100vw-48px))] md:h-fit md:translate-y-2 md:[&[open]]:translate-y-0 md:starting:[&[open]]:translate-y-2"
          : "md:inset-y-0 md:right-0 md:left-auto md:top-0 md:h-dvh md:w-[min(480px,100vw)] md:translate-y-0 md:translate-x-6 md:[&[open]]:translate-x-0 md:starting:[&[open]]:translate-x-6",
      )}
    >
      <div
        className={cn(
          "flex flex-col bg-white shadow-[0_-8px_40px_rgba(13,46,30,.18)]",
          "rounded-t-[16px] max-h-[92dvh] safe-bottom",
          variant === "modal" ? "md:rounded-[var(--radius-card)] md:max-h-[85dvh]" : "md:rounded-none md:h-dvh md:max-h-none",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-paper-3 md:hidden" aria-hidden="true" />
        <header className="flex items-start justify-between gap-3 px-5 pt-3 md:pt-5 pb-3 border-b border-line">
          <div className="pt-1.5">
            <h2 id={titleId} className="font-display text-[26px] leading-tight font-medium">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="text-sm text-ink-mute mt-0.5">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton label="Fechar" onClick={onClose} className="-mr-2">
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <footer className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 border-t border-line">
            {footer}
          </footer>
        ) : null}
      </div>
    </dialog>
  );
}

type Props = Omit<Parameters<typeof Sheet>[0], "variant">;

export function Modal(props: Props) {
  return <Sheet {...props} variant="modal" />;
}

export function Drawer(props: Props) {
  return <Sheet {...props} variant="drawer" />;
}
