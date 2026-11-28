/**
 * Os 5 estilos do convite (e do site do evento, na Etapa 8).
 * Todos com a tipografia da marca: Cormorant nos títulos, Montserrat no texto.
 * Cores conferidas para contraste AA do texto sobre o fundo de cada estilo.
 */
export type InviteStyle = "classico" | "romantico" | "festa" | "infantil" | "corporativo";

export type StyleTokens = {
  label: string;
  hint: string;
  veil: string; // véu sobre a foto da capa
  bg: string; // fundo da página
  surface: string; // cartões
  ink: string; // texto principal
  muted: string; // texto secundário
  accent: string; // detalhes, ícones, linhas
  button: string; // fundo do botão principal
  buttonText: string;
  coverText: string; // texto sobre a capa
  radius: string;
  ornament: string; // símbolo decorativo entre blocos
};

export const STYLES: Record<InviteStyle, StyleTokens> = {
  classico: {
    label: "Clássico",
    hint: "Casamento · verde da JK sobre papel",
    veil: "linear-gradient(180deg, rgba(13,46,30,.15) 0%, rgba(13,46,30,.55) 55%, rgba(13,46,30,.9) 100%)",
    bg: "#F7F7F4",
    surface: "#FFFFFF",
    ink: "#0D2E1E",
    muted: "#4E5A53",
    accent: "#3F7D53",
    button: "#0D2E1E",
    buttonText: "#F7F7F4",
    coverText: "#F7F7F4",
    radius: "12px",
    ornament: "❦",
  },
  romantico: {
    label: "Romântico",
    hint: "Casamento, 15 anos · rosé suave",
    veil: "linear-gradient(180deg, rgba(120,52,72,.1) 0%, rgba(120,52,72,.45) 55%, rgba(96,38,56,.85) 100%)",
    bg: "#FBF4F5",
    surface: "#FFFFFF",
    ink: "#5E2A3A",
    muted: "#7A5560",
    accent: "#B5677D",
    button: "#8E4A60",
    buttonText: "#FFFFFF",
    coverText: "#FFF7F9",
    radius: "16px",
    ornament: "♡",
  },
  festa: {
    label: "Festa",
    hint: "15 anos, aniversário · champanhe e dourado",
    veil: "linear-gradient(180deg, rgba(26,20,10,.2) 0%, rgba(26,20,10,.6) 55%, rgba(20,15,8,.92) 100%)",
    bg: "#1E1912",
    surface: "#2A2318",
    ink: "#F3E7CF",
    muted: "#CDBB95",
    accent: "#D8B96C",
    button: "#D8B96C",
    buttonText: "#1E1912",
    coverText: "#F8EFDB",
    radius: "10px",
    ornament: "✦",
  },
  infantil: {
    label: "Infantil",
    hint: "1 ano · pastel claro, cantos arredondados",
    veil: "linear-gradient(180deg, rgba(40,78,104,.05) 0%, rgba(40,78,104,.35) 55%, rgba(34,66,90,.8) 100%)",
    bg: "#F2F7FB",
    surface: "#FFFFFF",
    ink: "#244A63",
    muted: "#4F6B7E",
    accent: "#5B8FB0",
    button: "#2F6A8F",
    buttonText: "#FFFFFF",
    coverText: "#FFFFFF",
    radius: "24px",
    ornament: "☆",
  },
  corporativo: {
    label: "Corporativo",
    hint: "Empresa · grafite e verde, sem floreios",
    veil: "linear-gradient(180deg, rgba(30,36,40,.25) 0%, rgba(30,36,40,.65) 55%, rgba(24,28,31,.92) 100%)",
    bg: "#F4F5F4",
    surface: "#FFFFFF",
    ink: "#1E2428",
    muted: "#535C62",
    accent: "#3F7D53",
    button: "#1E2428",
    buttonText: "#FFFFFF",
    coverText: "#FFFFFF",
    radius: "8px",
    ornament: "—",
  },
};

/** Estilo sugerido pelo tipo do evento, quando a JK ainda não escolheu. */
export function defaultStyle(type: string): InviteStyle {
  return type === "15_anos" ? "romantico" : type === "1_ano" ? "infantil" : type === "aniversario" ? "festa" : type === "corporativo" ? "corporativo" : "classico";
}

/** Frase padrão do convite, pelo tipo. */
export function defaultInviteText(type: string, hosts: string[]): string {
  const names = hosts.map((h) => h.split(" ")[0]).join(" e ");
  switch (type) {
    case "casamento":
      return "Com a bênção de Deus e de nossas famílias, convidamos você para celebrar o nosso casamento.";
    case "15_anos":
      return "Uma noite para celebrar os meus 15 anos com quem faz parte da minha história.";
    case "1_ano":
      return "O nosso pequeno faz 1 ano! Venha comemorar com a gente.";
    case "corporativo":
      return "Temos o prazer de convidar você para o nosso evento.";
    default:
      return names ? `${names} convidam você para comemorar com a gente.` : "Você é nosso convidado especial.";
  }
}
