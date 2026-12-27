import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { diaLocal, emHora, somaDias, STATUS_ATIVOS } from "@/lib/horarios";
import { type DadosCliente, lerCliente, lerInteiro, lerTexto, Recusa } from "./comum";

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

// shortcut: "joao" não acha "João"; quando incomodar, ligar a extensão unaccent do Postgres.
function porBusca(busca: string): Prisma.ClienteWhereInput {
  const digitos = busca.replace(/\D/g, "");
  return busca
    ? {
        OR: [
          { nome: { contains: busca, mode: "insensitive" } },
          ...(digitos.length >= 3 ? [{ whatsapp: { contains: digitos } }] : []),
        ],
      }
    : {};
}

const CONCLUIDOS = { agendamentos: { where: { status: "CONCLUIDO" as const } } };

export async function listarClientes(p: { busca?: string; filtro?: Filtro; pagina?: number } = {}) {
  const agora = new Date();
  const todos = filtros(agora);
  const filtro = FILTROS.includes(p.filtro!) ? p.filtro! : "todos";
  const pagina = Math.max(1, Math.trunc(Number(p.pagina)) || 1);
  const where = { AND: [todos[filtro], porBusca(String(p.busca ?? "").trim())] };
  const [clientes, total, ...contagens] = await Promise.all([
    db.cliente.findMany({
      where,
      orderBy: [{ nome: "asc" }, { id: "asc" }],
      take: pagina * POR_PAGINA, // "ver mais" aumenta a lista
      include: {
        plano: true,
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
      const sessoes = pedidosTattoo.flatMap((x) => x.sessoes).toSorted((a, b) => +b.inicio - +a.inicio);
      return {
        ...c,
        visitas: _count.agendamentos + sessoes.filter((x) => x.concluida).length,
        ultimaVisita: agendamentos[0] ?? null,
        ultimaTattoo: sessoes[0] ?? null,
      };
    }),
  };
}

export async function fichaDoCliente(id: string) {
  const mes = diaLocal(new Date()).slice(0, 7);
  const cliente = await db.cliente.findUnique({
    where: { id: String(id) },
    include: {
      plano: true,
      _count: { select: CONCLUIDOS },
      agendamentos: {
        where: { status: "CONCLUIDO" },
        orderBy: { inicio: "desc" },
        take: 3,
        include: { servico: true, profissional: true },
      },
      pedidosTattoo: {
        select: {
          id: true,
          ideia: true,
          status: true,
          sessoes: { orderBy: { inicio: "desc" }, include: { profissional: true } },
        },
      },
    },
  });
  if (!cliente) return null;
  const [usados, porBarbeiro] = await Promise.all([
    db.agendamento.count({
      where: { clienteId: cliente.id, formaPagamento: "PLANO", status: "CONCLUIDO", inicio: doMes(mes) },
    }),
    db.agendamento.groupBy({
      by: ["profissionalId"],
      where: { clienteId: cliente.id, status: "CONCLUIDO" },
      _count: true,
      orderBy: { _count: { profissionalId: "desc" } },
      take: 1,
    }),
  ]);
  const costume = porBarbeiro[0] && (await db.profissional.findUnique({ where: { id: porBarbeiro[0].profissionalId } }));
  const { _count, agendamentos, ...resto } = cliente;
  const tattoos = cliente.pedidosTattoo.flatMap((x) => x.sessoes).filter((x) => x.concluida).length;
  return {
    ...resto,
    visitas: _count.agendamentos + tattoos,
    ultimasVisitas: agendamentos,
    costumaIrCom: costume?.nome ?? null,
    planoUsados: usados,
  };
}

/** Filtro de `inicio` pro mês "YYYY-MM". */
export function doMes(mes: string) {
  const proximo = somaDias(`${mes}-28`, 4).slice(0, 7);
  return { gte: emHora(`${mes}-01`, "00:00"), lt: emHora(`${proximo}-01`, "00:00") };
}

/** Quem faz aniversário de hoje até daqui a 6 dias. */
export async function aniversariantes(agora = new Date()) {
  const hoje = diaLocal(agora);
  const dias = Array.from({ length: 7 }, (_, n) => somaDias(hoje, n));
  const clientes = await db.cliente.findMany({
    where: { OR: dias.map((d) => ({ aniversarioMes: Number(d.slice(5, 7)), aniversarioDia: Number(d.slice(8)) })) },
    select: { id: true, nome: true, whatsapp: true, aniversarioDia: true, aniversarioMes: true },
  });
  return clientes
    .map((c) => ({
      ...c,
      dia: dias.find((d) => Number(d.slice(5, 7)) === c.aniversarioMes && Number(d.slice(8)) === c.aniversarioDia)!,
    }))
    .toSorted((a, b) => a.dia.localeCompare(b.dia));
}

export type EdicaoCliente = DadosCliente & { observacao?: string; planoId?: string | null; faltas?: number };

/** Sem id cria; com id edita. */
export async function salvarCliente(id: string | null, c: EdicaoCliente) {
  const planoId = c.planoId ? String(c.planoId) : null;
  if (planoId && !(await db.plano.findUnique({ where: { id: planoId } }))) throw new Recusa("Esse plano não existe mais.");
  const dados = {
    ...lerCliente(c),
    observacao: lerTexto(c.observacao, 0, 500, "Observação") || null,
    planoId,
    ...(c.faltas !== undefined && { faltas: lerInteiro(c.faltas, 0, 99, "Faltas") }),
  };
  const dono = await db.cliente.findUnique({ where: { whatsapp: dados.whatsapp } });
  if (dono && dono.id !== id) throw new Recusa(`Esse WhatsApp já é de ${dono.nome}.`);
  if (!id) return { id: (await db.cliente.create({ data: dados })).id };
  const { count } = await db.cliente.updateMany({ where: { id: String(id) }, data: dados });
  if (!count) throw new Recusa("Não achei esse cliente.");
  return { id: String(id) };
}
