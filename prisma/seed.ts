// Seed idempotente (npx prisma db seed): só cria o que falta, nunca desfaz o que a casa mudou no painel.
import { db } from "../lib/db";

const SEG_A_SAB = [1, 2, 3, 4, 5, 6];

// Nacionais + 20/09 (RS) + 02/02 (Navegantes, Pelotas). Entram fechados; o painel decide quais abrem.
// shortcut: lista só até 2027; acrescentar 2028 aqui e rodar o seed de novo.
const FERIADOS = {
  "2026-12-25": "Natal",
  "2027-01-01": "Ano-novo",
  "2027-02-02": "Navegantes",
  "2027-02-09": "Carnaval",
  "2027-03-26": "Sexta-feira Santa",
  "2027-04-21": "Tiradentes",
  "2027-05-01": "Dia do Trabalho",
  "2027-05-27": "Corpus Christi",
  "2027-09-07": "Independência",
  "2027-09-20": "Revolução Farroupilha",
  "2027-10-12": "Nossa Senhora Aparecida",
  "2027-11-02": "Finados",
  "2027-11-15": "Proclamação da República",
  "2027-11-20": "Consciência Negra",
  "2027-12-25": "Natal",
};

async function main() {
  const seg_sex: [string, string] = ["09:00", "19:00"];
  const config = {
    horarios: { 1: seg_sex, 2: seg_sex, 3: seg_sex, 4: seg_sex, 5: seg_sex, 6: ["09:00", "18:00"] },
    almocoInicio: "12:30",
    almocoFim: "13:30", // pendente: fim do almoço a confirmar com a casa
    intervaloSlotsMin: 45,
    antecedenciaMinDias: 1,
    janelaDias: 30,
    toleranciaMin: 5,
    faltasParaCobrar: 2,
    whatsappCasa: "5553981028496",
  };
  await db.configCasa.upsert({ where: { id: 1 }, create: { id: 1, ...config }, update: {} });

  const equipe = [
    { nome: "Guizzy", funcao: "BARBEIRO", instagram: "@guizzybarber", whatsapp: null, diasTrabalho: SEG_A_SAB },
    { nome: "Emerson", funcao: "TATUADOR", instagram: null, whatsapp: "5553981549676", diasTrabalho: SEG_A_SAB },
  ] as const;
  // Só na tabela vazia: a casa pode ter trocado o nome no painel, e o seed criaria de novo.
  if (!(await db.profissional.count()))
    for (const p of equipe) await db.profissional.create({ data: { ...p, diasTrabalho: [...p.diasTrabalho] } });

  const servicos = [
    { nome: "Corte", duracaoMin: 45, precoCentavos: 5000 },
    { nome: "Barba", duracaoMin: 45, precoCentavos: 4500 },
    { nome: "Corte + barba", duracaoMin: 60, precoCentavos: 8000 },
    { nome: "Sobrancelha", duracaoMin: 10, precoCentavos: 1500 },
  ];
  if (!(await db.servico.count())) for (const s of servicos) await db.servico.create({ data: s });

  const planos = [
    { nome: "2 cortes", inclui: "2 cortes por mês", cortes: 2, precoCentavos: 8990 },
    { nome: "4 cortes", inclui: "4 cortes por mês", cortes: 4, precoCentavos: 15990 },
    { nome: "4 cortes + barba", inclui: "4 cortes + barba por mês", cortes: 4, precoCentavos: 29990 },
  ];
  if (!(await db.plano.count())) for (const p of planos) await db.plano.create({ data: p });

  for (const [dia, nome] of Object.entries(FERIADOS))
    await db.feriado.upsert({ where: { dia }, create: { dia, nome }, update: { nome } });

  console.log("seed ok");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
