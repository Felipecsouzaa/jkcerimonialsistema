import "server-only";
import { cache } from "react";
import QRCode from "qrcode";
import { createAnonClient } from "@/lib/supabase/anon";
import { isTokenShape } from "@/lib/tokens";
import type { InviteData } from "./types";

/** Dados do convite pelo token (uma chamada por requisição). null = convite inválido. */
export const getInvite = cache(async (token: string): Promise<InviteData | null> => {
  if (!isTokenShape(token)) return null;
  const { data, error } = await createAnonClient().rpc("guest_invite", { p_token: token });
  if (error || !data) return null;
  return data as InviteData;
});

/**
 * QR code de entrada: leva o id do grupo, que só faz sentido para a equipe logada
 * no check-in (Etapa 9). Não carrega o token do convite.
 */
export async function entryQrSvg(groupId: string): Promise<string> {
  return QRCode.toString(`JKG:${groupId}`, { type: "svg", margin: 1, width: 180, color: { dark: "#0D2E1E", light: "#FFFFFF" } });
}
