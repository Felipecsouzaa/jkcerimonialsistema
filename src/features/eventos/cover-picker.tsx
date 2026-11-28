"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, RefreshCw } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { resizeToWebp } from "@/lib/image-resize";
import { uploadErrorMessage } from "@/lib/upload-error";
import { createClient } from "@/lib/supabase/client";
import { setEventCover } from "./actions";

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic";

/**
 * Escolher a foto de capa: o navegador gera as versões 1600 px e 400 px (WebP),
 * envia original + versões direto ao Storage (com a sessão do usuário, sem passar
 * pelo servidor da Vercel) e depois grava os caminhos no evento.
 */
export function CoverPicker({
  eventId,
  orgId,
  hasCover,
  variant = "button",
}: {
  eventId: string;
  orgId: string;
  hasCover: boolean;
  variant?: "button" | "empty";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  async function onFile(file: File) {
    if (file.size > MAX_BYTES) {
      toast({ title: "Imagem muito grande", description: "Use uma foto de até 20 MB.", tone: "error" });
      return;
    }
    setBusy(true);
    try {
      const [large, thumb] = await Promise.all([resizeToWebp(file, 1600), resizeToWebp(file, 400, 0.78)]);
      const stamp = Date.now();
      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const base = `${orgId}/${eventId}/capa-${stamp}`;
      const paths = { original: `${base}.${ext}`, large: `${base}-1600.webp`, thumb: `${base}-400.webp` };

      const supabase = createClient();
      const uploads = await Promise.all([
        supabase.storage.from("event-originals").upload(paths.original, file, { contentType: file.type || undefined }),
        supabase.storage.from("event-public").upload(paths.large, large, { contentType: "image/webp", cacheControl: "31536000" }),
        supabase.storage.from("event-public").upload(paths.thumb, thumb, { contentType: "image/webp", cacheControl: "31536000" }),
      ]);
      const failed = uploads.find((u) => u.error);
      if (failed?.error) throw new Error(failed.error.message);

      const res = await setEventCover(eventId, paths);
      if (res.error) throw new Error(res.error);
      toast({ title: "Capa atualizada" });
      router.refresh();
    } catch (e) {
      toast({
        title: "Não foi possível enviar a imagem",
        description: uploadErrorMessage(e),
        tone: "error",
      });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const label = busy ? "Enviando…" : hasCover ? "Trocar capa" : "Adicionar foto de capa";

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
        }}
      />
      {variant === "empty" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-mute hover:text-jk hover:bg-paper-2 transition-colors disabled:opacity-60"
        >
          <Icon icon={ImagePlus} size={26} />
          <span className="text-sm font-medium">{label}</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full bg-white/90 text-jk text-sm font-medium shadow-sm hover:bg-white disabled:opacity-60"
        >
          <Icon icon={busy ? RefreshCw : ImagePlus} size={16} className={busy ? "animate-spin" : undefined} />
          {label}
        </button>
      )}
    </>
  );
}
