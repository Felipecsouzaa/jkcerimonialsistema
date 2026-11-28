import {
  Brush,
  Building2,
  Briefcase,
  Cake,
  Camera,
  Car,
  Disc3,
  Flower2,
  Gem,
  Lightbulb,
  Mail,
  Music,
  Shirt,
  ShieldCheck,
  Sparkles,
  Utensils,
  Video,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { Icon } from "./icon";

/**
 * Ícones das categorias de fornecedor (nome Lucide guardado no banco).
 * Lista fechada: importar todos os ícones do Lucide pesaria demais.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  camera: Camera,
  video: Video,
  utensils: Utensils,
  cake: Cake,
  sparkles: Sparkles,
  "flower-2": Flower2,
  "disc-3": Disc3,
  music: Music,
  lightbulb: Lightbulb,
  "building-2": Building2,
  mail: Mail,
  shirt: Shirt,
  brush: Brush,
  car: Car,
  "shield-check": ShieldCheck,
  briefcase: Briefcase,
  gem: Gem,
  wine: Wine,
};

export function CategoryIcon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return <Icon icon={CATEGORY_ICONS[name] ?? Briefcase} size={size} className={className} />;
}
