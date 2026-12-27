import { db } from "@/lib/db";
import type { FormaPagamento, StatusPedidoTattoo } from "@/lib/generated/prisma/enums";
import { reais } from "@/lib/formato";
import { diaLocal, somaDias } from "@/lib/horarios";
import { LOCAIS } from "@/lib/orcamento";
import { PAGAMENTOS } from "./agenda";
import {
  achaOuCriaCliente, type DadosCliente, encosta, lerCentavos, lerConfig, lerDia, lerInicio, lerInteiro, lerOpcao,
  lerTexto, mensagemPara, MUDOU, periodo, quando, recusaSeBloqueado, Recusa,
} from "./comum";

const ETAPAS = ["NOVO", "EM_CONVERSA", "ESPERANDO_SINAL", "MARCADO"] as const satisfies StatusPedidoTattoo[];

// Sem fotoUrl: são até 800 KB cada. A imagem vem de /orcar/foto/[id].
const SEM_FOTO = { omit: { fotoUrl: true }, include: { cliente: true } } as const;

/** Segunda a domingo da semana que tem esse dia. */
export async function semanaDeTattoo(bruto: string) {
  const dia = lerDia(bruto);
  const segunda = somaDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
  const domingo = somaDias(segunda, 6);
  const intervalo = encosta(periodo(segunda, domingo));
  const [sessoes, bloqueios, feriados] = await Promise.all([
    db.sessaoTattoo.findMany({
      where: intervalo,
      orderBy: { inicio: "asc" },
      include: {
        profissional: true,
        pedido: { ...SEM_FOTO, include: { cliente: true, sessoes: { select: { id: true }, orderBy: { inicio: "asc" } } } },
      },
    }),
    db.bloqueio.findMany({ where: { OR: [{ profissionalId: null }, { profissional: { funcao: "TATUADOR" } }], ...intervalo } }),
    db.feriado.findMany({ where: { dia: { gte: segunda, lte: domingo } } }),
  ]);
  return {
    dias: Array.from({ length: 7 }, (_, n) => somaDias(segunda, n)).map((d) => ({
      dia: d,
      feriado: feriados.find((f) => f.dia === d) ?? null,
      sessoes: sessoes
        .filter((x) => diaLocal(x.inicio) === d)
        // "sessão 3 de 4"
        .map((x) => ({ ...x, numero: x.pedido.sessoes.findIndex((y) => y.id === x.id) + 1 })),
    })),
    bloqueios,
    esperandoSinal: sessoes.filter((x) => !x.sinalPago && !x.concluida).length,
  };
}

/** Quadro de orçamentos. Marcado some do quadro na semana seguinte à última sessão. */
export async function orcamentos() {
  const hoje = diaLocal(new Date());
  const segunda = somaDias(hoje, -((new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7));
  const [pedidos, comFoto, config] = await Promise.all([
    db.pedidoTattoo.findMany({
      where: {
        OR: [
          { status: { not: "MARCADO" } },
          { sessoes: { none: {} } },
          { sessoes: { some: { inicio: { gte: periodo(segunda, segunda).inicio } } } },
        ],
      },
      omit: { fotoUrl: true },
      include: { cliente: true, sessoes: { orderBy: { inicio: "asc" } } },
      orderBy: { criadoEm: "desc" },
    }),
    db.pedidoTattoo.findMany({ where: { fotoUrl: { not: null } }, select: { id: true } }),
    lerConfig(),
  ]);
  const fotos = new Set(comFoto.map((p) => p.id));
  const sinal = config.sinalCentavos ? ` de ${reais(config.sinalCentavos)}` : "";
  return ETAPAS.map((status) => ({
    status,
    pedidos: pedidos
      .filter((p) => p.status === status)
      .map((p) => ({
        ...p,
        foto: fotos.has(p.id) ? `/orcar/foto/${p.id}` : null,
        whatsapp: mensagemPara(
          p.cliente,
          status === "ESPERANDO_SINAL"
            ? `Pra garantir a tua sessão${p.sessoes[0] ? ` de ${quando(p.sessoes[0].inicio)}` : ""}, falta o sinal${sinal}. Pode ser por Pix?`
            : `Vi teu pedido de tattoo: ${p.ideia}. Bora conversar?`,
        ),
      })),
  }));
}

export async function moverPedido(id: string, etapa: StatusPedidoTattoo) {
  const status = lerOpcao(etapa, ETAPAS, "Etapa");
  const { count } = await db.pedidoTattoo.updateMany({ where: { id: String(id) }, data: { status } });
  if (!count) throw new Recusa(MUDOU);
}

type NovoPedido = {
  cliente: { id: string } | DadosCliente;
  ideia: string;
  localCorpo: string;
  tamanho: string;
  colorida: boolean;
  primeiraTattoo: boolean;
};

/** Marca sessão num orçamento que já existe (`pedidoId`) ou num trabalho combinado por fora (`pedido`). */
export async function marcarSessao(p: {
  pedidoId?: string;
  pedido?: NovoPedido;
  profissionalId: string;
  dia: string;
  hora: string;
  duracaoMin: number;
  valorCentavos?: number;
  sinalPago: boolean;
  sessoesTotal?: number;
}) {
  const inicio = lerInicio(p.dia, p.hora);
  const fim = new Date(inicio.getTime() + lerInteiro(p.duracaoMin, 15, 720, "Duração em minutos") * 60_000);
  const sinalPago = p.sinalPago === true;
  const valorCentavos = p.valorCentavos === undefined ? null : lerCentavos(p.valorCentavos);
  const sessoesTotal = p.sessoesTotal === undefined ? undefined : lerInteiro(p.sessoesTotal, 1, 50, "Sessões");
  const tatuador = await db.profissional.findFirst({
    where: { id: String(p.profissionalId), funcao: "TATUADOR", ativo: true },
  });
  if (!tatuador) throw new Recusa("Escolhe com quem é a sessão.");
  await recusaSeBloqueado(tatuador.id, { inicio, fim });

  let novo: Omit<NovoPedido, "cliente"> & { clienteId: string } | undefined;
  if (p.pedido) {
    const dados = {
      ideia: lerTexto(p.pedido.ideia, 3, 1000, "Ideia"),
      localCorpo: lerOpcao(p.pedido.localCorpo, LOCAIS, "Lugar do corpo"),
      tamanho: lerTexto(p.pedido.tamanho, 1, 30, "Tamanho"),
      colorida: p.pedido.colorida === true,
      primeiraTattoo: p.pedido.primeiraTattoo === true,
    };
    novo = { ...dados, clienteId: (await achaOuCriaCliente(p.pedido.cliente)).id };
  } else if (!(await db.pedidoTattoo.findUnique({ where: { id: String(p.pedidoId) }, select: { id: true } })))
    throw new Recusa("Não achei esse orçamento.");

  // Se o horário já for de outra sessão, a transação desfaz também o pedido novo.
  const sessao = await db.$transaction(async (tx) => {
    const pedidoId = novo ? (await tx.pedidoTattoo.create({ data: novo })).id : String(p.pedidoId);
    await tx.pedidoTattoo.update({
      where: { id: pedidoId },
      data: { sessoesTotal, status: sinalPago ? "MARCADO" : "ESPERANDO_SINAL" },
    });
    return tx.sessaoTattoo.create({
      data: { pedidoId, profissionalId: tatuador.id, inicio, fim, sinalPago, valorCentavos },
    });
  });
  return { id: sessao.id, whatsapp: await confirmacao(sessao.id) };
}

async function confirmacao(id: string) {
  const s = await db.sessaoTattoo.findUniqueOrThrow({
    where: { id: String(id) },
    include: { profissional: true, pedido: SEM_FOTO },
  });
  return mensagemPara(s.pedido.cliente, `Tua sessão com o ${s.profissional.nome} ficou pra ${quando(s.inicio)}.`);
}

async function abertaOuRecusa(id: string) {
  const s = await db.sessaoTattoo.findUnique({ where: { id: String(id) } });
  if (!s || s.concluida) throw new Recusa(MUDOU);
  return s;
}

export async function remarcarSessao(id: string, dia: string, hhmm: string) {
  const inicio = lerInicio(dia, hhmm);
  const s = await abertaOuRecusa(id);
  const fim = new Date(inicio.getTime() + (s.fim.getTime() - s.inicio.getTime()));
  await recusaSeBloqueado(s.profissionalId, { inicio, fim });
  await db.sessaoTattoo.update({ where: { id: s.id }, data: { inicio, fim } });
  return { whatsapp: await confirmacao(s.id) };
}

export async function sinalPago(id: string) {
  const s = await abertaOuRecusa(id);
  await db.sessaoTattoo.update({
    where: { id: s.id },
    data: { sinalPago: true, pedido: { update: { status: "MARCADO" } } },
  });
}

/** Valor cheio da sessão, com o sinal junto. Concluir de novo corrige valor e pagamento. */
export async function concluirSessao(id: string, valorCentavos: number, pagamento: FormaPagamento) {
  const formaPagamento = lerOpcao(pagamento, PAGAMENTOS.filter((x) => x !== "PLANO"), "Como pagou");
  const { count } = await db.sessaoTattoo.updateMany({
    where: { id: String(id), inicio: { lte: new Date() } },
    data: { concluida: true, sinalPago: true, valorCentavos: lerCentavos(valorCentavos), formaPagamento },
  });
  if (!count) throw new Recusa("Essa sessão ainda não começou.");
}

/** Sessão desmarcada sai da agenda; sem outra sessão, o orçamento volta pra conversa. */
export async function cancelarSessao(id: string) {
  const s = await abertaOuRecusa(id);
  await db.$transaction([
    db.sessaoTattoo.delete({ where: { id: s.id } }),
    db.pedidoTattoo.updateMany({ where: { id: s.pedidoId, sessoes: { none: {} } }, data: { status: "EM_CONVERSA" } }),
  ]);
}

