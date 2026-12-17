"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { agendaDoProfissional, diaLocal } from "@/lib/horarios";

async function barbeiroEServico(profissionalId: string, servicoId: string) {
  const [prof, servico] = await Promise.all([
    db.profissional.findFirst({ where: { id: String(profissionalId), funcao: "BARBEIRO", ativo: true } }),
    db.servico.findFirst({ where: { id: String(servicoId), ativoSite: true } }),
  ]);
  return prof && servico ? { prof, servico } : null;
}

export async function carregarAgenda(profissionalId: string, servicoId: string) {
  if (!(await barbeiroEServico(profissionalId, servicoId))) return [];
  return agendaDoProfissional(db, profissionalId, servicoId);
}

export type PedidoInput = {
  servicoId: string;
  profissionalId: string;
  inicio: string; // ISO
  nome: string;
  whatsapp: string;
  aniversario: string; // "dd/mm"
};

export type PedidoResultado = { erro: string } | { voou: true; sugestoes: string[] };

/** Só dígitos com DDI 55. Aceita "(53) 9 8102-8496", "53981028496", "+55 53 ...". */
function normalizaWhatsapp(bruto: string) {
  let d = String(bruto).replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^55\d{10,11}$/.test(d) ? d : null;
}

function lerAniversario(bruto: string) {
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(bruto).trim());
  if (!m) return null;
  const [dia, mes] = [Number(m[1]), Number(m[2])];
  // 2024 é bissexto: aceita 29/02
  const d = new Date(Date.UTC(2024, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? { dia, mes } : null;
}

// Erro da EXCLUDE constraint (23P01): outro pedido pegou o horário no mesmo instante.
const ehConflito = (e: unknown) => /23P01|sem_sobreposicao/.test(String((e as Error)?.message) + JSON.stringify(e));

/** Os 4 horários livres mais perto do escolhido, no mesmo dia, em ordem. */
async function sugestoes(input: PedidoInput, dia: string) {
  const [agenda] = await agendaDoProfissional(db, input.profissionalId, input.servicoId, [dia]);
  const alvo = Date.parse(input.inicio);
  return (agenda?.livres ?? [])
    .toSorted((a, b) => Math.abs(Date.parse(a) - alvo) - Math.abs(Date.parse(b) - alvo))
    .slice(0, 4)
    .toSorted();
}

export async function pedirHorario(input: PedidoInput): Promise<PedidoResultado> {
  const nome = String(input.nome ?? "").trim().replace(/\s+/g, " ");
  if (nome.length < 2 || nome.length > 80) return { erro: "Escreve teu nome pra gente saber quem é." };
  const whatsapp = normalizaWhatsapp(input.whatsapp);
  if (!whatsapp) return { erro: "Confere o WhatsApp: DDD + número, tipo (53) 9 8102-8496." };
  const aniversario = lerAniversario(input.aniversario);
  if (!aniversario) return { erro: "Aniversário no formato dia/mês, tipo 07/09." };

  const alvos = await barbeiroEServico(input.profissionalId, input.servicoId);
  const inicio = new Date(input.inicio);
  if (!alvos || Number.isNaN(inicio.getTime())) return { erro: "Escolhe o serviço, o dia e o horário." };

  // O horário tem que estar livre agora (grade, expediente, antecedência); o banco garante a corrida.
  const dia = diaLocal(inicio);
  const [agenda] = await agendaDoProfissional(db, input.profissionalId, input.servicoId, [dia]);
  if (!agenda?.livres.includes(inicio.toISOString())) return { voou: true, sugestoes: await sugestoes(input, dia) };

  const cliente = await db.cliente.upsert({
    where: { whatsapp },
    create: { nome, whatsapp, aniversarioDia: aniversario.dia, aniversarioMes: aniversario.mes },
    update: {}, // cliente que já existe: os dados ficam como a casa deixou no painel
  });

  let id: string;
  try {
    ({ id } = await db.agendamento.create({
      data: {
        clienteId: cliente.id,
        profissionalId: alvos.prof.id,
        servicoId: alvos.servico.id,
        inicio,
        fim: new Date(inicio.getTime() + alvos.servico.duracaoMin * 60_000),
        status: "PENDENTE",
        origem: "SITE",
        valorCentavos: alvos.servico.precoCentavos,
      },
    }));
  } catch (e) {
    if (ehConflito(e)) return { voou: true, sugestoes: await sugestoes(input, dia) };
    throw e;
  }
  redirect(`/agendar/confirmado/${id}`);
}
