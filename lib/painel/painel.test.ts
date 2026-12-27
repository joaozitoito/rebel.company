// Regras do painel contra um Postgres de verdade (em memória), com as migrations e o Prisma do site.
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { PrismaClient } from "@/lib/generated/prisma/client";

const pote = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (pote.has(k) ? { value: pote.get(k) } : undefined),
    set: (k: string, v: string) => pote.set(k, v),
    delete: (k: string) => pote.delete(k),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (para: string) => {
    throw new Error(`redirect ${para}`);
  },
}));
vi.mock("next/cache", () => ({ refresh: () => {} }));

const pg = new PGlite({ extensions: { btree_gist } });
const servidor = new PGLiteSocketServer({ db: pg, port: 0, host: "127.0.0.1", maxConnections: 5 });
let db: PrismaClient;
let acoes: typeof import("@/app/painel/acoes");
let dados: typeof import("./dados");
let sessao: typeof import("@/lib/sessao");

// "Agora" = terça, 24/11/2026, 14:20 em Pelotas.
const AGORA = new Date("2026-11-24T14:20:00-03:00");
const HOJE = "2026-11-24";
const as = (dia: string, hhmm: string) => new Date(`${dia}T${hhmm}:00-03:00`);
const horas = (ds: Date[]) => ds.map((d) => new Date(+d - 3 * 3600e3).toISOString().slice(11, 16));

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: AGORA });
  for (const m of readdirSync("netlify/database/migrations").filter((x) => /^\d/.test(x)).sort())
    await pg.exec(readFileSync(`netlify/database/migrations/${m}/migration.sql`, "utf8"));
  await servidor.start();
  // O PGlite atende uma conexão por vez.
  const url = `postgresql://postgres@${servidor.getServerConn()}/postgres`;
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
  (globalThis as unknown as { prisma: PrismaClient }).prisma = db;
  [acoes, dados, sessao] = await Promise.all([import("@/app/painel/acoes"), import("./dados"), import("@/lib/sessao")]);
}, 60_000);

afterAll(async () => {
  await db.$disconnect();
  await servidor.stop();
});

const usuario = { id: "u1", nome: "Guizzy", email: "guizzy@rebel.co" };
beforeEach(async () => {
  vi.setSystemTime(AGORA);
  await pg.exec(`TRUNCATE "Usuario", "Cliente", "Profissional", "Servico", "Plano", "Feriado", "ConfigCasa", "Bloqueio" CASCADE`);
  const util = ["09:00", "19:00"];
  await db.configCasa.create({
    data: {
      horarios: { 1: util, 2: util, 3: util, 4: util, 5: util, 6: ["09:00", "18:00"] },
      almocoInicio: "12:30", almocoFim: "13:30", whatsappCasa: "5553981028496",
    },
  });
  const diasTrabalho = [1, 2, 3, 4, 5, 6];
  await db.profissional.createMany({
    data: [
      { id: "guizzy", nome: "Guizzy", funcao: "BARBEIRO", diasTrabalho },
      { id: "emerson", nome: "Emerson", funcao: "TATUADOR", diasTrabalho },
    ],
  });
  await db.servico.createMany({
    data: [
      { id: "corte", nome: "Corte", duracaoMin: 45, precoCentavos: 5000 },
      { id: "completo", nome: "Corte + barba", duracaoMin: 60, precoCentavos: 8000 },
    ],
  });
  await db.plano.create({ data: { id: "p4", nome: "4 cortes", inclui: "4 cortes", cortes: 4, precoCentavos: 15990 } });
  await db.cliente.createMany({
    data: [
      { id: "pedro", nome: "Pedro Silveira", whatsapp: "5553991342210", aniversarioDia: 26, aniversarioMes: 11 },
      { id: "caio", nome: "Caio Nunes", whatsapp: "5553992715530" },
    ],
  });
  await db.usuario.create({ data: { ...usuario, senhaHash: await sessao.hashSenha("senha-bem-boa") } });
  pote.clear();
  await sessao.abreSessao(usuario.id, true);
});

const cria = (d: Partial<Parameters<typeof db.agendamento.create>[0]["data"]> & { dia?: string; as?: string; min?: number }) => {
  const { dia = HOJE, as: h = "10:00", min = 45, ...resto } = d;
  const inicio = as(dia, h);
  return db.agendamento.create({
    data: {
      clienteId: "caio", profissionalId: "guizzy", servicoId: "corte", valorCentavos: 5000, status: "CONFIRMADO",
      inicio, fim: new Date(+inicio + min * 60_000), ...resto,
    } as Parameters<typeof db.agendamento.create>[0]["data"],
  });
};
const status = async (id: string) => (await db.agendamento.findUniqueOrThrow({ where: { id } })).status;
const certo = <R,>(r: { ok: true; dados: R } | { ok: false; erro: string }) => {
  if (!r.ok) throw new Error(r.erro);
  return r.dados;
};
const base = { cliente: { id: "caio" }, servicoId: "corte", profissionalId: "guizzy", origem: "LIGOU" as const };

test("sem login, nenhuma ação e nenhuma leitura passa", async () => {
  pote.clear();
  const livres = ["entrar", "sair"];
  const todas = Object.fromEntries(Object.entries({ ...acoes, ...dados }).filter(([k]) => !livres.includes(k))) as unknown as Record<string, () => Promise<unknown>>;
  expect(Object.keys(todas).length).toBeGreaterThan(30);
  for (const [nome, fn] of Object.entries(todas)) await expect(fn(), nome).rejects.toThrow("redirect /painel/entrar");
});

test("login: senha certa entra, sessão vence e sair derruba", async () => {
  pote.clear();
  const form = (senha: string) => {
    const fd = new FormData();
    fd.set("email", " Guizzy@Rebel.co ");
    fd.set("senha", senha);
    return fd;
  };
  expect(await acoes.entrar(form("errada"))).toHaveProperty("erro");
  expect(pote.size).toBe(0);
  await expect(acoes.entrar(form("senha-bem-boa"))).rejects.toThrow("redirect /painel");
  expect(await sessao.usuarioAtual()).toEqual({ id: "u1", nome: "Guizzy" });
  vi.setSystemTime(+AGORA + 13 * 3600e3);
  expect(await sessao.usuarioAtual()).toBeNull();
  vi.setSystemTime(AGORA);
  const cookie = new Map(pote);
  await expect(acoes.sair()).rejects.toThrow("redirect /painel/entrar");
  cookie.forEach((v, k) => pote.set(k, v)); // cookie copiado não volta a valer
  expect(await sessao.usuarioAtual()).toBeNull();
});

test("primeiro acesso nasce das variáveis só com o banco sem ninguém", async () => {
  vi.stubEnv("PAINEL_EMAIL", "Dono@Rebel.com");
  vi.stubEnv("PAINEL_SENHA", "senha-do-dono");
  expect(await sessao.autentica("dono@rebel.com", "senha-do-dono")).toBeNull(); // já existe usuário
  await db.usuario.deleteMany();
  expect(await sessao.autentica("dono@rebel.com", "chute-errado")).toBeNull();
  expect(await sessao.autentica("dono@rebel.com", "senha-do-dono")).toMatchObject({ email: "dono@rebel.com" });
  vi.unstubAllEnvs();
});

test("dez senhas erradas travam por 15 minutos, mesmo juntas", async () => {
  await Promise.all(Array.from({ length: 12 }, () => sessao.autentica(usuario.email, "errada")));
  expect(await sessao.autentica(usuario.email, "senha-bem-boa")).toBeNull();
  vi.setSystemTime(+AGORA + 16 * 60e3);
  expect(await sessao.autentica(usuario.email, "senha-bem-boa")).toMatchObject({ id: "u1" });
});

test("agenda do dia: vagas nos buracos, resumo e aniversariantes", async () => {
  await cria({ as: "15:00", clienteId: "pedro", servicoId: "completo", min: 60, valorCentavos: 8000 });
  await cria({ as: "16:15", status: "PENDENTE" });
  await cria({ as: "17:00", status: "RECUSADO" });
  await db.bloqueio.create({ data: { profissionalId: "guizzy", inicio: as(HOJE, "18:00"), fim: as(HOJE, "19:00") } });
  certo(await acoes.venderPlano("pedro", "p4", "PIX"));
  const d = await dados.lerAgendaDoDia(HOJE);
  // 14:30 não cabe antes das 15h; o recusado não ocupa.
  expect(horas(d.barbeiros[0].livres)).toEqual(["17:00"]);
  expect(d.resumo).toEqual({ marcados: 2, pendentes: 1, livres: 1, previstoCentavos: 5000 }); // Pedro usa o plano
  expect(d.agendamentos).toHaveLength(2);
  expect(d.aniversariantes.map((c) => c.nome)).toEqual(["Pedro Silveira"]);
});

test("agenda do mês: semanas inteiras, feriado fechado, lotado e ocupação", async () => {
  await db.feriado.createMany({ data: [{ dia: "2026-11-25", nome: "Teste", abre: null }, { dia: "2026-11-26", nome: "Aberto", abre: true }] });
  await db.bloqueio.create({ data: { inicio: as("2026-11-27", "09:00"), fim: as("2026-11-27", "18:15") } });
  await cria({ dia: "2026-11-27", as: "18:15" });
  const m = await dados.lerAgendaDoMes("2026-11");
  expect([m.dias[0].dia, m.dias.at(-1)!.dia, m.dias.length % 7]).toEqual(["2026-10-26", "2026-12-06", 0]);
  const g = (dia: string) => m.dias.find((d) => d.dia === dia)!.barbeiros[0];
  expect(g("2026-11-25")).toMatchObject({ livres: 0, ocupacao: null });
  expect(g("2026-11-26").livres).toBeGreaterThan(5);
  expect(g("2026-11-27")).toMatchObject({ livres: 0, ocupacao: 1 });
  expect(g("2026-11-29").ocupacao).toBeNull(); // domingo
  await expect(dados.lerAgendaDoMes("2026-13")).rejects.toThrow("dia válido");
});

test("marcar: confirma com mensagem pronta, recusa por cima, bloqueado e passado", async () => {
  const { id, whatsapp } = certo(await acoes.marcar({ ...base, dia: HOJE, hora: "15:45" }));
  expect(await status(id)).toBe("CONFIRMADO");
  expect(decodeURIComponent(whatsapp)).toBe(
    "https://wa.me/5553992715530?text=Fala, Caio! Aqui é da Rebel. Teu horário tá confirmado: Corte com Guizzy, terça, 24/11 às 15:45. Te esperamos!",
  );
  expect(await acoes.marcar({ ...base, dia: HOJE, hora: "16:00" })).toEqual({ ok: false, erro: "Já tem gente marcada nesse horário." });
  await db.bloqueio.create({ data: { inicio: as("2026-11-25", "14:00"), fim: as("2026-11-25", "15:00") } });
  expect(await acoes.marcar({ ...base, dia: "2026-11-25", hora: "13:30" })).toMatchObject({ ok: false, erro: expect.stringContaining("bloqueado") });
  expect(await acoes.marcar({ ...base, dia: "2026-11-23", hora: "10:00" })).toMatchObject({ ok: false });
  expect(await acoes.marcar({ ...base, servicoId: "x", dia: HOJE, hora: "18:00" })).toMatchObject({ ok: false });
});

test("marcar com número que já existe usa o cadastro antigo", async () => {
  certo(await acoes.marcar({ ...base, cliente: { nome: "Outro Nome", whatsapp: "(53) 9 9271-5530" }, dia: HOJE, hora: "17:00" }));
  expect(await db.cliente.count()).toBe(2);
  expect((await db.agendamento.findFirstOrThrow()).clienteId).toBe("caio");
});

test("aprovar vale uma vez; recusar libera o horário e sugere outro", async () => {
  const a = await cria({ as: "16:00", status: "PENDENTE" });
  certo(await acoes.aprovar(a.id));
  expect(await acoes.recusar(a.id)).toMatchObject({ ok: false });
  const b = await cria({ as: "17:00", status: "PENDENTE" });
  const vagas = certo(await acoes.sugestoesPraRecusar(b.id));
  expect(vagas.map((v) => v.toISOString().slice(0, 10))).toEqual([HOJE, HOJE, "2026-11-25", "2026-11-25"]);
  expect(vagas.some((v) => +v === +b.inicio)).toBe(false);
  certo(await acoes.recusar(b.id));
  certo(await acoes.marcar({ ...base, dia: HOJE, hora: "17:00" }));
});

test("remarcar mantém a duração e não passa por cima de ninguém", async () => {
  const a = await cria({ as: "15:00", min: 60, status: "PENDENTE" });
  await cria({ as: "17:00", clienteId: "pedro" });
  expect(await acoes.remarcar(a.id, HOJE, "16:30")).toMatchObject({ ok: false });
  certo(await acoes.remarcar(a.id, HOJE, "15:30")); // encosta no próprio horário antigo
  const novo = await db.agendamento.findUniqueOrThrow({ where: { id: a.id } });
  expect([horas([novo.inicio, novo.fim]), novo.status]).toEqual([["15:30", "16:30"], "CONFIRMADO"]);
});

test("concluir e não veio: só depois da hora, plano só pra quem tem, falta conta uma vez", async () => {
  const futuro = await cria({ as: "18:00" });
  expect(await acoes.concluir(futuro.id, "PIX")).toMatchObject({ ok: false });
  expect(await acoes.naoVeio(futuro.id)).toMatchObject({ ok: false });
  const a = await cria({ as: "10:00" });
  expect(await acoes.concluir(a.id, "PLANO")).toMatchObject({ ok: false });
  certo(await acoes.concluir(a.id, "PIX"));
  certo(await acoes.concluir(a.id, "DINHEIRO")); // corrige
  expect(await acoes.naoVeio(a.id)).toMatchObject({ ok: false });
  const b = await cria({ as: "11:00" });
  certo(await acoes.naoVeio(b.id));
  expect(await acoes.naoVeio(b.id)).toMatchObject({ ok: false });
  expect((await db.cliente.findUniqueOrThrow({ where: { id: "caio" } })).faltas).toBe(1);
});

const sessaoNova = { profissionalId: "emerson", dia: "2026-11-26", hora: "15:00", duracaoMin: 120, sinalPago: false };
const pedido = { cliente: { id: "caio" }, ideia: "Flash nº 03", localCorpo: "Antebraço", tamanho: "10 cm", colorida: false, primeiraTattoo: false };

test("plano: a venda entra no faturado e os cortes saem numerados, sem zerar no mês", async () => {
  await db.plano.create({ data: { id: "p2", nome: "2 cortes", inclui: "2 cortes", cortes: 2, precoCentavos: 8990 } });
  const venda = certo(await acoes.venderPlano("caio", "p2", "CREDITO"));
  const [a, b, c] = [await cria({ as: "10:00" }), await cria({ dia: "2026-12-28" }), await cria({ dia: "2027-01-28" })];
  const plano = async (dia: string) => (await dados.lerAgendaDoDia(dia)).agendamentos[0].plano;
  expect(await plano("2026-12-28")).toEqual({ plano: "2 cortes", numero: 2, total: 2 }); // antes de concluir já aparece
  expect(await plano("2027-01-28")).toBeNull(); // acabou o saldo
  certo(await acoes.concluir(a.id, "PLANO"));
  certo(await acoes.concluir(a.id, "PLANO")); // repetir não gasta outro
  expect(await acoes.desfazerVenda(venda.id)).toMatchObject({ ok: false });
  const nov = await dados.lerFinanceiro("2026-11");
  expect(nov).toMatchObject({ faturado: 8990, cortes: 1, tattoos: 0, planosVendidos: 1 });
  expect(nov.porPessoa).toEqual([{ nome: "Planos", centavos: 8990 }, { nome: "Guizzy", centavos: 0 }]);
  expect(await dados.lerPlanilha("2026-11")).toContain('"Corte do plano 1/2"');
  vi.setSystemTime(as("2027-01-28", "12:00"));
  await sessao.abreSessao(usuario.id, true);
  // Os dois juntos: só sobra um corte.
  const juntos = await Promise.all([acoes.concluir(b.id, "PLANO"), acoes.concluir(c.id, "PLANO")]);
  expect(juntos.filter((r) => r.ok)).toHaveLength(1);
  expect((await dados.lerFicha("caio"))!.vendasPlano).toMatchObject([{ cortes: 2, usados: 2 }]);
  certo(await acoes.concluir(a.id, "PIX")); // corrigir o pagamento devolve o corte
  expect((await dados.lerFicha("caio"))!.vendasPlano[0].usados).toBe(1);
  certo(await acoes.desfazerVenda(certo(await acoes.venderPlano("caio", "p2", "PIX")).id));
});

test("tattoo: referência e arte ficam no trabalho; arquivo que não é foto, não", async () => {
  const s = certo(await acoes.marcarSessao({ ...sessaoNova, pedido }));
  const { pedidoId } = await db.sessaoTattoo.findUniqueOrThrow({ where: { id: s.id } });
  const foto = (...bytes: number[]) => {
    const fd = new FormData();
    fd.set("foto", new File([new Uint8Array(bytes)], "x.jpg"));
    return fd;
  };
  const jpeg = [0xff, 0xd8, 0xff, 1];
  expect(await acoes.anexarImagem(pedidoId, "ARTE", foto(1, 2, 3))).toMatchObject({ ok: false });
  expect(await acoes.anexarImagem("nada", "ARTE", foto(...jpeg))).toMatchObject({ ok: false });
  certo(await acoes.anexarImagem(pedidoId, "REFERENCIA", foto(...jpeg)));
  certo(await acoes.anexarImagem(pedidoId, "ARTE", foto(...jpeg)));
  const { imagens, foto: doCliente } = (await dados.lerSemanaDeTattoo("2026-11-26")).dias[3].sessoes[0].pedido;
  expect([imagens.map((i) => i.tipo), doCliente]).toEqual([["REFERENCIA", "ARTE"], null]);
  expect([...(await dados.lerImagemTattoo(imagens[1].id))!]).toEqual(jpeg);
  certo(await acoes.tirarImagem(imagens[1].id));
  expect(await dados.lerImagemTattoo(imagens[1].id)).toBeNull();
});

test("tattoo: cobrança do sinal fala da sessão que está sem sinal", async () => {
  const s = certo(await acoes.marcarSessao({ ...sessaoNova, pedido, sinalPago: true }));
  const { pedidoId } = await db.sessaoTattoo.findUniqueOrThrow({ where: { id: s.id } });
  certo(await acoes.marcarSessao({ ...sessaoNova, dia: "2026-12-03", pedidoId, sessoesTotal: 2 }));
  const [p] = (await dados.lerOrcamentos()).find((c) => c.status === "ESPERANDO_SINAL")!.pedidos;
  expect(decodeURIComponent(p.whatsapp)).toContain("quinta, 03/12");
});

test("tattoo: do orçamento ao concluído", async () => {
  const p = await db.pedidoTattoo.create({
    data: { clienteId: "pedro", ideia: "Fine line", localCorpo: "Costela", tamanho: "até 12 cm", colorida: false, primeiraTattoo: true, fotoUrl: "data:image/jpeg;base64,AA" },
  });
  expect(await dados.lerContadores()).toEqual({ cabelo: 0, tattoo: 1 });
  const novo = (await dados.lerOrcamentos())[0].pedidos[0];
  expect(novo.foto).toBe(`/orcar/foto/${p.id}`);
  expect(novo).not.toHaveProperty("fotoUrl");
  certo(await acoes.moverPedido(p.id, "EM_CONVERSA"));
  const s = certo(await acoes.marcarSessao({ ...sessaoNova, pedidoId: p.id, valorCentavos: 40000, sessoesTotal: 2 }));
  // Conflito desfaz o pedido novo junto.
  expect(await acoes.marcarSessao({ ...sessaoNova, hora: "16:00", pedido })).toMatchObject({ ok: false, erro: "Já tem gente marcada nesse horário." });
  expect(await db.pedidoTattoo.count()).toBe(1);
  let semana = await dados.lerSemanaDeTattoo("2026-11-29"); // domingo é da mesma semana
  expect(semana.dias[0].dia).toBe("2026-11-23");
  expect(semana.dias[3].sessoes[0]).toMatchObject({ numero: 1, sinalPago: false });
  expect(semana.esperandoSinal).toBe(1);
  certo(await acoes.sinalPago(s.id));
  expect((await dados.lerOrcamentos())[3].pedidos).toHaveLength(1);
  expect(await acoes.concluirSessao(s.id, 40000, "PIX")).toMatchObject({ ok: false });
  vi.setSystemTime(as("2026-11-26", "17:00"));
  certo(await acoes.concluirSessao(s.id, 45000, "PIX"));
  expect(await acoes.cancelarSessao(s.id)).toMatchObject({ ok: false });
  semana = await dados.lerSemanaDeTattoo("2026-11-26");
  expect(semana.dias[3].sessoes[0]).toMatchObject({ concluida: true, valorCentavos: 45000 });
});

test("cancelar a única sessão devolve o orçamento pra conversa", async () => {
  const s = certo(await acoes.marcarSessao({ ...sessaoNova, pedido, sinalPago: true, valorCentavos: 30000 }));
  expect(await acoes.cancelarSessao(s.id)).toMatchObject({ ok: false }); // falta dizer quanto do sinal ficou
  certo(await acoes.cancelarSessao(s.id, { centavos: 10000, pagamento: "PIX" }));
  expect((await db.pedidoTattoo.findFirstOrThrow()).status).toBe("EM_CONVERSA");
  // Continua no histórico, mas libera o horário e some da agenda. No dinheiro fica só o sinal.
  expect((await dados.lerFicha("caio"))!).toMatchObject({ visitas: 0, historico: [{ id: s.id, tattoo: true, status: "CANCELADO_COM_SINAL" }] });
  expect((await dados.lerSemanaDeTattoo("2026-11-26")).dias[3].sessoes).toEqual([]);
  expect(await dados.lerFinanceiro("2026-11")).toMatchObject({
    faturado: 10000, previsto: 10000, sinais: 10000, tattoos: 0,
    porPessoa: [{ nome: "Emerson", centavos: 10000 }], porPagamento: [{ nome: "PIX", centavos: 10000 }],
  });
  expect(await acoes.cancelarSessao(s.id)).toMatchObject({ ok: false });
  const nova = certo(await acoes.marcarSessao({ ...sessaoNova, pedido }));
  certo(await acoes.cancelarSessao(nova.id)); // sem sinal, nada a dizer
  expect((await dados.lerFicha("caio"))!.historico.map((x) => x.status).toSorted()).toEqual(["CANCELADO", "CANCELADO_COM_SINAL"]);
});

test("clientes: busca, sumidos, última visita e ficha", async () => {
  await cria({ dia: "2026-09-01", status: "CONCLUIDO", formaPagamento: "PIX" });
  await cria({ dia: "2026-11-10", clienteId: "pedro", status: "CONCLUIDO", formaPagamento: "PLANO" });
  const nomes = async (p: Parameters<typeof dados.lerClientes>[0]) => (await dados.lerClientes(p)).clientes.map((c) => c.nome);
  expect(await nomes({ busca: "9271-55" })).toEqual(["Caio Nunes"]);
  expect(await nomes({ busca: "PEDRO" })).toEqual(["Pedro Silveira"]);
  expect(await nomes({ filtro: "sumidos" })).toEqual(["Caio Nunes"]);
  expect((await dados.lerClientes()).contagens).toEqual({ todos: 2, aniversario: 1, sumidos: 1, falta: 0 });
  await cria({ dia: "2026-11-27" }); // marcou de novo: não está sumido
  expect(await nomes({ filtro: "sumidos" })).toEqual([]);
  expect(await dados.lerFicha("pedro")).toMatchObject({ visitas: 1, costumaIrCom: "Guizzy", aniversario: "2026-11-26" });
  await db.cliente.create({ data: { nome: "João Ávila", whatsapp: "5553990001111" } });
  expect([await nomes({ busca: "joao av" }), await nomes({ busca: "JOÃO" }), await nomes({ busca: "%" })]).toEqual([["João Ávila"], ["João Ávila"], []]);
});

test("ficha: histórico junta corte e tattoo, com cancelado e falta", async () => {
  await cria({ dia: "2026-11-10", status: "CONCLUIDO", formaPagamento: "PIX" });
  await cria({ dia: "2026-11-12", status: "CANCELADO" });
  await cria({ dia: "2026-11-15", status: "FALTOU" });
  certo(await acoes.marcarSessao({ ...sessaoNova, pedido }));
  const { historico, visitas } = (await dados.lerFicha("caio"))!;
  expect(historico.map((x) => [x.tattoo, x.status])).toEqual([[true, "ESPERANDO_SINAL"], [false, "FALTOU"], [false, "CANCELADO"], [false, "CONCLUIDO"]]);
  expect(visitas).toBe(1);
});

test("salvar cliente: cria, edita e não deixa repetir WhatsApp", async () => {
  const novo = { nome: "João Vitor", whatsapp: "53994560021", aniversario: "29/02" };
  const { id } = certo(await acoes.salvarCliente(null, novo));
  certo(await acoes.salvarCliente(id, { ...novo, observacao: "Degradê baixo", faltas: 0 }));
  expect(await acoes.salvarCliente(id, { ...novo, whatsapp: "53992715530" })).toEqual({ ok: false, erro: "Esse WhatsApp já é de Caio Nunes." });
  expect(await acoes.salvarCliente(null, { ...novo, whatsapp: "53990000000", aniversario: "31/02" })).toMatchObject({ ok: false });
});

test("bloquear mostra quem já estava marcado e fecha o site", async () => {
  await cria({ dia: "2026-12-05", as: "14:15" });
  const b = { profissionalId: "guizzy", dia: "2026-12-05", das: "14:00", ate: "18:00", motivo: "curso" };
  expect(certo(await acoes.quemPega(b))).toHaveLength(1);
  const feito = certo(await acoes.bloquear(b));
  expect(feito.marcados[0].nome).toBe("Caio Nunes");
  certo(await acoes.bloquear({ profissionalId: "emerson", dia: "2026-12-05" }));
  await db.feriado.create({ data: { dia: "2026-12-05", nome: "Teste" } });
  const lista = await dados.lerBloqueiosEFeriados();
  const doGuizzy = lista.bloqueios.find((x) => x.profissionalId === "guizzy")!;
  expect(doGuizzy).toMatchObject({ criadoPor: "Guizzy", motivo: "curso", marcados: [{ nome: "Caio Nunes" }] });
  expect(lista.bloqueios.find((x) => x.profissionalId === "emerson")!.marcados).toEqual([]);
  expect(lista.feriados[0].marcados).toHaveLength(1);
  certo(await acoes.decidirFeriado("2026-12-05", true));
  expect((await dados.lerBloqueiosEFeriados()).feriados[0].marcados).toEqual([]);
  const { agendaDoProfissional } = await import("@/lib/horarios");
  const [dia] = await agendaDoProfissional(db, "guizzy", "corte", ["2026-12-05"]);
  expect(horas(dia.livres.map((x) => new Date(x))).at(-1)).toBe("11:15");
  certo(await acoes.desbloquear(feito.id));
  expect(await acoes.bloquear({ ...b, das: "18:00", ate: "14:00" })).toMatchObject({ ok: false });
});

test("feriado fica fechado no site até alguém abrir", async () => {
  await db.feriado.create({ data: { dia: "2026-12-08", nome: "Teste" } });
  const { agendaDoProfissional } = await import("@/lib/horarios");
  const livres = async () => (await agendaDoProfissional(db, "guizzy", "corte", ["2026-12-08"]))[0].livres.length;
  expect(await livres()).toBe(0);
  certo(await acoes.decidirFeriado("2026-12-08", true));
  expect(await livres()).toBe(11);
});

test("salvar a casa: vai tudo ou nada", async () => {
  await db.profissional.update({ where: { id: "emerson" }, data: { whatsapp: "5553981549676" } });
  const { servicos, planos, equipe } = await dados.lerCasa();
  const config = {
    semana: ["10:00", "20:00"] as [string, string], sabado: ["09:00", "18:00"] as [string, string], almocoInicio: "12:00", almocoFim: "13:00",
    antecedenciaMinDias: 0, janelaDias: 20, toleranciaMin: 10, faltasParaCobrar: 3, precisaAprovacao: false, sinalCentavos: 10000, parcelasMax: 3,
  };
  const novo = { nome: "Sobrancelha", duracaoMin: 10, precoCentavos: 1500, ativoSite: true };
  const caro = servicos.map((s) => ({ ...s, precoCentavos: 6000 }));
  expect(await acoes.salvarCasa({ config: { ...config, semana: ["20:00", "10:00"] }, servicos: caro, planos, equipe })).toMatchObject({ ok: false });
  expect(await acoes.salvarCasa({ config, servicos: [...caro, { ...novo, precoCentavos: -1 }], planos, equipe })).toMatchObject({ ok: false });
  expect((await dados.lerCasa()).servicos.map((s) => s.precoCentavos).sort()).toEqual([5000, 8000]);
  const com = (funcao: string, muda: object) => equipe.map((x) => (x.funcao === funcao ? { ...x, ...muda } : x));
  const salva = (equipe: Parameters<typeof acoes.salvarCasa>[0]["equipe"]) => acoes.salvarCasa({ config, servicos, planos, equipe });
  expect(await salva(com("TATUADOR", { whatsapp: "" }))).toMatchObject({ ok: false, erro: expect.stringContaining("WhatsApp do tatuador") });
  const marcado = await cria({ dia: "2026-11-26" });
  expect(await salva(com("BARBEIRO", { ativo: false }))).toMatchObject({ ok: false, erro: expect.stringContaining("ainda tem 1 na agenda") });
  await db.agendamento.delete({ where: { id: marcado.id } });
  const salvo = certo(await acoes.salvarCasa({ config, servicos: [...caro, novo], planos, equipe }));
  expect(salvo.servicos.every((x) => x.id)).toBe(true);
  const depois = await dados.lerCasa();
  expect(depois.servicos.map((s) => s.precoCentavos).sort()).toEqual([1500, 6000, 6000]);
  expect(depois.config).toMatchObject({ janelaDias: 20, whatsappCasa: "5553981028496", horarios: { 3: ["10:00", "20:00"] } });
});

test("financeiro: só concluído é faturado, plano não soma, compara até o mesmo dia", async () => {
  const pix = { status: "CONCLUIDO", formaPagamento: "PIX" } as const;
  await cria({ dia: "2026-10-20", ...pix, valorCentavos: 10000 });
  await cria({ dia: "2026-10-28", ...pix }); // depois do dia 24: fora da comparação
  await cria({ dia: "2026-11-03", ...pix, valorCentavos: 8000 });
  const v = { clienteId: "pedro", planoId: "p4", cortes: 4, valorCentavos: 15990, formaPagamento: "CREDITO" } as const;
  await db.vendaPlano.create({ data: { ...v, id: "v1", vendidoEm: as("2026-09-01", "10:00") } });
  await cria({ dia: "2026-11-10", status: "CONCLUIDO", formaPagamento: "PLANO", vendaPlanoId: "v1", clienteId: "pedro" });
  await cria({ dia: "2026-11-11", status: "FALTOU" });
  await cria({ dia: "2026-11-30" });
  const p = await db.pedidoTattoo.create({ data: { clienteId: "caio", ideia: "=1+1", localCorpo: "Mão", tamanho: "5", colorida: true, primeiraTattoo: false } });
  await db.sessaoTattoo.create({
    data: { pedidoId: p.id, profissionalId: "emerson", inicio: as("2026-11-23", "14:00"), fim: as("2026-11-23", "16:00"), concluida: true, valorCentavos: 4000, formaPagamento: "DINHEIRO" },
  });
  const f = await dados.lerFinanceiro("2026-11");
  expect(f).toMatchObject({ faturado: 12000, previsto: 17000, cortes: 2, tattoos: 1, faltas: 1 });
  expect(f.variacao).toBeCloseTo(0.2);
  expect(f.semanas.map((s) => [s.de.slice(8), s.ate.slice(8), s.faturado, s.previsto])).toEqual([
    ["02", "07", 8000, 0], ["09", "14", 0, 0], ["16", "21", 0, 0], ["23", "28", 4000, 0], ["30", "30", 0, 5000],
  ]);
  expect(f.porPessoa).toEqual([{ nome: "Guizzy", centavos: 8000 }, { nome: "Emerson", centavos: 4000 }]);
  expect(f.porPagamento).toEqual([{ nome: "PIX", centavos: 8000 }, { nome: "DINHEIRO", centavos: 4000 }]);
  const csv = await dados.lerPlanilha("2026-11");
  expect(csv).toContain(`"'=1+1"`);
  expect(csv).toContain('"03/11/2026";"10:00";"cabelo";"Caio Nunes";"Corte";"Guizzy";"concluído";"pix";"80,00"');
});
