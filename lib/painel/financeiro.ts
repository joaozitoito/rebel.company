import { db } from "@/lib/db";
import type { FormaPagamento } from "@/lib/generated/prisma/enums";
import { ddmm, hora } from "@/lib/formato";
import { diaLocal, somaDias, STATUS_ATIVOS } from "@/lib/horarios";
import { doMes } from "./clientes";
import { lerMes } from "./comum";
import { cortesDoPlano } from "./planos";

type Lancamento = {
  inicio: Date;
  tipo: "cabelo" | "tattoo" | "plano" | "sinal"; // plano = a venda; sinal = o que ficou de tattoo desmarcada
  cliente: string;
  oQue: string;
  profissional: string;
  concluido: boolean;
  pagamento: FormaPagamento | null;
  centavos: number; // corte do plano = 0: o dinheiro entrou na venda
};

/** Concluídos e marcados do mês, cabelo e tattoo, mais os planos vendidos e os sinais que ficaram. */
async function lancamentos(mes: string): Promise<Lancamento[]> {
  const inicio = doMes(mes);
  const [cabelo, tattoo, vendas, sinais] = await Promise.all([
    db.agendamento.findMany({
      where: { inicio, status: { in: [...STATUS_ATIVOS, "CONCLUIDO"] } },
      include: { cliente: true, servico: true, profissional: true },
    }),
    db.sessaoTattoo.findMany({
      where: { inicio },
      include: { profissional: true, pedido: { select: { ideia: true, cliente: true } } },
    }),
    db.vendaPlano.findMany({ where: { vendidoEm: inicio }, include: { cliente: true, plano: true } }),
    db.sessaoDesmarcada.findMany({
      where: { desmarcadaEm: inicio, sinalCentavos: { gt: 0 } },
      include: { profissional: true, pedido: { select: { ideia: true, cliente: true } } },
    }),
  ]);
  const planos = await cortesDoPlano(cabelo.map((x) => x.clienteId));
  const doPlano = (id: string) => {
    const p = planos.get(id);
    return p ? ` do plano ${p.numero}/${p.total}` : "";
  };
  return [
    ...cabelo.map((x) => ({
      inicio: x.inicio,
      tipo: "cabelo" as const,
      cliente: x.cliente.nome,
      oQue: x.servico.nome + doPlano(x.id),
      profissional: x.profissional.nome,
      concluido: x.status === "CONCLUIDO",
      pagamento: x.formaPagamento,
      centavos: planos.has(x.id) ? 0 : (x.valorCentavos ?? 0),
    })),
    ...tattoo.map((x) => ({
      inicio: x.inicio,
      tipo: "tattoo" as const,
      cliente: x.pedido.cliente.nome,
      oQue: x.pedido.ideia,
      profissional: x.profissional.nome,
      concluido: x.concluida,
      pagamento: x.formaPagamento,
      centavos: x.valorCentavos ?? 0,
    })),
    ...vendas.map((x) => ({
      inicio: x.vendidoEm,
      tipo: "plano" as const,
      cliente: x.cliente.nome,
      oQue: `Plano ${x.plano.nome}`,
      profissional: "Planos", // linha própria em "Por pessoa", pra soma fechar com o faturado
      concluido: true,
      pagamento: x.formaPagamento,
      centavos: x.valorCentavos,
    })),
    ...sinais.map((x) => ({
      inicio: x.desmarcadaEm,
      tipo: "sinal" as const,
      cliente: x.pedido.cliente.nome,
      oQue: `Sinal de tattoo desmarcada: ${x.pedido.ideia}`,
      profissional: x.profissional.nome,
      concluido: true,
      pagamento: x.formaPagamento,
      centavos: x.sinalCentavos ?? 0,
    })),
  ].toSorted((a, b) => +a.inicio - +b.inicio);
}

const soma = (ls: Lancamento[]) => ls.reduce((n, l) => n + l.centavos, 0);

function somaPor<K extends string>(ls: Lancamento[], chave: (l: Lancamento) => K) {
  const total = new Map<K, number>();
  for (const l of ls) total.set(chave(l), (total.get(chave(l)) ?? 0) + l.centavos);
  return [...total].map(([nome, centavos]) => ({ nome, centavos })).toSorted((a, b) => b.centavos - a.centavos);
}

/** Semanas de segunda a sábado cortadas no mês ("2 a 7", "30"). Domingo só aparece se teve movimento. */
export function semanasDoMes(ls: Lancamento[], mes: string) {
  const semanas: { de: string; ate: string; faturado: number; previsto: number }[] = [];
  for (let dia = `${mes}-01`; dia.startsWith(mes); dia = somaDias(dia, 1)) {
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
    const doDia = ls.filter((l) => diaLocal(l.inicio) === dia);
    if (semana === 0 && !doDia.length) continue;
    if (semana === 1 || !semanas.length) semanas.push({ de: dia, ate: dia, faturado: 0, previsto: 0 });
    const atual = semanas.at(-1)!;
    atual.ate = dia;
    atual.faturado += soma(doDia.filter((l) => l.concluido));
    atual.previsto += soma(doDia.filter((l) => !l.concluido));
  }
  return semanas;
}

export async function financeiro(bruto: string, agora = new Date()) {
  const mes = lerMes(bruto);
  const anterior = somaDias(`${mes}-01`, -1).slice(0, 7);
  const [ls, antes, faltas] = await Promise.all([
    lancamentos(mes),
    lancamentos(anterior),
    db.agendamento.count({ where: { inicio: doMes(mes), status: "FALTOU" } }),
  ]);
  const feitos = ls.filter((l) => l.concluido);
  const cortes = feitos.filter((l) => l.tipo === "cabelo");

  // Mês corrente compara com o anterior até o mesmo dia; mês fechado, com o anterior inteiro.
  const hoje = diaLocal(agora);
  const corte = hoje.startsWith(mes) ? hoje.slice(8) : "31";
  const faturadoAntes = soma(antes.filter((l) => l.concluido && diaLocal(l.inicio).slice(8) <= corte));
  const faturado = soma(feitos);
  return {
    mes,
    faturado,
    previsto: soma(ls),
    variacao: faturadoAntes && mes <= hoje ? faturado / faturadoAntes - 1 : null, // 0.12 = +12%
    cortes: cortes.length,
    tattoos: feitos.filter((l) => l.tipo === "tattoo").length,
    planosVendidos: feitos.filter((l) => l.tipo === "plano").length,
    sinais: soma(feitos.filter((l) => l.tipo === "sinal")),
    faltas,
    semanas: semanasDoMes(ls, mes),
    porPessoa: somaPor(feitos, (l) => l.profissional),
    porPagamento: somaPor(feitos.filter((l) => l.pagamento && l.pagamento !== "PLANO"), (l) => l.pagamento!),
  };
}

// O nome vem do site: começar com = + - @ viraria fórmula ao abrir no Excel.
const celula = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replaceAll('"', '""')}"`;

/** CSV pro Excel em português: ponto e vírgula, vírgula decimal e BOM pros acentos. */
export function planilha(ls: Lancamento[]) {
  const linhas = ls.map((l) => [
    ddmm(diaLocal(l.inicio)) + "/" + diaLocal(l.inicio).slice(0, 4),
    hora(l.inicio),
    l.tipo,
    l.cliente,
    l.oQue,
    l.profissional,
    l.concluido ? "concluído" : "marcado",
    l.pagamento?.toLowerCase() ?? "",
    (l.centavos / 100).toFixed(2).replace(".", ","),
  ]);
  const topo = ["Data", "Hora", "Tipo", "Cliente", "Serviço", "Com", "Situação", "Pagamento", "Valor"];
  return "\uFEFF" + [topo, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

export const planilhaDoMes = async (mes: string) => planilha(await lancamentos(lerMes(mes)));
