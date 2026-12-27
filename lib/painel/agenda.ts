import { db } from "@/lib/db";
import type { FormaPagamento, Origem, StatusAgendamento } from "@/lib/generated/prisma/enums";
import { diaLocal, emHora, feriadosFechados, ocupacao, somaDias, STATUS_ATIVOS, vagas } from "@/lib/horarios";
import { aniversariantes } from "./clientes";
import {
  achaOuCriaCliente, type DadosCliente, encosta, lerConfig, lerDia, lerInicio, lerMes, lerOpcao, mensagemPara, MUDOU,
  periodo, quando, recusaSeBloqueado, Recusa,
} from "./comum";

const ATIVOS = { in: [...STATUS_ATIVOS] };
const NA_AGENDA = { in: ["PENDENTE", "CONFIRMADO", "CONCLUIDO", "FALTOU"] as StatusAgendamento[] };
export const PAGAMENTOS = ["PIX", "DINHEIRO", "DEBITO", "CREDITO", "PLANO"] as const satisfies FormaPagamento[];
const ORIGENS = ["WHATSAPP", "LIGOU", "PRESENCIAL"] as const satisfies Origem[];

const COM_TUDO = { cliente: { include: { plano: true } }, servico: true, profissional: true } as const;

/** Tudo que a agenda de cabelo precisa saber de um período, e a conta de vagas por barbeiro. */
async function carrega(de: string, ate: string) {
  const intervalo = encosta(periodo(de, ate));
  const [config, barbeiros, agendamentos, bloqueios, feriados] = await Promise.all([
    lerConfig(),
    db.profissional.findMany({ where: { funcao: "BARBEIRO", ativo: true }, orderBy: { nome: "asc" } }),
    db.agendamento.findMany({
      where: { status: NA_AGENDA, ...intervalo },
      include: COM_TUDO,
      orderBy: { inicio: "asc" },
    }),
    db.bloqueio.findMany({ where: intervalo, orderBy: { inicio: "asc" } }),
    feriadosFechados(db, de, ate),
  ]);
  const doBarbeiro = (id: string, dia: string) => ({
    dia,
    config,
    diasTrabalho: barbeiros.find((b) => b.id === id)?.diasTrabalho ?? [],
    agendamentos: agendamentos.filter((a) => a.profissionalId === id),
    bloqueios: [...bloqueios.filter((b) => !b.profissionalId || b.profissionalId === id), ...feriados],
  });
  return {
    config, barbeiros, agendamentos, bloqueios, feriados,
    vagas: (id: string, dia: string, duracaoMin = config.intervaloSlotsMin, menos?: string) => {
      const p = doBarbeiro(id, dia);
      return vagas({ ...p, duracaoMin, agendamentos: p.agendamentos.filter((a) => a.id !== menos) });
    },
    ocupacao: (id: string, dia: string) => {
      const p = doBarbeiro(id, dia);
      // Concluído também ocupou o dia.
      const agendamentos = p.agendamentos.map((a) => (a.status === "CONCLUIDO" ? { ...a, status: "CONFIRMADO" } : a));
      return ocupacao({ ...p, agendamentos });
    },
  };
}

/** Pedidos do site esperando aprovação, de hoje em diante. */
export async function pendentes() {
  const pedidos = await db.agendamento.findMany({
    where: { status: "PENDENTE", inicio: { gte: emHora(diaLocal(new Date()), "00:00") } },
    include: { ...COM_TUDO, cliente: { include: { _count: { select: { agendamentos: { where: { status: "CONCLUIDO" } } } } } } },
    orderBy: { inicio: "asc" },
  });
  return pedidos.map((p) => ({ ...p, clienteNovo: p.cliente._count.agendamentos === 0 }));
}

/** Números vermelhos do menu. */
export async function contadores() {
  const [cabelo, tattoo] = await Promise.all([
    db.agendamento.count({ where: { status: "PENDENTE", inicio: { gte: emHora(diaLocal(new Date()), "00:00") } } }),
    db.pedidoTattoo.count({ where: { status: "NOVO" } }),
  ]);
  return { cabelo, tattoo };
}

export async function agendaDoDia(bruto: string) {
  const dia = lerDia(bruto);
  const [a, daSemana] = await Promise.all([carrega(dia, dia), aniversariantes()]);
  const barbeiros = a.barbeiros.map((b) => ({ ...b, livres: a.vagas(b.id, dia) }));
  const contam = a.agendamentos.filter((x) => x.status !== "FALTOU");
  return {
    dia,
    config: a.config,
    feriado: a.feriados.length > 0,
    barbeiros,
    agendamentos: a.agendamentos,
    bloqueios: a.bloqueios,
    resumo: {
      marcados: contam.length,
      pendentes: contam.filter((x) => x.status === "PENDENTE").length,
      livres: barbeiros.reduce((n, b) => n + b.livres.length, 0),
      previstoCentavos: contam.reduce((n, x) => n + valorPrevisto(x), 0),
    },
    aniversariantes: daSemana,
  };
}

// shortcut: quem tem plano conta R$ 0 no previsto, mesmo num serviço fora do plano; se fizer diferença, ligar serviço a plano.
export const valorPrevisto = (x: {
  status: StatusAgendamento;
  formaPagamento: FormaPagamento | null;
  valorCentavos: number | null;
  cliente: { planoId: string | null };
}) => {
  const peloPlano = x.status === "CONCLUIDO" ? x.formaPagamento === "PLANO" : x.cliente.planoId !== null;
  return peloPlano ? 0 : (x.valorCentavos ?? 0);
};

/** As semanas inteiras (seg a dom) que cobrem o mês "YYYY-MM". */
export async function agendaDoMes(bruto: string) {
  const mes = lerMes(bruto);
  const primeiro = `${mes}-01`;
  const semana = (new Date(`${primeiro}T12:00:00Z`).getUTCDay() + 6) % 7;
  const dias: string[] = [];
  for (let d = somaDias(primeiro, -semana); d.slice(0, 7) <= mes || dias.length % 7; d = somaDias(d, 1)) dias.push(d);

  const [a, sessoes, feriados] = await Promise.all([
    carrega(dias[0], dias.at(-1)!),
    db.sessaoTattoo.findMany({ where: encosta(periodo(dias[0], dias.at(-1)!)), orderBy: { inicio: "asc" } }),
    db.feriado.findMany({ where: { dia: { gte: dias[0], lte: dias.at(-1)! } } }),
  ]);
  return {
    mes,
    abertaAte: somaDias(diaLocal(new Date()), a.config.janelaDias),
    dias: dias.map((dia) => {
      const doDia = a.agendamentos.filter((x) => diaLocal(x.inicio) === dia);
      return {
        dia,
        feriado: feriados.find((f) => f.dia === dia) ?? null,
        atendimentos: doDia.filter((x) => x.status !== "FALTOU").length,
        pendentes: doDia.filter((x) => x.status === "PENDENTE").length,
        tattoos: sessoes.filter((x) => diaLocal(x.inicio) === dia).map((x) => x.inicio),
        // ocupacao null = não abre
        barbeiros: a.barbeiros.map((b) => ({
          id: b.id,
          nome: b.nome,
          livres: a.vagas(b.id, dia).length,
          ocupacao: a.ocupacao(b.id, dia),
        })),
      };
    }),
  };
}

async function barbeiroEServico(profissionalId: string, servicoId: string) {
  const [profissional, servico] = await Promise.all([
    db.profissional.findFirst({ where: { id: String(profissionalId), funcao: "BARBEIRO", ativo: true } }),
    db.servico.findUnique({ where: { id: String(servicoId) } }), // fora do site também vale
  ]);
  if (!profissional || !servico) throw new Recusa("Escolhe o serviço e com quem.");
  return { profissional, servico };
}

/** Horários pra sugerir em "Novo horário", "Remarcar" e "Recusar". `menos` ignora o próprio agendamento. */
export async function horariosPraMarcar(profissionalId: string, servicoId: string, bruto: string, menos?: string) {
  const dia = lerDia(bruto);
  const { profissional, servico } = await barbeiroEServico(profissionalId, servicoId);
  const a = await carrega(dia, dia);
  return a.vagas(profissional.id, dia, servico.duracaoMin, menos);
}

export async function marcar(p: {
  cliente: { id: string } | DadosCliente;
  servicoId: string;
  profissionalId: string;
  dia: string;
  hora: string;
  origem: (typeof ORIGENS)[number];
}) {
  const inicio = lerInicio(p.dia, p.hora);
  const origem = lerOpcao(p.origem, ORIGENS, "Como marcou");
  const { profissional, servico } = await barbeiroEServico(p.profissionalId, p.servicoId);
  const fim = new Date(inicio.getTime() + servico.duracaoMin * 60_000);
  await recusaSeBloqueado(profissional.id, { inicio, fim });
  const cliente = await achaOuCriaCliente(p.cliente);
  const { id } = await db.agendamento.create({
    data: {
      clienteId: cliente.id,
      profissionalId: profissional.id,
      servicoId: servico.id,
      inicio,
      fim,
      origem,
      status: "CONFIRMADO",
      valorCentavos: servico.precoCentavos,
    },
  });
  return { id, whatsapp: await confirmacao(id) };
}

const busca = (id: string) => db.agendamento.findUniqueOrThrow({ where: { id: String(id) }, include: COM_TUDO });

async function confirmacao(id: string) {
  const a = await busca(id);
  return mensagemPara(
    a.cliente,
    `Teu horário tá confirmado: ${a.servico.nome} com ${a.profissional.nome}, ${quando(a.inicio)}. Te esperamos!`,
  );
}

// O status entra no filtro: duas pessoas clicando juntas não mudam o mesmo horário duas vezes.
async function muda(id: string, de: StatusAgendamento[], data: Parameters<typeof db.agendamento.updateMany>[0]["data"]) {
  const { count } = await db.agendamento.updateMany({ where: { id: String(id), status: { in: de } }, data });
  if (!count) throw new Recusa(MUDOU);
}

export async function aprovar(id: string) {
  await muda(id, ["PENDENTE"], { status: "CONFIRMADO" });
  return { whatsapp: await confirmacao(id) };
}

/** Recusar libera o horário. `sugestao` (ISO) entra na mensagem; a pessoa ainda pode editar no WhatsApp. */
export async function recusar(id: string, sugestao?: string) {
  const outro = sugestao ? new Date(String(sugestao)) : null;
  if (outro && Number.isNaN(+outro)) throw new Recusa("Escolhe um horário válido pra sugerir.");
  await muda(id, ["PENDENTE"], { status: "RECUSADO" });
  const a = await busca(id);
  const convite = outro
    ? `mas o ${a.profissional.nome} tem ${quando(outro)}. Fica bom pra ti? É só responder aqui.`
    : "me chama aqui que a gente acha outro.";
  return { whatsapp: mensagemPara(a.cliente, `O horário de ${quando(a.inicio)} não vai dar, ${convite}`) };
}

/** Muda o horário mantendo a duração. Pedido do site remarcado pela casa já fica confirmado. */
export async function remarcar(id: string, dia: string, hhmm: string) {
  const inicio = lerInicio(dia, hhmm);
  const a = await db.agendamento.findUnique({ where: { id: String(id) } });
  if (!a) throw new Recusa(MUDOU);
  const fim = new Date(inicio.getTime() + (a.fim.getTime() - a.inicio.getTime()));
  await recusaSeBloqueado(a.profissionalId, { inicio, fim });
  await muda(id, [...STATUS_ATIVOS], { inicio, fim, status: "CONFIRMADO" });
  return { whatsapp: await confirmacao(id) };
}

/** Só o que foi concluído conta como faturado. Concluir de novo corrige a forma de pagamento. */
export async function concluir(id: string, pagamento: FormaPagamento) {
  const formaPagamento = lerOpcao(pagamento, PAGAMENTOS, "Como pagou");
  const a = await db.agendamento.findUnique({ where: { id: String(id) }, include: { cliente: true } });
  if (!a) throw new Recusa(MUDOU);
  if (a.inicio > new Date()) throw new Recusa("Esse horário ainda não começou.");
  if (formaPagamento === "PLANO" && !a.cliente.planoId) throw new Recusa("Esse cliente não tem plano.");
  await muda(id, ["CONFIRMADO", "CONCLUIDO"], { status: "CONCLUIDO", formaPagamento });
}

export async function naoVeio(id: string) {
  await db.$transaction(async (tx) => {
    const { count } = await tx.agendamento.updateMany({
      where: { id: String(id), status: "CONFIRMADO", inicio: { lte: new Date() } },
      data: { status: "FALTOU" },
    });
    if (!count) throw new Recusa("Só dá pra marcar falta em horário confirmado que já começou.");
    await tx.cliente.updateMany({
      where: { agendamentos: { some: { id: String(id) } } },
      data: { faltas: { increment: 1 } },
    });
  });
}

export async function cancelar(id: string) {
  await muda(id, [...STATUS_ATIVOS], { status: "CANCELADO" });
}

/** Quem já está marcado (cabelo e tattoo) num intervalo: aparece antes e depois de bloquear. */
export async function marcadosEm(profissionalId: string | null, p: { inicio: Date; fim: Date }) {
  const where = { ...(profissionalId && { profissionalId }), ...encosta(p) };
  const [cabelo, tattoo] = await Promise.all([
    db.agendamento.findMany({ where: { ...where, status: ATIVOS }, include: COM_TUDO, orderBy: { inicio: "asc" } }),
    db.sessaoTattoo.findMany({
      where: { ...where, concluida: false },
      include: { profissional: true, pedido: { select: { ideia: true, cliente: true } } },
      orderBy: { inicio: "asc" },
    }),
  ]);
  const remarcar = (x: { inicio: Date }) =>
    `Precisei mexer na agenda e o teu horário de ${quando(x.inicio)} não vai dar. Qual outro dia fica bom pra ti?`;
  return [
    ...cabelo.map((x) => ({ tipo: "cabelo" as const, id: x.id, inicio: x.inicio, nome: x.cliente.nome, oQue: x.servico.nome, whatsapp: mensagemPara(x.cliente, remarcar(x)) })),
    ...tattoo.map((x) => ({ tipo: "tattoo" as const, id: x.id, inicio: x.inicio, nome: x.pedido.cliente.nome, oQue: x.pedido.ideia, whatsapp: mensagemPara(x.pedido.cliente, remarcar(x)) })),
  ];
}
