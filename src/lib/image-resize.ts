/**
 * Redimensiona uma imagem no navegador e devolve WebP.
 * Assim o celular envia ~200 kB em vez da foto de 8 MB, e o convite abre rápido no 4G.
 */
export async function resizeToWebp(file: Blob, maxSize: number, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu processar a imagem.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  if (!blob || blob.type !== "image/webp") {
    // Safari antigo não gera WebP: cai para JPEG (o bucket público aceita só WebP, então avisamos).
    throw new Error("Este navegador não gera imagens WebP. Atualize o navegador ou use o computador.");
  }
  return blob;
}
