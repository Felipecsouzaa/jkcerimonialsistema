"use client";

/* eslint-disable @next/next/no-img-element */
import { useState, useTransition } from "react";
import { AtSign, CheckCircle2, Globe, Heart, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { whatsappLink } from "@/lib/phone";
import { publicImageUrl } from "@/lib/storage";
import { hostChooseSupplier } from "./host-actions";
import type { HostSupplier } from "./queries";

/** Vitrine de indicações da JK, por categoria, com "Escolhemos este". */
export function HostSuppliers({ token, suppliers, eventTitle }: { token: string; suppliers: HostSupplier[]; eventTitle: string }) {
  const [confirm, setConfirm] = useState<HostSupplier | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  const byCategory = new Map<string, HostSupplier[]>();
  for (const s of suppliers) byCategory.set(s.category, [...(byCategory.get(s.category) ?? []), s]);

  if (!suppliers.length) {
    return (
      <>
        <h1 className="font-display text-[32px] leading-tight text-ink mb-4">Fornecedores</h1>
        <Card className="p-6 text-center">
          <p className="font-display text-[24px] text-ink">As indicações chegam aqui</p>
          <p className="mt-1 text-ink-mute">Quando a JK indicar fotógrafo, buffet, decoração e os outros, vocês escolhem por aqui.</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <h1 className="font-display text-[32px] leading-tight text-ink">Fornecedores</h1>
      <p className="text-ink-mute mb-5">Indicações da JK para o seu evento. Toque em “Escolhemos este” no preferido de cada categoria.</p>

      <div className="space-y-8">
        {[...byCategory.entries()].map(([category, list]) => {
          const decided = list.find((s) => s.status !== "indicado");
          return (
            <section key={category}>
              <h2 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[.08em] text-forest-deep mb-3">
                <CategoryIcon name={list[0].icon} size={18} /> {category}
              </h2>
              <ul className="space-y-3">
                {list.map((s) => (
                  <li key={s.id}>
                    <Card className={s.status !== "indicado" ? "border-ok/40" : undefined}>
                      {s.photos.length ? (
                        <div className="flex gap-1 overflow-x-auto snap-x snap-mandatory rounded-t-[var(--radius-card)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {s.photos.map((p, i) => (
                            <img
                              key={p}
                              src={publicImageUrl(p, "supplier-media") ?? ""}
                              alt={`${s.name}, foto ${i + 1}`}
                              loading="lazy"
                              className="h-44 w-[78%] sm:w-[48%] shrink-0 snap-start object-cover"
                            />
                          ))}
                        </div>
                      ) : null}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[17px] font-medium text-ink">{s.name}</p>
                          {s.status === "contratado" ? (
                            <Badge tone="ok" icon={CheckCircle2}>
                              Contratado
                            </Badge>
                          ) : s.status === "escolhido_pelo_cliente" ? (
                            <Badge tone="pending" icon={Heart}>
                              Vocês escolheram
                            </Badge>
                          ) : null}
                        </div>
                        {s.note ? <p className="mt-2 text-ink-soft italic">“{s.note}” <span className="not-italic text-ink-mute">— Jaciara</span></p> : null}
                        {s.value != null ? (
                          <p className="mt-2 text-sm text-ink-soft tabular">
                            Valor combinado: {Number(s.value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {s.instagram ? (
                            <a href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "min-h-10 px-3 text-sm")}>
                              <Icon icon={AtSign} size={16} /> Instagram
                            </a>
                          ) : null}
                          {s.whatsapp ? (
                            <a
                              href={whatsappLink(s.whatsapp, `Olá! A JK Cerimonial indicou vocês para ${eventTitle}.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={buttonClass("secondary", "min-h-10 px-3 text-sm")}
                            >
                              <Icon icon={MessageCircle} size={16} /> WhatsApp
                            </a>
                          ) : null}
                          {s.website ? (
                            <a href={s.website} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "min-h-10 px-3 text-sm")}>
                              <Icon icon={Globe} size={16} /> Site
                            </a>
                          ) : null}
                        </div>
                        {s.status === "indicado" && !decided ? (
                          <Button className="mt-4 w-full" size="lg" onClick={() => setConfirm(s)}>
                            <Icon icon={Heart} size={20} /> Escolhemos este
                          </Button>
                        ) : null}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm ? `Escolher ${confirm.name}?` : ""}
        description="A JK recebe o aviso e cuida do contrato com o fornecedor."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Ainda não
            </Button>
            <Button
              loading={pending}
              onClick={() =>
                start(async () => {
                  if (!confirm) return;
                  const r = await hostChooseSupplier(token, confirm.id);
                  toast(r.error ? { title: r.error, tone: "error" } : { title: `${confirm.name} escolhido!`, description: "A JK já foi avisada." });
                  setConfirm(null);
                })
              }
            >
              <Icon icon={Heart} size={18} /> Sim, escolhemos
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-mute">Se mudarem de ideia, é só falar com a Jaciara.</p>
      </Modal>
    </>
  );
}
