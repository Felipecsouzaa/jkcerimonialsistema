import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AtSign, ChevronLeft, Globe, Lock, Mail, MapPin, MessageCircle, Pencil, Star, ThumbsUp, Timer } from "lucide-react";
import { FlashToast } from "@/components/flash-toast";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Portfolio } from "@/features/fornecedores/portfolio";
import {
  getCategories,
  getSupplier,
  getSupplierHistory,
  getSupplierMedia,
  getSupplierPrivate,
} from "@/features/fornecedores/queries";
import { Stars } from "@/features/fornecedores/supplier-card";
import { requireProfile } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatPhoneBR, whatsappLink } from "@/lib/phone";

export async function generateMetadata({ params }: PageProps<"/fornecedores/[id]">): Promise<Metadata> {
  const s = await getSupplier((await params).id);
  return { title: s?.name ?? "Fornecedor" };
}

export default async function FornecedorPage({ params }: PageProps<"/fornecedores/[id]">) {
  const { id } = await params;
  const profile = await requireProfile(["admin", "equipe"]);
  const isAdmin = profile.role === "admin";
  const supplier = await getSupplier(id);
  if (!supplier) notFound();

  const [media, priv, history, categories] = await Promise.all([
    getSupplierMedia(id),
    isAdmin ? getSupplierPrivate(id) : Promise.resolve(null),
    getSupplierHistory(id),
    getCategories(true),
  ]);
  const category = categories.find((c) => c.id === supplier.category_id);
  const reviews = history.map((h) => h.review).filter((r) => r?.rating) as Array<{ rating: number }>;
  const avg = reviews.length ? Math.round(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) : null;

  return (
    <>
      <Suspense>
        <FlashToast messages={{ novo: "Fornecedor cadastrado", salvo: "Alterações salvas" }} />
      </Suspense>
      <Link href="/fornecedores" className="inline-flex items-center gap-1 text-sm text-ink-mute hover:text-jk mb-3 -ml-1 min-h-9">
        <Icon icon={ChevronLeft} size={18} /> Fornecedores
      </Link>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-ink-mute">
            <CategoryIcon name={category?.icon ?? "briefcase"} size={16} />
            {category?.name}
          </p>
          <h1 className="font-display text-[34px] md:text-[42px] leading-[1.1] font-medium">{supplier.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {supplier.preferred ? (
              <Badge tone="info" icon={Star}>
                Parceiro preferencial
              </Badge>
            ) : null}
            {!supplier.active ? <Badge tone="cancelled">Inativo</Badge> : null}
          </div>
        </div>
        <div className="flex gap-2">
          {supplier.whatsapp ? (
            <a href={whatsappLink(supplier.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}>
              <Icon icon={MessageCircle} size={18} /> WhatsApp
            </a>
          ) : null}
          {isAdmin ? (
            <ButtonLink href={`/fornecedores/${id}/editar`} variant="secondary">
              <Icon icon={Pencil} size={18} /> Editar
            </ButtonLink>
          ) : null}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4 min-w-0">
          <Card>
            <CardHeader title="Portfólio" description="Até 6 fotos. Aparecem para o cliente quando a JK indicar." />
            <div className="px-5 pb-5">
              <Portfolio supplierId={id} orgId={supplier.org_id} media={media} canEdit={isAdmin} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Histórico com a JK" description={history.length ? `${history.length} evento${history.length > 1 ? "s" : ""}` : undefined} />
            {history.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {history.map((h) => (
                  <li key={h.id} className="px-5 py-3 flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      {h.event ? (
                        <Link href={`/eventos/${h.event.id}/fornecedores`} className="text-ink hover:underline underline-offset-4">
                          {h.event.title}
                        </Link>
                      ) : (
                        <span className="text-ink-mute">Evento sem acesso</span>
                      )}
                      {h.event ? <p className="text-sm text-ink-mute tabular">{formatDate(h.event.event_date)}</p> : null}
                    </div>
                    <StatusBadge kind="fornecedor" status={h.status} />
                    {isAdmin && h.review ? (
                      <span className="flex items-center gap-2 text-sm text-ink-mute w-full sm:w-auto">
                        {h.review.rating ? <Stars value={h.review.rating} /> : null}
                        {h.review.punctual !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <Icon icon={Timer} size={14} /> {h.review.punctual ? "pontual" : "atrasou"}
                          </span>
                        ) : null}
                        {h.review.would_recommend !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <Icon icon={ThumbsUp} size={14} /> {h.review.would_recommend ? "recomendaria" : "não recomendaria"}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-5 text-sm text-ink-mute">Ainda não foi indicado em nenhum evento.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Contatos" />
            <ul className="px-5 pb-4 space-y-1 text-[14.5px]">
              {supplier.contact_name ? <li className="text-ink py-1">{supplier.contact_name}</li> : null}
              {supplier.whatsapp ? (
                <li>
                  <a href={whatsappLink(supplier.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-9 text-forest-deep hover:underline underline-offset-4">
                    <Icon icon={MessageCircle} size={17} /> {formatPhoneBR(supplier.whatsapp)}
                  </a>
                </li>
              ) : null}
              {supplier.email ? (
                <li>
                  <a href={`mailto:${supplier.email}`} className="inline-flex items-center gap-2 min-h-9 text-forest-deep hover:underline underline-offset-4 break-all">
                    <Icon icon={Mail} size={17} /> {supplier.email}
                  </a>
                </li>
              ) : null}
              {supplier.instagram ? (
                <li>
                  <a href={`https://instagram.com/${supplier.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-9 text-forest-deep hover:underline underline-offset-4">
                    <Icon icon={AtSign} size={17} /> {supplier.instagram}
                  </a>
                </li>
              ) : null}
              {supplier.website ? (
                <li>
                  <a href={supplier.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-9 text-forest-deep hover:underline underline-offset-4 break-all">
                    <Icon icon={Globe} size={17} /> {supplier.website.replace(/^https?:\/\//, "")}
                  </a>
                </li>
              ) : null}
              {supplier.cities.length ? (
                <li className="flex items-start gap-2 py-1.5 text-ink-soft">
                  <Icon icon={MapPin} size={17} className="mt-0.5" /> {supplier.cities.join(", ")}
                </li>
              ) : null}
            </ul>
          </Card>

          {isAdmin ? (
            <Card className="bg-paper/60">
              <CardHeader title="Interno da JK" description="O cliente e a equipe não veem." />
              <dl className="px-5 pb-5 space-y-3 text-[14.5px]">
                <div>
                  <dt className="text-xs text-ink-mute">Faixa de preço</dt>
                  <dd className="text-ink-soft">{priv?.price_range ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-mute">Avaliação interna</dt>
                  <dd>{priv?.rating ? <Stars value={priv.rating} size={16} /> : "—"}</dd>
                </div>
                {avg ? (
                  <div>
                    <dt className="text-xs text-ink-mute">Média depois dos eventos ({reviews.length})</dt>
                    <dd>
                      <Stars value={avg} size={16} />
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs text-ink-mute">Observações</dt>
                  <dd className="text-ink-soft whitespace-pre-line">{priv?.internal_notes ?? "—"}</dd>
                </div>
              </dl>
            </Card>
          ) : (
            <p className="flex items-start gap-2 text-sm text-ink-mute px-1">
              <Icon icon={Lock} size={16} className="mt-0.5" /> Preço e avaliação ficam só com a administradora.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
