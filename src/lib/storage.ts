/** URL pública de um arquivo do bucket público das imagens do evento. */
export function publicImageUrl(path: string | null | undefined, bucket = "event-public"): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
