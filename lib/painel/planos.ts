import { db } from "@/lib/db";
import type { FormaPagamento } from "@/lib/generated/prisma/enums";
import { STATUS_ATIVOS } from "@/lib/horarios";
import { lerOpcao, MUDOU, Recusa } from "./comum";

export const PAGAMENTOS = ["PIX", "DINHEIRO", "DEBITO", "CREDITO"] as const satisfies FormaPagamento[];

/** Vende o plano: entra no faturado hoje. O preço e os cortes ficam como estavam no dia da venda. */
export async function venderPlano(clienteId: string, planoId: string, pagamento: FormaPagamento) {
  const formaPagamento = lerOpcao(pagamento, PAGAMENTOS, "Como pagou");
  const [cliente, plano] = await Promise.all([
    db.cliente.findUnique({ where: { id: String(clienteId) } }),
    db.plano.findUnique({ where: { id: String(planoId) } }),
  ]);
  if (!cliente || !plano) throw new Recusa("Escolhe o cliente e o plano.");
  if (plano.cortes < 1) throw new Recusa("Diz quantos cortes esse plano tem em Serviços & preços.");
  const { id } = await db.vendaPlano.create({
    data: {
      clienteId: cliente.id,
      planoId: plano.id,
      cortes: plano.cortes,
      valorCentavos: plano.precoCentavos,
      formaPagamento,
      vendidoEm: new Date(),
    },
  });
  return { id };
}

/** Venda feita por engano: só some se nenhum corte foi usado. */
export async function desfazerVenda(id: string) {
  const { count } = await db.vendaPlano.deleteMany({ where: { id: String(id), agendamentos: { none: {} } } });
  if (!count) throw new Recusa("Esse plano já tem corte usado.");
}

/** Conclui gastando um corte do plano mais antigo que ainda tem saldo. */
export async function concluirPeloPlano(agendamentoId: string, clienteId: string) {
  await db.$transaction(async (tx) => {
    // Trava o cliente: dois cortes concluídos juntos não gastam o mesmo saldo.
    await tx.$queryRaw`SELECT 1 FROM "Cliente" WHERE id = ${clienteId} FOR UPDATE`;
    const vendas = await tx.vendaPlano.findMany({
      where: { clienteId },
      include: { agendamentos: { where: { id: { not: agendamentoId } }, select: { id: true } } },
      orderBy: { vendidoEm: "asc" },
    });
    const venda = vendas.find((v) => v.agendamentos.length < v.cortes);
    if (!venda) throw new Recusa("Esse cliente não tem corte sobrando no plano.");
    const { count } = await tx.agendamento.updateMany({
      where: { id: agendamentoId, status: { in: ["CONFIRMADO", "CONCLUIDO"] } },
      data: { status: "CONCLUIDO", formaPagamento: "PLANO", vendaPlanoId: venda.id },
    });
    if (!count) throw new Recusa(MUDOU);
  });
}

export type CorteDoPlano = { plano: string; numero: number; total: number };

/**
 * "Corte do plano 1/3" de cada agendamento desses clientes. Concluídos usam a venda gravada;
 * os que ainda vêm pegam os próximos números, na ordem da agenda, enquanto houver saldo.
 */
export async function cortesDoPlano(clienteIds: string[]) {
  const [vendas, marcados] = await Promise.all([
    db.vendaPlano.findMany({
      where: { clienteId: { in: clienteIds } },
      include: { plano: true, agendamentos: { select: { id: true }, orderBy: { inicio: "asc" } } },
      orderBy: { vendidoEm: "asc" },
    }),
    // shortcut: plano só cobre serviço com "corte" no nome; se a casa criar outro, ligar serviço a plano no banco.
    db.agendamento.findMany({
      where: {
        clienteId: { in: clienteIds },
        status: { in: [...STATUS_ATIVOS] },
        servico: { nome: { contains: "corte", mode: "insensitive" } },
      },
      select: { id: true, clienteId: true },
      orderBy: { inicio: "asc" },
    }),
  ]);
  const cortes = new Map<string, CorteDoPlano>();
  const fila = new Map(clienteIds.map((id) => [id, marcados.filter((a) => a.clienteId === id)]));
  for (const v of vendas) {
    const daVenda = [...v.agendamentos, ...fila.get(v.clienteId)!.splice(0, Math.max(0, v.cortes - v.agendamentos.length))];
    daVenda.forEach((a, i) => cortes.set(a.id, { plano: v.plano.nome, numero: i + 1, total: v.cortes }));
  }
  return cortes;
}
