"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()}>
      <Icon icon={Printer} size={18} /> Imprimir ou salvar PDF
    </Button>
  );
}
