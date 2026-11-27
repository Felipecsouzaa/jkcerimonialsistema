import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("bg-white border border-line rounded-[var(--radius-card)]", className)} {...props} />;
}

/** Estado vazio com o monograma e uma frase gentil. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-12">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/monograma-jk-verde.svg" alt="" width={40} height={38} className="opacity-25 mb-4" />
      <p className="font-display text-2xl text-ink">{title}</p>
      {children ? <div className="mt-2 max-w-sm text-ink-mute">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
