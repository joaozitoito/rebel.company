import { zap } from "@/lib/casa";
import { db } from "@/lib/db";
import { ddmm, hora, lerAniversario, normalizaWhatsapp, semanaLonga } from "@/lib/formato";
import { type ConfigHorarios, diaLocal, emHora, feriadosFechados, somaDias } from "@/lib/horarios";

/** Pedido que a casa não pode fazer: a mensagem aparece na tela. Qualquer outro erro é bug. */
export class Recusa extends Error {}

export const MUDOU = "Isso já mudou em outra tela. Atualiza e tenta de novo.";

// Leitura do que vem do navegador: o tipo do TypeScript não vale em Server Action.
export function lerDia(bruto: unknown) {
  const dia = String(bruto);
  const d = new Date(`${dia}T12:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(dia) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== dia)
    throw new Recusa("Escolhe um dia válido.");
  return dia;
}
export function lerHora(bruto: unknown) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(bruto))) throw new Recusa("Horário no formato 14:30.");
  return String(bruto);
}
export function lerMes(bruto: unknown) {
  return lerDia(`${bruto}-01`).slice(0, 7);
}
export function lerInteiro(bruto: unknown, min: number, max: number, campo: string) {
  if (typeof bruto !== "number" || !Number.isInteger(bruto) || bruto < min || bruto > max)
    throw new Recusa(`${campo}: usa um número de ${min} a ${max}.`);
  return bruto;
}
export const lerCentavos = (bruto: unknown, campo = "Valor em centavos") => lerInteiro(bruto, 0, 10_000_000, campo);
export function lerTexto(bruto: unknown, min: number, max: number, campo: string) {
  const texto = String(bruto ?? "").trim();
  if (texto.length < min || texto.length > max) throw new Recusa(`${campo}: escreve de ${min} a ${max} letras.`);
  return texto;
}
export function lerOpcao<T extends string>(bruto: unknown, opcoes: readonly T[], campo: string) {
  if (!opcoes.includes(bruto as T)) throw new Recusa(`${campo}: escolhe uma das opções.`);
  return bruto as T;
}
export function lerWhatsapp(bruto: unknown) {
  const numero = normalizaWhatsapp(String(bruto ?? ""));
  if (!numero) throw new Recusa("Confere o WhatsApp: DDD + número, tipo (53) 9 8102-8496.");
  return numero;
}

export type DadosCliente = { nome: string; whatsapp: string; aniversario?: string };
export function lerCliente(c: DadosCliente) {
  const aniversario = c.aniversario ? lerAniversario(c.aniversario) : null;
  if (c.aniversario && !aniversario) throw new Recusa("Aniversário no formato dia/mês, tipo 07/09.");
  return {
    nome: lerTexto(c.nome, 2, 80, "Nome").replace(/\s+/g, " "),
    whatsapp: lerWhatsapp(c.whatsapp),
    aniversarioDia: aniversario?.dia ?? null,
    aniversarioMes: aniversario?.mes ?? null,
  };
}

/** Cliente da lista, ou um novo. Se o número já é de alguém, usa o cadastro que existe. */
export async function achaOuCriaCliente(c: { id: string } | DadosCliente) {
  if ("id" in c) {
    const cliente = await db.cliente.findUnique({ where: { id: String(c.id) } });
    if (!cliente) throw new Recusa("Não achei esse cliente.");
    return cliente;
  }
  const dados = lerCliente(c);
  return db.cliente.upsert({ where: { whatsapp: dados.whatsapp }, create: dados, update: {} });
}

export async function lerConfig() {
  const config = await db.configCasa.findUniqueOrThrow({ where: { id: 1 } });
  return { ...config, horarios: config.horarios as ConfigHorarios["horarios"] };
}

/** Do começo do primeiro dia ao fim do último, no horário de Pelotas. */
export const periodo = (de: string, ate: string) => ({ inicio: emHora(de, "00:00"), fim: emHora(somaDias(ate, 1), "00:00") });
/** Filtro do banco: tudo que encosta no período. */
export const encosta = (p: { inicio: Date; fim: Date }) => ({ inicio: { lt: p.fim }, fim: { gt: p.inicio } });

/** Nem a casa marca por cima de folga ou feriado: primeiro tira o bloqueio. */
export async function recusaSeBloqueado(profissionalId: string, p: { inicio: Date; fim: Date }) {
  const [bloqueio, feriados] = await Promise.all([
    db.bloqueio.findFirst({ where: { OR: [{ profissionalId }, { profissionalId: null }], ...encosta(p) } }),
    feriadosFechados(db, diaLocal(p.inicio), diaLocal(new Date(+p.fim - 1))),
  ]);
  if (bloqueio || feriados.length) throw new Recusa("Esse horário está bloqueado. Libera em Bloqueios e folgas antes.");
}

export function lerInicio(dia: unknown, hhmm: unknown) {
  const d = lerDia(dia);
  if (d < diaLocal(new Date())) throw new Recusa("Esse dia já passou.");
  return emHora(d, lerHora(hhmm));
}

/** "terça, 24/11 às 10:00" */
export const quando = (d: Date) => `${semanaLonga(diaLocal(d))}, ${ddmm(diaLocal(d))} às ${hora(d)}`;
const primeiroNome = (nome: string) => nome.split(" ")[0];

/** Link que abre o WhatsApp do cliente com a mensagem pronta. Quem envia é a pessoa. */
export const mensagemPara = (cliente: { nome: string; whatsapp: string }, texto: string) =>
  zap(cliente.whatsapp, `Fala, ${primeiroNome(cliente.nome)}! Aqui é da Rebel.co. ${texto}`);
