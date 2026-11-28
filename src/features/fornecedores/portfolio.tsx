"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { resizeToWebp } from "@/lib/image-resize";
import { uploadErrorMessage } from "@/lib/upload-error";
import { publicImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import type { SupplierMediaRow } from "@/types/db";
import { addSupplierMedia, removeSupplierMedia } from "./actions";

const MAX = 6;

/** Fotos do portfólio (até 6). A admin envia e apaga; a equipe só vê. */
export function Portfolio({
  supplierId,
  orgId,
  media,
  canEdit,
}: {
  supplierId: string;
  orgId: string;
  media: SupplierMediaRow[];
  canEdit: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const free = MAX - media.length;

  async function upload(files: File[]) {
    setBusy(true);
    const supabase = createClient();
    let ok = 0;
    for (const file of files.slice(0, free)) {
      try {
        const [large, thumb] = await Promise.all([resizeToWebp(file, 1600), resizeToWebp(file, 400, 0.78)]);
        const base = `${orgId}/fornecedores/${supplierId}/foto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const paths = { large: `${base}-1600.webp`, thumb: `${base}-400.webp` };
        const up = await Promise.all([
          supabase.storage.from("supplier-media").upload(paths.large, large, { contentType: "image/webp", cacheControl: "31536000" }),
          supabase.storage.from("supplier-media").upload(paths.thumb, thumb, { contentType: "image/webp", cacheControl: "31536000" }),
        ]);
        const fail = up.find((u) => u.error);
        if (fail?.error) throw new Error(fail.error.message);
        const r = await addSupplierMedia(supplierId, paths);
        if (r.error) throw new Error(r.error);
        ok++;
      } catch (e) {
        toast({ title: `Não foi possível enviar ${file.name}`, description: uploadErrorMessage(e), tone: "error" });
      }
    }
    if (files.length > free) toast({ title: `Só cabem mais ${free} foto${free === 1 ? "" : "s"}`, tone: "info" });
    if (ok) toast({ title: ok === 1 ? "Foto adicionada" : `${ok} fotos adicionadas` });
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div>
      {media.length ? (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {media.map((m, i) => (
            <li key={m.id} className="relative aspect-[4/3] overflow-hidden rounded-[10px] bg-paper-2">
              <img
                src={publicImageUrl(m.thumb_path ?? m.path, "supplier-media") ?? ""}
                alt={m.caption ?? `Foto ${i + 1} do portfólio`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              {canEdit ? (
                <IconButton
                  label={`Apagar foto ${i + 1}`}
                  disabled={pending}
                  className="absolute right-1.5 top-1.5 size-9 bg-white/90 text-declined-text hover:bg-white"
                  onClick={() =>
                    start(async () => {
                      const r = await removeSupplierMedia(m.id);
                      toast(r.error ? { title: r.error, tone: "error" } : { title: "Foto apagada" });
                      router.refresh();
                    })
                  }
                >
                  <Icon icon={Trash2} size={16} />
                </IconButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-mute">Nenhuma foto ainda.</p>
      )}

      {canEdit && free > 0 ? (
        <>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              if (files.length) void upload(files);
            }}
          />
          <Button variant="secondary" className="mt-3" loading={busy} onClick={() => input.current?.click()}>
            <Icon icon={ImagePlus} size={18} />
            {busy ? "Enviando…" : `Adicionar fotos (faltam ${free})`}
          </Button>
        </>
      ) : null}
    </div>
  );
}
