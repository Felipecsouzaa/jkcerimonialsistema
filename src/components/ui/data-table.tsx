import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Alinhar à direita (números). */
  numeric?: boolean;
  /** No celular: "title" vira o título do card; "hide" some; padrão aparece como linha rótulo/valor. */
  mobile?: "title" | "hide" | "row";
  className?: string;
};

/**
 * Tabela limpa no desktop que vira lista de cards no celular.
 * O mesmo conteúdo, duas marcações: <table> a partir de md, <ul> abaixo.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  caption,
  empty,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  caption: string;
  empty?: ReactNode;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  const titleCol = columns.find((c) => c.mobile === "title") ?? columns[0];
  const rest = columns.filter((c) => c !== titleCol && c.mobile !== "hide");

  return (
    <>
      <div className="hidden md:block bg-white border border-line rounded-[var(--radius-card)] overflow-hidden">
        <table className="w-full text-[14.5px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-paper/60">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "px-4 h-11 text-left text-xs font-semibold uppercase tracking-[.06em] text-ink-mute",
                    c.numeric && "text-right",
                    c.className,
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-paper/50 transition-colors">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn("px-4 py-3 text-ink-soft", c.numeric && "text-right tabular", c.className)}
                  >
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="md:hidden space-y-2" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="bg-white border border-line rounded-[var(--radius-card)] p-4">
            <div className="font-medium text-ink mb-2">{titleCol.cell(row)}</div>
            <dl className="space-y-1.5 text-sm">
              {rest.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-3">
                  <dt className="text-ink-mute">{c.header}</dt>
                  <dd className={cn("text-ink-soft text-right", c.numeric && "tabular")}>{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
