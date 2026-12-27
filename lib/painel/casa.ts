import { db } from "@/lib/db";
import type { Funcao } from "@/lib/generated/prisma/enums";
import { diaLocal, emHora, somaDias } from "@/lib/horarios";
import { marcadosEm } from "./agenda";
import {
  lerCentavos, lerConfig, lerDia, lerHora, lerInteiro, lerOpcao, lerTexto, lerWhatsapp, periodo, Recusa,
} from "./comum";

/** Tela "Serviços & preços". */
export async function casa() {
  const [config, servicos, planos, equipe] = await Promise.all([
    lerConfig(),
    db.servico.findMany({ orderBy: { id: "asc" } }),
    db.plano.findMany({ orderBy: { id: "asc" } }),
    db.profissional.findMany({ orderBy: [{ funcao: "asc" }, { nome: "asc" }] }),
  ]);
  return { config, servicos, planos, equipe };
}

export type EdicaoCasa = {
  servicos: { id?: string; nome: string; duracaoMin: number; precoCentavos: number; ativoSite: boolean }[];
  planos: { id?: string; nome: string; inclui: string; cortes: number; precoCentavos: number; ativo: boolean }[];
  equipe: { id?: string; nome: string; funcao: Funcao; whatsapp?: string | null; diasTrabalho: number[]; ativo: boolean }[];
  config: {
    semana: [string, string];
    sabado: [string, string];
    almocoInicio: string;
    almocoFim: string;
    antecedenciaMinDias: number;
    janelaDias: number;
    toleranciaMin: number;
    faltasParaCobrar: number;
    precisaAprovacao: boolean;
    sinalCentavos: number | null;
    parcelasMax: number;
  };
};

function lerConfigNova(c: EdicaoCasa["config"]) {
  const faixa = (par: [string, string]): [string, string] => {
    const [abre, fecha] = [lerHora(par?.[0]), lerHora(par?.[1])];
    if (abre >= fecha) throw new Recusa("A casa tem que abrir antes de fechar.");
    return [abre, fecha];
  };
  const [semana, sabado] = [faixa(c.semana), faixa(c.sabado)];
  const [almocoInicio, almocoFim] = [lerHora(c.almocoInicio), lerHora(c.almocoFim)];
  if (almocoInicio > almocoFim) throw new Recusa("O almoço tem que começar antes de terminar.");
  const antecedenciaMinDias = lerInteiro(c.antecedenciaMinDias, 0, 30, "Antecedência mínima");
  return {
    horarios: { 1: semana, 2: semana, 3: semana, 4: semana, 5: semana, 6: sabado },
    almocoInicio,
    almocoFim,
    antecedenciaMinDias,
    janelaDias: lerInteiro(c.janelaDias, Math.max(1, antecedenciaMinDias), 180, "Agenda aberta até"),
    toleranciaMin: lerInteiro(c.toleranciaMin, 0, 60, "Tolerância"),
    faltasParaCobrar: lerInteiro(c.faltasParaCobrar, 1, 20, "Faltas antes de cobrar"),
    precisaAprovacao: c.precisaAprovacao === true,
    sinalCentavos: c.sinalCentavos === null ? null : lerCentavos(c.sinalCentavos, "Sinal em centavos"),
    parcelasMax: lerInteiro(c.parcelasMax, 2, 12, "Parcelas"),
  };
}

/** "Salvar alterações" grava a tela toda de uma vez: ou vai tudo, ou nada. Linha sem id é nova. */
export async function salvarCasa(p: EdicaoCasa) {
  const config = lerConfigNova(p.config);
  const servicos = p.servicos.map((s) => ({
    id: s.id,
    dados: {
      nome: lerTexto(s.nome, 2, 40, "Serviço"),
      duracaoMin: lerInteiro(s.duracaoMin, 5, 480, "Duração em minutos"),
      precoCentavos: lerCentavos(s.precoCentavos, "Preço em centavos"),
      ativoSite: s.ativoSite === true,
    },
  }));
  const planos = p.planos.map((x) => ({
    id: x.id,
    dados: {
      nome: lerTexto(x.nome, 2, 40, "Plano"),
      inclui: lerTexto(x.inclui, 2, 80, "O que o plano inclui"),
      cortes: lerInteiro(x.cortes, 1, 31, "Cortes por mês"),
      precoCentavos: lerCentavos(x.precoCentavos, "Preço em centavos"),
      ativo: x.ativo === true,
    },
  }));
  const equipe = p.equipe.map((x) => ({
    id: x.id,
    dados: {
      nome: lerTexto(x.nome, 2, 40, "Nome"),
      funcao: lerOpcao(x.funcao, ["BARBEIRO", "TATUADOR"], "Função"),
      whatsapp: x.whatsapp ? lerWhatsapp(x.whatsapp) : null,
      diasTrabalho: [...new Set(x.diasTrabalho.map((d) => lerInteiro(d, 0, 6, "Dias de trabalho")))].sort(),
      ativo: x.ativo === true,
    },
  }));
  for (const lista of [servicos, planos, equipe])
    if (new Set(lista.map((x) => x.dados.nome)).size < lista.length) throw new Recusa("Tem dois com o mesmo nome.");

  if (!equipe.some(({ dados: x }) => x.ativo && x.funcao === "TATUADOR" && x.whatsapp))
    throw new Recusa("Os orçamentos do site vão pro WhatsApp do tatuador: deixa um ativo, com o número preenchido.");
  const agora = new Date();
  for (const { id, dados } of equipe) {
    if (!id || dados.ativo) continue;
    // Quem sai da equipe some da agenda, e os clientes marcados sumiriam junto.
    const marcados = await marcadosEm(String(id), { inicio: agora, fim: emHora(somaDias(diaLocal(agora), 730), "00:00") });
    if (marcados.length) throw new Recusa(`${dados.nome} ainda tem ${marcados.length} na agenda. Remarca antes de desligar.`);
  }

  // shortcut: quem salva por último ganha; se duas pessoas passarem a editar juntas, conferir a versão antes.
  await db.$transaction(async (tx) => {
    await tx.configCasa.update({ where: { id: 1 }, data: config });
    for (const { id, dados } of servicos)
      await (id ? tx.servico.update({ where: { id: String(id) }, data: dados }) : tx.servico.create({ data: dados }));
    for (const { id, dados } of planos)
      await (id ? tx.plano.update({ where: { id: String(id) }, data: dados }) : tx.plano.create({ data: dados }));
    for (const { id, dados } of equipe)
      await (id ? tx.profissional.update({ where: { id: String(id) }, data: dados }) : tx.profissional.create({ data: dados }));
  });
  return casa();
}

export type NovoBloqueio = {
  profissionalId: string | null; // null = a casa toda
  dia: string;
  ateDia?: string; // "vários dias"
  das?: string; // sem horário = dia inteiro
  ate?: string;
  motivo?: string;
};

function lerBloqueio(b: NovoBloqueio) {
  const dia = lerDia(b.dia);
  const ateDia = b.ateDia ? lerDia(b.ateDia) : dia;
  const intervalo = b.das
    ? { inicio: emHora(dia, lerHora(b.das)), fim: emHora(dia, lerHora(b.ate)) }
    : periodo(dia, ateDia);
  if (intervalo.inicio >= intervalo.fim) throw new Recusa("O bloqueio tem que começar antes de terminar.");
  if (intervalo.fim <= new Date()) throw new Recusa("Esse horário já passou.");
  return { profissionalId: b.profissionalId ? String(b.profissionalId) : null, ...intervalo };
}

/** "Já tem 2 clientes marcados nesse horário", antes de bloquear. */
export async function quemPega(b: NovoBloqueio) {
  const { profissionalId, ...intervalo } = lerBloqueio(b);
  return marcadosEm(profissionalId, intervalo);
}

/** Bloqueia e devolve quem já estava marcado, com a mensagem de remarcar pronta. Ninguém é desmarcado sozinho. */
export async function bloquear(b: NovoBloqueio, quem: string) {
  const lido = lerBloqueio(b);
  if (lido.profissionalId && !(await db.profissional.findUnique({ where: { id: lido.profissionalId } })))
    throw new Recusa("Escolhe de quem é o bloqueio.");
  const motivo = lerTexto(b.motivo, 0, 120, "Motivo") || null;
  const { id } = await db.bloqueio.create({ data: { ...lido, motivo, criadoPor: quem } });
  return { id, marcados: await marcadosEm(lido.profissionalId, lido) };
}

export async function desbloquear(id: string) {
  await db.bloqueio.deleteMany({ where: { id: String(id) } });
}

/** Cada bloqueio e feriado fechado vem com quem ainda está marcado em cima: a lista só esvazia remarcando. */
export async function bloqueiosEFeriados() {
  const hoje = diaLocal(new Date());
  const [equipe, bloqueios, feriados] = await Promise.all([
    db.profissional.findMany({ where: { ativo: true }, orderBy: [{ funcao: "asc" }, { nome: "asc" }] }),
    db.bloqueio.findMany({
      where: { fim: { gt: new Date() } },
      include: { profissional: true },
      orderBy: { inicio: "asc" },
    }),
    db.feriado.findMany({ where: { dia: { gte: hoje, lte: somaDias(hoje, 90) } }, orderBy: { dia: "asc" } }),
  ]);
  const fim = new Date(Math.max(+periodo(hoje, somaDias(hoje, 90)).fim, ...bloqueios.map((b) => +b.fim)));
  const marcados = await marcadosEm(null, { inicio: new Date(), fim });
  const pega = (p: { inicio: Date; fim: Date }, quem: string | null = null) =>
    marcados.filter((m) => m.inicio < p.fim && m.fim > p.inicio && (!quem || m.profissionalId === quem));
  return {
    equipe: equipe.map(({ id, nome }) => ({ id, nome })),
    bloqueios: bloqueios.map((b) => ({ ...b, marcados: pega(b, b.profissionalId) })),
    feriados: feriados.map((f) => ({ ...f, marcados: f.abre ? [] : pega(periodo(f.dia, f.dia)) })),
  };
}

/** Fechar devolve quem já estava marcado no dia. */
export async function decidirFeriado(bruto: string, abre: boolean) {
  const dia = lerDia(bruto);
  const { count } = await db.feriado.updateMany({ where: { dia }, data: { abre: abre === true } });
  if (!count) throw new Recusa("Não achei esse feriado.");
  return { marcados: abre === true ? [] : await marcadosEm(null, periodo(dia, dia)) };
}
