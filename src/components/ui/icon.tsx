import type { LucideIcon, LucideProps } from "lucide-react";

/** Ícones Lucide sempre com traço 1,5 (padrão da marca). */
export function Icon({ icon: Cmp, size = 20, ...props }: LucideProps & { icon: LucideIcon }) {
  return <Cmp size={size} strokeWidth={1.5} aria-hidden="true" {...props} />;
}
