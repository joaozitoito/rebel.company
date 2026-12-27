-- AlterEnum
ALTER TYPE "FormaPagamento" ADD VALUE 'PLANO';

-- AlterTable
ALTER TABLE "Bloqueio" ADD COLUMN     "criadoPor" TEXT;

-- AlterTable
ALTER TABLE "ConfigCasa" ADD COLUMN     "parcelasMax" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "precisaAprovacao" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sinalCentavos" INTEGER;

-- AlterTable
ALTER TABLE "PedidoTattoo" ADD COLUMN     "sessoesTotal" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Plano" ADD COLUMN     "cortes" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "SessaoTattoo" ADD COLUMN     "concluida" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "formaPagamento" "FormaPagamento",
ADD COLUMN     "profissionalId" TEXT NOT NULL,
ADD COLUMN     "valorCentavos" INTEGER;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "tentativas" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "travadoAte" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Feriado" (
    "dia" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "abre" BOOLEAN,

    CONSTRAINT "Feriado_pkey" PRIMARY KEY ("dia")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "tokenHash" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateIndex
CREATE INDEX "SessaoTattoo_inicio_idx" ON "SessaoTattoo"("inicio");

-- AddForeignKey
ALTER TABLE "SessaoTattoo" ADD CONSTRAINT "SessaoTattoo_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "Profissional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Planos que já existem: "4 cortes por mês" -> 4
UPDATE "Plano" SET "cortes" = COALESCE(substring("inclui" from '^\d+')::int, 0);

-- Feriado sai de Bloqueio e vira tabela própria. Continua fechado até alguém decidir abrir; o seed põe o nome.
INSERT INTO "Feriado" ("dia", "nome", "abre")
  SELECT DISTINCT to_char("inicio" AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD'), 'Feriado', false
  FROM "Bloqueio" WHERE "profissionalId" IS NULL AND "motivo" = 'Feriado';
DELETE FROM "Bloqueio" WHERE "profissionalId" IS NULL AND "motivo" = 'Feriado';

-- Um tatuador não tem duas sessões ao mesmo tempo.
ALTER TABLE "SessaoTattoo" ADD CONSTRAINT "SessaoTattoo_fim_depois_inicio" CHECK ("fim" > "inicio");
ALTER TABLE "SessaoTattoo" ADD CONSTRAINT "SessaoTattoo_sem_sobreposicao"
  EXCLUDE USING gist ("profissionalId" WITH =, tstzrange("inicio", "fim", '[)') WITH &&);
