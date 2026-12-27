import { diaLocal, somaDias } from "@/lib/horarios";

// Formatos de tela. Tudo no horário de Pelotas, igual no servidor e no navegador.
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA_LONGA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const horaFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** 5000 -> "R$ 50", 8990 -> "R$ 89,90" */
export const reais = (centavos: number) =>
  "R$ " + (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: centavos % 100 ? 2 : 0 });

/** ISO -> "15:00" */
export const hora = (iso: string | Date) => horaFmt.format(new Date(iso));

// "YYYY-MM-DD" -> partes
const partes = (dia: string) => {
  const d = new Date(`${dia}T12:00:00Z`);
  return { semana: d.getUTCDay(), dia: d.getUTCDate(), mes: d.getUTCMonth() };
};

export const semana = (dia: string) => SEMANA[partes(dia).semana];
export const semanaLonga = (dia: string) => SEMANA_LONGA[partes(dia).semana];
export const numeroDia = (dia: string) => partes(dia).dia;
export const nomeMes = (dia: string) => MESES[partes(dia).mes];
/** "2026-11-24" -> "24/11" */
export const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
/** "2026-11-24" -> "ter, 24/11" */
export const diaCurto = (dia: string) => `${semana(dia)}, ${ddmm(dia)}`;

/** "hoje", "amanhã" ou "ter, 24/11" */
export const diaFalado = (dia: string, hoje: string) =>
  dia === hoje ? "hoje" : dia === somaDias(hoje, 1) ? "amanhã" : diaCurto(dia);
/** 45 -> "45 min", 60 -> "1h", 90 -> "1h30" */
export const duracao = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;
/** "5553981028496" -> "(53) 9 8102-8496" */
export const mostraWhatsapp = (numero: string) =>
  numero.replace(/^55(\d\d)(9?)(\d{4})(\d{4})$/, (_, ddd, nove, a, b) => `(${ddd}) ${nove && "9 "}${a}-${b}`);

/** "09:00" -> "9h", "14:30" -> "14h30" */
export const relogio = (hhmm: string) => hhmm.replace(/^0/, "").replace(":", "h").replace(/h00$/, "h");
/** ISO -> "9h", "14h30" */
export const horaCurta = (d: string | Date) => relogio(hora(d));
/** [1,2,3,4,5,6] -> "seg a sáb", [2,4] -> "ter, qui" */
export function diasDaSemana(dias: number[]) {
  const d = dias.toSorted();
  return d.length > 2 && d.at(-1)! - d[0] === d.length - 1
    ? `${SEMANA[d[0]]} a ${SEMANA[d.at(-1)!]}`
    : d.map((x) => SEMANA[x]).join(", ") || "nenhum dia";
}
/** "23 a 28 de novembro", "30 de nov a 5 de dez" */
export const deAte = (de: string, ate: string) =>
  nomeMes(de) === nomeMes(ate)
    ? `${numeroDia(de)} a ${numeroDia(ate)} de ${nomeMes(ate)}`
    : `${numeroDia(de)} de ${nomeMes(de).slice(0, 3)} a ${numeroDia(ate)} de ${nomeMes(ate).slice(0, 3)}`;
/** "sáb, 28/11 · 18:00 às 19:00", "sáb, 28/11 · dia inteiro", "10/12 a 14/12" */
export function periodoFalado(p: { inicio: Date; fim: Date }) {
  const [de, ate] = [diaLocal(p.inicio), diaLocal(new Date(+p.fim - 1))];
  if (de !== ate) return `${ddmm(de)} a ${ddmm(ate)}`;
  return `${diaCurto(de)} · ${diaLocal(p.fim) > de && hora(p.inicio) === "00:00" ? "dia inteiro" : `${hora(p.inicio)} às ${hora(p.fim)}`}`;
}
/** "agora", "há 12 min", "há 2 h", "ontem", "há 5 dias" */
export function haQuanto(d: Date, agora: Date) {
  const min = Math.floor((+agora - +d) / 60_000);
  const dias = Math.round((Date.parse(diaLocal(agora)) - Date.parse(diaLocal(d))) / 86_400_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  return dias < 1 ? `há ${Math.floor(min / 60)} h` : dias === 1 ? "ontem" : `há ${dias} dias`;
}

/** "07/09" -> { dia: 7, mes: 9 } */
export function lerAniversario(bruto: string) {
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(bruto).trim());
  if (!m) return null;
  const [dia, mes] = [Number(m[1]), Number(m[2])];
  // 2024 é bissexto: aceita 29/02
  const d = new Date(Date.UTC(2024, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? { dia, mes } : null;
}

/** Só dígitos com DDI 55. Aceita "(53) 9 8102-8496", "53981028496", "+55 53 ...". */
export function normalizaWhatsapp(bruto: string) {
  let d = String(bruto).replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^55\d{10,11}$/.test(d) ? d : null;
}
