import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { diaLocal, emHora, somaDias, STATUS_ATIVOS } from "@/lib/horarios";
import { type DadosCliente, lerCliente, lerInteiro, lerTexto, Recusa } from "./comum";
import { cortesDoPlano } from "./planos";

export const FILTROS = ["todos", "aniversario", "sumidos", "falta"] as const;
export type Filtro = (typeof FILTROS)[number];
const POR_PAGINA = 10;

function filtros(agora: Date): Record<Filtro, Prisma.ClienteWhereInput> {
  const limite = new Date(agora.getTime() - 60 * 86_400_000);
  return {
    todos: {},
    aniversario: { aniversarioMes: Number(diaLocal(agora).slice(5, 7)) },
    // Já veio, mas não nos últimos 60 dias, e não tem nada marcado.
    sumidos: {
      AND: [
        {
          OR: [
            { agendamentos: { some: { status: "CONCLUIDO" } } },
            { pedidosTattoo: { some: { sessoes: { some: { concluida: true } } } } },
          ],
        },
      ],
      agendamentos: {
        none: {
          OR: [
            { status: "CONCLUIDO", inicio: { gte: limite } },
            { status: { in: [...STATUS_ATIVOS] }, inicio: { gte: agora } },
          ],
        },
      },
      pedidosTattoo: { none: { sessoes: { some: { inicio: { gte: limite } } } } },
    },
    falta: { faltas: { gt: 0 } },
  };
}

/** Pedaço do nome (com ou sem acento) ou do número. */
async function porBusca(busca: string): Promise<Prisma.ClienteWhereInput> {
  if (!busca) return {};
  const digitos = busca.replace(/\D/g, "");
  const nome = busca.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const achados = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Cliente" WHERE position(${nome} in lower(translate(nome,
      'ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç', 'AAAAEEIOOOUUCaaaaeeiooouuc'))) > 0`;
  return {
    OR: [{ id: { in: achados.map((c) => c.id) } }, ...(digitos.length >= 3 ? [{ whatsapp: { contains: digitos } }] : [])],
  };
}

/** Os 7 dias a partir de hoje, e em qual deles o cliente faz aniversário. */
const proximosDias = (agora: Date) => Array.from({ length: 7 }, (_, n) => somaDias(diaLocal(agora), n));
type Aniversario = { aniversarioDia: number | null; aniversarioMes: number | null };
const aniversarioEm = (c: Aniversario, dias: string[]) =>
  dias.find((d) => Number(d.slice(5, 7)) === c.aniversarioMes && Number(d.slice(8)) === c.aniversarioDia) ?? null;

const CONCLUIDOS = { agendamentos: { where: { status: "CONCLUIDO" as const } } };

export async function listarClientes(p: { busca?: string; filtro?: Filtro; pagina?: number } = {}) {
  const agora = new Date();
  const todos = filtros(agora);
  const dias = proximosDias(agora);
  const filtro = FILTROS.includes(p.filtro!) ? p.filtro! : "todos";
  const pagina = Math.max(1, Math.min(1000, Math.trunc(Number(p.pagina)) || 1));
  const where = { AND: [todos[filtro], await porBusca(String(p.busca ?? "").trim().slice(0, 80))] };
  const [clientes, total, ...contagens] = await Promise.all([
    db.cliente.findMany({
      where,
      orderBy: [{ nome: "asc" }, { id: "asc" }],
      take: pagina * POR_PAGINA, // "ver mais" aumenta a lista
      include: {
        _count: { select: CONCLUIDOS },
        agendamentos: {
          where: { status: "CONCLUIDO" },
          orderBy: { inicio: "desc" },
          take: 1,
          include: { servico: true, profissional: true },
        },
        pedidosTattoo: {
          select: { sessoes: { select: { inicio: true, concluida: true, profissional: { select: { nome: true } } } } },
        },
      },
    }),
    db.cliente.count({ where }),
    ...FILTROS.map((f) => db.cliente.count({ where: todos[f] })),
  ]);
  return {
    total,
    contagens: Object.fromEntries(FILTROS.map((f, i) => [f, contagens[i]])) as Record<Filtro, number>,
    clientes: clientes.map(({ agendamentos, pedidosTattoo, _count, ...c }) => {
      const sessoes = pedidosTattoo.flatMap((x) => x.sessoes).filter((x) => x.concluida).toSorted((a, b) => +b.inicio - +a.inicio);
      return {
        ...c,
        aniversario: aniversarioEm(c, dias),
        visitas: _count.agendamentos + sessoes.length,
        ultimaVisita: agendamentos[0] ?? null,
        ultimaTattoo: sessoes[0] ?? null,
      };
    }),
  };
}

// shortcut: mostra os últimos 50 horários; se alguém precisar de mais, pôr "ver mais" no histórico.
const HISTORICO_MAX = 50;

export async function fichaDoCliente(id: string) {
  const cliente = await db.cliente.findUnique({
    where: { id: String(id) },
    include: {
      vendasPlano: {
        include: { plano: true, _count: { select: { agendamentos: true } } },
        orderBy: { vendidoEm: "asc" },
      },
      _count: { select: CONCLUIDOS },
      agendamentos: {
        orderBy: { inicio: "desc" },
        take: HISTORICO_MAX,
        include: { servico: true, profissional: true },
      },
      pedidosTattoo: {
        select: {
          id: true,
          ideia: true,
          status: true,
          sessoes: { orderBy: { inicio: "desc" }, include: { profissional: true } },
          desmarcadas: { include: { profissional: true } },
        },
      },
    },
  });
  if (!cliente) return null;
  const [planos, porBarbeiro] = await Promise.all([
    cortesDoPlano([cliente.id]),
    db.agendamento.groupBy({
      by: ["profissionalId"],
      where: { clienteId: cliente.id, status: "CONCLUIDO" },
      _count: true,
      orderBy: { _count: { profissionalId: "desc" } },
      take: 1,
    }),
  ]);
  const costume = porBarbeiro[0] && (await db.profissional.findUnique({ where: { id: porBarbeiro[0].profissionalId } }));
  const { _count, agendamentos, vendasPlano, ...resto } = cliente;
  const tattoos = cliente.pedidosTattoo.flatMap((p) => p.sessoes.map((x) => ({ ...x, ideia: p.ideia })));
  const desmarcadas = cliente.pedidosTattoo.flatMap((p) => p.desmarcadas.map((x) => ({ ...x, ideia: p.ideia })));
  const historico = [
    ...agendamentos.map((x) => ({
      id: x.id,
      tattoo: false,
      inicio: x.inicio,
      oQue: x.servico.nome,
      com: x.profissional.nome,
      status: x.status as string,
      valorCentavos: x.valorCentavos,
      plano: planos.get(x.id) ?? null,
    })),
    ...tattoos.map((x) => ({
      id: x.id,
      tattoo: true,
      inicio: x.inicio,
      oQue: x.ideia,
      com: x.profissional.nome,
      status: x.concluida ? "CONCLUIDO" : x.sinalPago ? "CONFIRMADO" : "ESPERANDO_SINAL",
      valorCentavos: x.valorCentavos,
      plano: null,
    })),
    ...desmarcadas.map((x) => ({
      id: x.id,
      tattoo: true,
      inicio: x.inicio,
      oQue: x.ideia,
      com: x.profissional.nome,
      status: x.sinalPago ? "CANCELADO_COM_SINAL" : "CANCELADO",
      valorCentavos: x.valorCentavos,
      plano: null,
    })),
  ];
  return {
    ...resto,
    aniversario: aniversarioEm(cliente, proximosDias(new Date())),
    visitas: _count.agendamentos + tattoos.filter((x) => x.concluida).length,
    historico: historico.toSorted((a, b) => +b.inicio - +a.inicio).slice(0, HISTORICO_MAX),
    costumaIrCom: costume?.nome ?? null,
    // "4 cortes · 2 usados"; o que está valendo é o primeiro com saldo
    vendasPlano: vendasPlano.map(({ _count: c, ...v }) => ({ ...v, usados: c.agendamentos })),
  };
}

/** Filtro de `inicio` pro mês "YYYY-MM". */
export function doMes(mes: string) {
  const proximo = somaDias(`${mes}-28`, 4).slice(0, 7);
  return { gte: emHora(`${mes}-01`, "00:00"), lt: emHora(`${proximo}-01`, "00:00") };
}

/** Quem faz aniversário de hoje até daqui a 6 dias. */
export async function aniversariantes(agora = new Date()) {
  const dias = proximosDias(agora);
  const clientes = await db.cliente.findMany({
    where: { OR: dias.map((d) => ({ aniversarioMes: Number(d.slice(5, 7)), aniversarioDia: Number(d.slice(8)) })) },
    select: { id: true, nome: true, whatsapp: true, aniversarioDia: true, aniversarioMes: true },
  });
  return clientes
    .map((c) => ({ ...c, dia: aniversarioEm(c, dias)! }))
    .toSorted((a, b) => a.dia.localeCompare(b.dia));
}

export type EdicaoCliente = DadosCliente & { observacao?: string; faltas?: number };

/** Sem id cria; com id edita. */
export async function salvarCliente(id: string | null, c: EdicaoCliente) {
  const dados = {
    ...lerCliente(c),
    observacao: lerTexto(c.observacao, 0, 500, "Observação") || null,
    ...(c.faltas !== undefined && { faltas: lerInteiro(c.faltas, 0, 99, "Faltas") }),
  };
  const dono = await db.cliente.findUnique({ where: { whatsapp: dados.whatsapp } });
  if (dono && dono.id !== id) throw new Recusa(`Esse WhatsApp já é de ${dono.nome}.`);
  if (!id) return { id: (await db.cliente.create({ data: dados })).id };
  const { count } = await db.cliente.updateMany({ where: { id: String(id) }, data: dados });
  if (!count) throw new Recusa("Não achei esse cliente.");
  return { id: String(id) };
}
