// Menu do painel. `pronta: false` = tela ainda não feita: aparece apagada, sem link.
export type Item = { rotulo: string; href: string; aba?: string; conta?: "cabelo" | "tattoo"; pronta: boolean };

export const AGENDA: Item[] = [
  { rotulo: "Visão do mês", aba: "Mês", href: "/painel/mes", pronta: false },
  { rotulo: "Cabelo · dia a dia", aba: "Cabelo", href: "/painel/cabelo", conta: "cabelo", pronta: true },
  { rotulo: "Tatuagem · semana", aba: "Tattoo", href: "/painel/tattoo", conta: "tattoo", pronta: false },
];
export const CASA: Item[] = [
  { rotulo: "Clientes", href: "/painel/clientes", pronta: false },
  { rotulo: "Serviços & preços", href: "/painel/servicos", pronta: false },
  { rotulo: "Bloqueios e folgas", href: "/painel/bloqueios", pronta: false },
  { rotulo: "Financeiro", href: "/painel/financeiro", pronta: false },
];
/** Barra de baixo no celular: ali os pedidos de cabelo têm aba própria. */
export const ABAS: Item[] = [
  AGENDA[0],
  { ...AGENDA[1], conta: undefined },
  AGENDA[2],
  { rotulo: "Pedidos", aba: "Pedidos", href: "/painel/pedidos", conta: "cabelo", pronta: true },
  { rotulo: "Mais", aba: "Mais", href: "/painel/mais", pronta: true },
];
