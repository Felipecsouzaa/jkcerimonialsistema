/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { MapPin, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { publicImageUrl } from "@/lib/storage";
import type { SupplierCategoryRow } from "@/types/db";
import type { SupplierListItem } from "./queries";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-pending" aria-label={`Avaliação ${value} de 5`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={1.5} aria-hidden="true" fill={n <= value ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

/** Card do catálogo: foto do portfólio, nome, categoria, cidades, avaliação (admin) e selo. */
export function SupplierCard({ s, category }: { s: SupplierListItem; category?: SupplierCategoryRow }) {
  const cover = publicImageUrl(s.cover, "supplier-media");
  return (
    <Link href={`/fornecedores/${s.id}`} className="block h-full rounded-[var(--radius-card)]">
      <Card className="h-full overflow-hidden hover:border-jk/25 transition-colors">
        <div className="relative aspect-[4/3] bg-paper-2 flex items-center justify-center">
          {cover ? (
            <img src={cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <CategoryIcon name={category?.icon ?? "briefcase"} size={34} className="text-ink-mute/50" />
          )}
          {s.preferred ? (
            <span className="absolute left-2 top-2">
              <Badge tone="info" icon={Star} className="bg-white/95">
                <span className="sm:hidden">Preferencial</span>
                <span className="hidden sm:inline">Parceiro preferencial</span>
              </Badge>
            </span>
          ) : null}
        </div>
        <div className="p-3 sm:p-4">
          <p className="flex items-center gap-1.5 text-xs text-ink-mute">
            <CategoryIcon name={category?.icon ?? "briefcase"} size={14} />
            {category?.name ?? "Fornecedor"}
            {!s.active ? <span className="text-declined-text">· inativo</span> : null}
          </p>
          <p className="mt-0.5 font-medium text-ink text-[16px] truncate">{s.name}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-mute">
            {s.cities.length ? (
              <span className="inline-flex items-center gap-1 min-w-0">
                <Icon icon={MapPin} size={14} />
                <span className="truncate">{s.cities.slice(0, 2).join(", ")}{s.cities.length > 2 ? ` +${s.cities.length - 2}` : ""}</span>
              </span>
            ) : (
              <span />
            )}
            {s.rating ? <Stars value={s.rating} /> : null}
          </div>
        </div>
      </Card>
    </Link>
  );
}
