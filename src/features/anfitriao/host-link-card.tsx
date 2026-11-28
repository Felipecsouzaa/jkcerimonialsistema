"use client";

import { useState, useTransition } from "react";
import { Copy, ExternalLink, Link2, Lock, LockOpen, MessageCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { DateInput, Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { TIME_ZONE, formatDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { createHostLink, getHostLink, setHostLinkLock } from "./admin-actions";

/** Card "Link do anfitrião" no resumo do evento: copiar, enviar no WhatsApp, gerar novo e travar a lista. */
export function HostLinkCard({
  eventId,
  eventTitle,
  hosts,
  hasLink,
  lockedAt,
  locked,
}: {
  eventId: string;
  eventTitle: string;
  hosts: Array<{ name: string; phone: string | null }>;
  hasLink: boolean;
  lockedAt: string | null;
  /** Calculado no servidor: a trava já está valendo. */
  locked: boolean;
}) {
  const [pending, start] = useTransition();
  const [lockOpen, setLockOpen] = useState(false);
  const [lockDate, setLockDate] = useState("");
  const toast = useToast();
  const isLocked = locked;
  const firstWithPhone = hosts.find((h) => h.phone);
  const names = hosts.map((h) => h.name.split(" ")[0]).join(" e ");

  const withLink = (fn: (url: string) => void | Promise<void>, create = false) =>
    start(async () => {
      const r = create || !hasLink ? await createHostLink(eventId) : await getHostLink(eventId);
      if (!r.url) {
        toast({ title: r.error ?? "Gere o link primeiro.", tone: "error" });
        return;
      }
      await fn(r.url);
    });

  const message = (url: string) =>
    `Olá, ${names || "tudo bem"}! Aqui é a Jaciara, da JK Cerimonial. 💚\n\nPor este link vocês montam a lista de convidados e acompanham o planejamento de ${eventTitle}:\n${url}\n\nÉ só abrir no celular, sem cadastro.`;

  return (
    <Card>
      <CardHeader
        title="Link do anfitrião"
        description="Os anfitriões cadastram os convidados e acompanham o planejamento. Sem senha."
        actions={isLocked ? <Badge tone="pending" icon={Lock}>Lista travada</Badge> : hasLink ? <Badge tone="ok">Ativo</Badge> : null}
      />
      <div className="px-5 pb-5 space-y-2">
        {lockedAt && !isLocked ? (
          <p className="text-sm text-pending-text">A lista trava em {formatDate(new Date(lockedAt).toLocaleDateString("en-CA", { timeZone: TIME_ZONE }))}.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={hasLink ? "secondary" : "primary"}
            loading={pending}
            onClick={() =>
              withLink(async (url) => {
                await navigator.clipboard.writeText(url).catch(() => {});
                toast({ title: hasLink ? "Link copiado" : "Link criado e copiado" });
              })
            }
          >
            <Icon icon={hasLink ? Copy : Link2} size={18} /> {hasLink ? "Copiar link" : "Criar link"}
          </Button>
          {firstWithPhone ? (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => withLink((url) => void window.open(whatsappLink(firstWithPhone.phone!, message(url)), "_blank", "noopener"))}
            >
              <Icon icon={MessageCircle} size={18} /> Enviar para {firstWithPhone.name.split(" ")[0]}
            </Button>
          ) : null}
          {hasLink ? (
            <IconButton label="Abrir a área do anfitrião" disabled={pending} onClick={() => withLink((url) => void window.open(url, "_blank", "noopener"))}>
              <Icon icon={ExternalLink} size={18} />
            </IconButton>
          ) : null}
        </div>
        {hasLink ? (
          <div className="flex flex-wrap gap-x-4 pt-1">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm("Gerar um link novo? O link enviado antes para de funcionar na hora.")) {
                  withLink(async (url) => {
                    await navigator.clipboard.writeText(url).catch(() => {});
                    toast({ title: "Link novo gerado e copiado", description: "Envie o novo link aos anfitriões." });
                  }, true);
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-10 text-sm text-ink-mute hover:text-jk"
            >
              <Icon icon={RefreshCw} size={15} /> Gerar novo link
            </button>
            {isLocked || lockedAt ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => void toast((await setHostLinkLock(eventId, null)).error ? { title: "Erro", tone: "error" } : { title: "Lista destravada" }))}
                className="inline-flex items-center gap-1.5 min-h-10 text-sm text-ink-mute hover:text-jk"
              >
                <Icon icon={LockOpen} size={15} /> Destravar lista
              </button>
            ) : (
              <button type="button" onClick={() => setLockOpen(true)} className="inline-flex items-center gap-1.5 min-h-10 text-sm text-ink-mute hover:text-jk">
                <Icon icon={Lock} size={15} /> Travar lista
              </button>
            )}
          </div>
        ) : null}
      </div>

      <Modal
        open={lockOpen}
        onClose={() => setLockOpen(false)}
        title="Travar a lista de convidados"
        description="Depois da trava, os anfitriões continuam vendo tudo, mas não incluem nem tiram convidados."
        footer={
          <>
            <Button variant="secondary" onClick={() => setLockOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await setHostLinkLock(eventId, new Date().toISOString());
                  toast(r.error ? { title: r.error, tone: "error" } : { title: "Lista travada agora" });
                  if (!r.error) setLockOpen(false);
                })
              }
            >
              Travar agora
            </Button>
            <Button
              disabled={!lockDate || pending}
              onClick={() =>
                start(async () => {
                  // Trava no começo do dia escolhido, no horário de São Luís (UTC-3).
                  const r = await setHostLinkLock(eventId, `${lockDate}T00:00:00-03:00`);
                  toast(r.error ? { title: r.error, tone: "error" } : { title: `A lista trava em ${formatDate(lockDate)}` });
                  if (!r.error) setLockOpen(false);
                })
              }
            >
              Travar na data
            </Button>
          </>
        }
      >
        <Field label="Travar a partir de" htmlFor="data-trava" hint="Sugestão: perto do prazo de confirmação ou do envio dos convites.">
          <DateInput id="data-trava" value={lockDate} onChange={(e) => setLockDate(e.target.value)} />
        </Field>
      </Modal>
    </Card>
  );
}
