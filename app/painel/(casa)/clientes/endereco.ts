import type { Filtro } from "@/lib/painel/clientes";

/** O que está aberto na tela fica no endereço: dá pra voltar, recarregar e mandar o link. */
export type Endereco = { busca?: string; filtro?: Filtro; pagina?: number; cliente?: string };

export function paraClientes(e: Endereco) {
  const q = new URLSearchParams(Object.entries(e).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])));
  return `/painel/clientes${q.size ? `?${q}` : ""}`;
}
