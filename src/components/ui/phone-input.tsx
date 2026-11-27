"use client";

import { useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { controlClass } from "./field";

/** Máscara enquanto digita: (98) 98888-7777. O servidor normaliza para +55DDDNÚMERO. */
export function maskPhoneBR(raw: string): string {
  const d = raw.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function PhoneInput({
  defaultValue,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "defaultValue"> & { defaultValue?: string }) {
  const [value, setValue] = useState(() => maskPhoneBR(defaultValue ?? ""));
  return (
    <input
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      placeholder="(98) 98888-7777"
      value={value}
      onChange={(e) => setValue(maskPhoneBR(e.target.value))}
      className={cn(controlClass, "tabular", className)}
      {...props}
    />
  );
}
