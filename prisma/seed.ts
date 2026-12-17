// Seed idempotente: pode rodar de novo sem duplicar (npx prisma db seed).
import { db } from "../lib/db";

const SEG_A_SAB = [1, 2, 3, 4, 5, 6];

// Feriados = bloqueios da casa toda. Pra abrir num feriado, o painel apaga o bloqueio daquele dia.
// Nacionais + 20/09 (RS) + 02/02 (Navegantes, Pelotas). Móveis de 2027: Sexta Santa 26/03, Corpus Christi 27/05.
const FERIADOS = [
  "2026-12-25",
  "2027-01-01", "2027-02-02", "2027-03-26", "2027-04-21", "2027-05-01", "2027-05-27",
  "2027-09-07", "2027-09-20", "2027-10-12", "2027-11-02", "2027-11-15", "2027-11-20", "2027-12-25",
];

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
  await db.configCasa.upsert({ where: { id: 1 }, create: { id: 1, ...config }, update: config });

  const equipe = [
    { nome: "Guizzy", funcao: "BARBEIRO", instagram: "@guizzybarber", whatsapp: null, diasTrabalho: SEG_A_SAB },
    { nome: "Emerson", funcao: "TATUADOR", instagram: null, whatsapp: "5553981549676", diasTrabalho: SEG_A_SAB },
  ] as const;
  for (const p of equipe) {
    const dados = { ...p, diasTrabalho: [...p.diasTrabalho] };
    await db.profissional.upsert({ where: { nome: p.nome }, create: dados, update: dados });
  }

  const servicos = [
    { nome: "Corte", duracaoMin: 45, precoCentavos: 5000 },
    { nome: "Barba", duracaoMin: 45, precoCentavos: 4500 },
    { nome: "Corte + barba", duracaoMin: 60, precoCentavos: 8000 },
    { nome: "Sobrancelha", duracaoMin: 10, precoCentavos: 1500 },
  ];
  for (const s of servicos) await db.servico.upsert({ where: { nome: s.nome }, create: s, update: s });

  const planos = [
    { nome: "2 cortes", inclui: "2 cortes por mês", precoCentavos: 8990 },
    { nome: "4 cortes", inclui: "4 cortes por mês", precoCentavos: 15990 },
    { nome: "4 cortes + barba", inclui: "4 cortes + barba por mês", precoCentavos: 29990 },
  ];
  for (const p of planos) await db.plano.upsert({ where: { nome: p.nome }, create: p, update: p });

  await db.bloqueio.deleteMany({ where: { profissionalId: null, motivo: "Feriado" } });
  await db.bloqueio.createMany({
    data: FERIADOS.map((dia) => ({
      inicio: new Date(`${dia}T00:00:00-03:00`),
      fim: new Date(`${dia}T23:59:59-03:00`),
      motivo: "Feriado",
    })),
  });

  console.log("seed ok");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
