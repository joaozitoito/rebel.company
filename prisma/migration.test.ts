// Roda a migration de verdade num Postgres em memória (PGlite) e testa as regras que vivem no banco.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { beforeAll, describe, expect, it } from "vitest";

const sql = readFileSync(new URL("../netlify/database/migrations/00_init/migration.sql", import.meta.url), "utf8");
let pg: PGlite;
let n = 0;

const marcar = (prof: string, ini: string, fim: string, status = "PENDENTE") =>
  pg.query(
    `INSERT INTO "Agendamento" (id, "clienteId", "profissionalId", "servicoId", inicio, fim, status)
     VALUES ($1, 'c1', $2, 's1', $3, $4, $5::"StatusAgendamento")`,
    [`a${++n}`, prof, `2027-01-05T${ini}:00-03:00`, `2027-01-05T${fim}:00-03:00`, status],
  );

beforeAll(async () => {
  pg = new PGlite({ extensions: { btree_gist } });
  await pg.exec(sql);
  await pg.exec(`
    INSERT INTO "Profissional" (id, nome, funcao) VALUES ('guizzy', 'Guizzy', 'BARBEIRO'), ('outro', 'Outro', 'BARBEIRO');
    INSERT INTO "Cliente" (id, nome, whatsapp) VALUES ('c1', 'Fulano', '5553999999999');
    INSERT INTO "Servico" (id, nome, "duracaoMin", "precoCentavos") VALUES ('s1', 'Corte', 45, 5000);
  `);
}, 60_000); // subir o Postgres em memória passa de 10s com a máquina ocupada

describe("restrição de sobreposição no banco", () => {
  it("pendente segura o horário: o segundo pedido no mesmo slot é recusado (23P01)", async () => {
    await marcar("guizzy", "10:00", "10:45");
    await expect(marcar("guizzy", "10:30", "11:15", "CONFIRMADO")).rejects.toMatchObject({ code: "23P01" });
  });

  it("horário encostado (fim = início) é permitido", async () => {
    await expect(marcar("guizzy", "10:45", "11:30")).resolves.toBeDefined();
  });

  it("outro profissional pode no mesmo horário", async () => {
    await expect(marcar("outro", "10:00", "10:45")).resolves.toBeDefined();
  });

  it("recusar libera o slot", async () => {
    await marcar("guizzy", "15:00", "15:45");
    await pg.query(`UPDATE "Agendamento" SET status = 'RECUSADO' WHERE inicio = '2027-01-05T15:00:00-03:00'`);
    await expect(marcar("guizzy", "15:00", "15:45")).resolves.toBeDefined();
  });

  it("concluído/faltou não bloqueia, mas não dá pra reativar por cima de outro ativo", async () => {
    await marcar("guizzy", "16:00", "16:45", "FALTOU");
    await marcar("guizzy", "16:00", "16:45");
    await expect(
      pg.query(`UPDATE "Agendamento" SET status = 'CONFIRMADO' WHERE status = 'FALTOU'`),
    ).rejects.toMatchObject({ code: "23P01" });
  });

  it("fim antes do início é recusado", async () => {
    await expect(marcar("guizzy", "18:00", "17:00")).rejects.toMatchObject({ code: "23514" });
  });

  it("whatsapp do cliente é único", async () => {
    await expect(
      pg.exec(`INSERT INTO "Cliente" (id, nome, whatsapp) VALUES ('c2', 'Outro', '5553999999999')`),
    ).rejects.toMatchObject({ code: "23505" });
  });
});
