// shortcut: contatos fixos no código (HANDOFF seção 2); quando o painel editar, ler de ConfigCasa/Profissional.
export const INSTAGRAM = "https://www.instagram.com/r3bel.company/";
export const WHATSAPP_CASA = "https://wa.me/5553981028496";
export const MAPA =
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Rua Padre Anchieta, 2144, Pelotas - RS");

const emerson = (texto: string) => `https://wa.me/5553981549676?text=${encodeURIComponent(texto)}`;
// shortcut: direto pro WhatsApp; quando a tela "Orçar tattoo" existir, apontar pra ela.
export const ORCAR_TATTOO = emerson("Oi, Emerson! Quero um orçamento de tattoo.");
export const QUERO_FLASH = emerson("Oi, Emerson! Vi a folha de flash no site e quero um.");
