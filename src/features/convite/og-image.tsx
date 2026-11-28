import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { formatDateLong } from "@/lib/dates";
import { STYLES, type InviteStyle } from "./styles";

export const OG_SIZE = { width: 1200, height: 630 };

const fonts = Promise.all([
  readFile(join(process.cwd(), "src/assets/fonts/cormorant-garamond-latin-500-normal.woff")),
  readFile(join(process.cwd(), "src/assets/fonts/cormorant-garamond-latin-500-italic.woff")),
  readFile(join(process.cwd(), "src/assets/fonts/montserrat-latin-500-normal.woff")),
]);

/** Baixa a capa e devolve como data URL (o gerador de imagem precisa dos bytes). */
async function coverDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/webp";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Imagem 1200×630 que aparece quando o link é colado no WhatsApp:
 * a foto do evento, o nome em Cormorant e a data. A prévia já é o convite.
 */
export async function inviteOgImage(opts: {
  title: string;
  date: string;
  coverUrl: string | null;
  style: InviteStyle;
  greeting?: string | null;
}) {
  const s = STYLES[opts.style];
  const [cormorant, cormorantItalic, montserrat] = await fonts;
  const cover = await coverDataUrl(opts.coverUrl);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: s.button }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, width: 1200, height: 630, objectFit: "cover" }} />
        ) : null}
        <div style={{ position: "absolute", inset: 0, display: "flex", background: s.veil }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "0 80px 70px",
            color: s.coverText,
            textAlign: "center",
          }}
        >
          {opts.greeting ? (
            <div style={{ fontFamily: "Montserrat", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", opacity: 0.9 }}>{opts.greeting}</div>
          ) : null}
          <div style={{ fontFamily: "Cormorant", fontSize: 108, lineHeight: 1.02, marginTop: 14 }}>{opts.title}</div>
          <div style={{ fontFamily: "CormorantItalic", fontSize: 40, marginTop: 18, opacity: 0.95 }}>{formatDateLong(opts.date)}</div>
          <div style={{ fontFamily: "Montserrat", fontSize: 20, letterSpacing: 4, textTransform: "uppercase", marginTop: 30, opacity: 0.75 }}>
            JK Cerimonial
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Cormorant", data: cormorant, style: "normal", weight: 500 },
        { name: "CormorantItalic", data: cormorantItalic, style: "italic", weight: 500 },
        { name: "Montserrat", data: montserrat, style: "normal", weight: 500 },
      ],
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
