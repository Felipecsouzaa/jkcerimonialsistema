/**
 * CSV para abrir direto no Excel em português: separador ";" e BOM UTF-8
 * (sem o BOM, o Excel mostra "JoÃ£o" no lugar de "João").
 */
export function toCsv(header: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    // Evita que o Excel execute fórmulas vindas de dados digitados por terceiros.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
