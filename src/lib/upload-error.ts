/** Traduz erros do Storage para uma frase que a Jaciara entenda. */
export function uploadErrorMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  if (/row-level security|not authorized|unauthorized|403/i.test(msg)) {
    return "Sem permissão para enviar esta imagem. Se o problema continuar, fale com o suporte.";
  }
  if (/payload too large|exceeded the maximum|413/i.test(msg)) return "Imagem grande demais.";
  if (/mime|content type|invalid_mime/i.test(msg)) return "Formato de imagem não aceito. Use JPG, PNG ou WebP.";
  if (/failed to fetch|network/i.test(msg)) return "Sem conexão. Tente de novo quando a internet voltar.";
  return msg || "Erro desconhecido.";
}
