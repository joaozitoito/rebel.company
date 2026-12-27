// shortcut: contatos da casa fixos no código (HANDOFF seção 2); se o painel passar a editar, ler de ConfigCasa.
export const INSTAGRAM = "https://www.instagram.com/r3bel.company/";
export const WHATSAPP_CASA = "https://wa.me/5553981028496";
export const MAPA =
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Rua Padre Anchieta, 2144, Pelotas - RS");

export const zap = (numero: string, texto = "") =>
  `https://wa.me/${numero}${texto && `?text=${encodeURIComponent(texto)}`}`;
