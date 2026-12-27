import type { EdicaoCasa } from "@/lib/painel/casa";
import type { lerCasa } from "@/lib/painel/dados";
import { mostraWhatsapp } from "@/lib/formato";
import { centavos } from "../tattoo/JanelasTattoo";

export type Casa = Awaited<ReturnType<typeof lerCasa>>;
export type Tela = ReturnType<typeof paraTela>;

const valor = (c: number) => (c % 100 ? (c / 100).toFixed(2) : String(c / 100));

/** Do banco pros campos: número vira texto, pra dar pra apagar e digitar de novo. */
export function paraTela({ config: c, servicos, planos, equipe }: Casa) {
  return {
    servicos: servicos.map((x) => ({ id: x.id as string | undefined, nome: x.nome, duracaoMin: String(x.duracaoMin), preco: valor(x.precoCentavos), ativoSite: x.ativoSite })),
    planos: planos.map((x) => ({ id: x.id as string | undefined, nome: x.nome, inclui: x.inclui, cortes: String(x.cortes), preco: valor(x.precoCentavos), ativo: x.ativo })),
    equipe: equipe.map((x) => ({
      id: x.id as string | undefined,
      nome: x.nome,
      funcao: x.funcao,
      whatsapp: x.whatsapp ? mostraWhatsapp(x.whatsapp) : "",
      diasTrabalho: x.diasTrabalho,
      ativo: x.ativo,
    })),
    config: {
      semanaAbre: c.horarios[1][0],
      semanaFecha: c.horarios[1][1],
      sabadoAbre: c.horarios[6][0],
      sabadoFecha: c.horarios[6][1],
      almocoInicio: c.almocoInicio,
      almocoFim: c.almocoFim,
      antecedenciaMinDias: String(c.antecedenciaMinDias),
      janelaDias: String(c.janelaDias),
      toleranciaMin: String(c.toleranciaMin),
      faltasParaCobrar: String(c.faltasParaCobrar),
      parcelasMax: String(c.parcelasMax),
      sinal: c.sinalCentavos === null ? "" : valor(c.sinalCentavos),
      precisaAprovacao: c.precisaAprovacao,
    },
  };
}

export function paraSalvar({ config: c, ...t }: Tela): EdicaoCasa {
  return {
    servicos: t.servicos.map(({ preco, ...x }) => ({ ...x, duracaoMin: Number(x.duracaoMin), precoCentavos: centavos(preco) })),
    planos: t.planos.map(({ preco, ...x }) => ({ ...x, cortes: Number(x.cortes), precoCentavos: centavos(preco) })),
    equipe: t.equipe,
    config: {
      semana: [c.semanaAbre, c.semanaFecha],
      sabado: [c.sabadoAbre, c.sabadoFecha],
      almocoInicio: c.almocoInicio,
      almocoFim: c.almocoFim,
      antecedenciaMinDias: Number(c.antecedenciaMinDias),
      janelaDias: Number(c.janelaDias),
      toleranciaMin: Number(c.toleranciaMin),
      faltasParaCobrar: Number(c.faltasParaCobrar),
      parcelasMax: Number(c.parcelasMax),
      sinalCentavos: c.sinal === "" ? null : centavos(c.sinal),
      precisaAprovacao: c.precisaAprovacao,
    },
  };
}
