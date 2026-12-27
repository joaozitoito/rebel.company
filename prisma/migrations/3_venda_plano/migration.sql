-- DropForeignKey
ALTER TABLE "Cliente" DROP CONSTRAINT "Cliente_planoId_fkey";

-- AlterTable
ALTER TABLE "Agendamento" ADD COLUMN     "vendaPlanoId" TEXT;

-- AlterTable
ALTER TABLE "Cliente" DROP COLUMN "planoId";

-- CreateTable
CREATE TABLE "VendaPlano" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "planoId" TEXT NOT NULL,
    "cortes" INTEGER NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "formaPagamento" "FormaPagamento" NOT NULL,
    "vendidoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VendaPlano_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VendaPlano_clienteId_idx" ON "VendaPlano"("clienteId");

-- CreateIndex
CREATE INDEX "VendaPlano_vendidoEm_idx" ON "VendaPlano"("vendidoEm");

-- AddForeignKey
ALTER TABLE "VendaPlano" ADD CONSTRAINT "VendaPlano_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendaPlano" ADD CONSTRAINT "VendaPlano_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "Plano"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_vendaPlanoId_fkey" FOREIGN KEY ("vendaPlanoId") REFERENCES "VendaPlano"("id") ON DELETE SET NULL ON UPDATE CASCADE;

