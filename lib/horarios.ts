import type { PrismaClient } from "@/lib/generated/prisma/client";

export type ConfigHorarios = {
  horarios: Record<string, [string, string]>; // dia da semana (0 = dom) -> ["09:00", "19:00"]
  almocoInicio: string;
  almocoFim: string;
  intervaloSlotsMin: number;
  antecedenciaMinDias: number;
  janelaDias: number;
};

type Intervalo = { inicio: Date; fim: Date };

export const STATUS_ATIVOS = ["PENDENTE", "CONFIRMADO"] as const;

// shortcut: Pelotas fixo em UTC-3 (Brasil sem horário de verão desde 2019); se voltar, trocar por Intl/Temporal.
const FUSO = "-03:00";
const FUSO_MS = 3 * 60 * 60 * 1000;

const emHora = (dia: string, hhmm: string) => new Date(`${dia}T${hhmm}:00${FUSO}`);
export const diaLocal = (d: Date) => new Date(d.getTime() - FUSO_MS).toISOString().slice(0, 10);
const somaDias = (dia: string, n: number) =>
  new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const sobrepoe = (a: Intervalo, b: Intervalo) => a.inicio < b.fim && a.fim > b.inicio;

/**
 * Inícios livres de um profissional num dia ("YYYY-MM-DD", horário de Pelotas).
 * Grade: a cada intervaloSlotsMin a partir da abertura e de novo a partir do fim do almoço;
 * o serviço inteiro precisa caber no período, sem encostar em bloqueio ou agendamento ativo.
 */
export function horariosLivres(p: {
  dia: string;
  duracaoMin: number;
  config: ConfigHorarios;
  diasTrabalho: number[];
  agendamentos: (Intervalo & { status: string })[];
  bloqueios: Intervalo[]; // do profissional e da casa toda (feriados entram aqui)
  agora?: Date;
}): Date[] {
  const { dia, duracaoMin, config } = p;
  const hoje = diaLocal(p.agora ?? new Date());
  if (dia < somaDias(hoje, config.antecedenciaMinDias) || dia > somaDias(hoje, config.janelaDias)) return [];

  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  const expediente = config.horarios[semana];
  if (!expediente || !p.diasTrabalho.includes(semana)) return [];
  const [abre, fecha] = expediente;

  const ocupados = [
    ...p.bloqueios,
    ...p.agendamentos.filter((a) => (STATUS_ATIVOS as readonly string[]).includes(a.status)),
  ];
  // Comparação de "HH:MM" como string funciona porque o formato é fixo.
  const periodos: [string, string][] = [
    [abre, config.almocoInicio < fecha ? config.almocoInicio : fecha],
    [config.almocoFim > abre ? config.almocoFim : abre, fecha],
  ];

  const livres: Date[] = [];
  const passo = config.intervaloSlotsMin * 60_000;
  const duracao = duracaoMin * 60_000;
  for (const [ini, fim] of periodos) {
    const limite = emHora(dia, fim).getTime();
    for (let t = emHora(dia, ini).getTime(); t + duracao <= limite; t += passo) {
      const slot = { inicio: new Date(t), fim: new Date(t + duracao) };
      if (!ocupados.some((o) => sobrepoe(slot, o))) livres.push(slot.inicio);
    }
  }
  return livres;
}

/** Dias que o site oferece hoje: de hoje + antecedência até hoje + janela. */
export function diasDaJanela(config: ConfigHorarios, agora = new Date()) {
  const hoje = diaLocal(agora);
  const dias: string[] = [];
  for (let n = config.antecedenciaMinDias; n <= config.janelaDias; n++) dias.push(somaDias(hoje, n));
  return dias;
}

export type DiaAgenda = {
  dia: string;
  grade: string[]; // todos os horários do dia (ISO), já sem os bloqueados; vazio = fechado
  livres: string[]; // os que dá pra marcar; vazio com grade cheia = lotado
};

/** Agenda de um profissional pra um serviço, lendo do banco com duas consultas pro período todo. */
export async function agendaDoProfissional(
  db: PrismaClient,
  profissionalId: string,
  servicoId: string,
  dias?: string[], // padrão: a janela inteira
  agora = new Date(),
): Promise<DiaAgenda[]> {
  const configDb = await db.configCasa.findUniqueOrThrow({ where: { id: 1 } });
  const config = { ...configDb, horarios: configDb.horarios as ConfigHorarios["horarios"] };
  dias ??= diasDaJanela(config, agora);
  if (dias.length === 0) return [];

  const periodo = {
    inicio: { lt: emHora(somaDias(dias.at(-1)!, 1), "00:00") },
    fim: { gt: emHora(dias[0], "00:00") },
  };
  const [profissional, servico, agendamentos, bloqueios] = await Promise.all([
    db.profissional.findUniqueOrThrow({ where: { id: profissionalId } }),
    db.servico.findUniqueOrThrow({ where: { id: servicoId } }),
    db.agendamento.findMany({ where: { profissionalId, status: { in: [...STATUS_ATIVOS] }, ...periodo } }),
    db.bloqueio.findMany({ where: { OR: [{ profissionalId }, { profissionalId: null }], ...periodo } }),
  ]);
  const base = {
    duracaoMin: servico.duracaoMin,
    config,
    diasTrabalho: profissional.ativo ? profissional.diasTrabalho : [],
    bloqueios,
    agora,
  };
  const iso = (ds: Date[]) => ds.map((d) => d.toISOString());
  return dias.map((dia) => ({
    dia,
    grade: iso(horariosLivres({ ...base, dia, agendamentos: [] })),
    livres: iso(horariosLivres({ ...base, dia, agendamentos })),
  }));
}
