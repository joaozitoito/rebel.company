-- CreateTable
CREATE TABLE "SessaoDesmarcada" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "sinalPago" BOOLEAN NOT NULL,
    "valorCentavos" INTEGER,
    "desmarcadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessaoDesmarcada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SessaoDesmarcada_pedidoId_idx" ON "SessaoDesmarcada"("pedidoId");

-- AddForeignKey
ALTER TABLE "SessaoDesmarcada" ADD CONSTRAINT "SessaoDesmarcada_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "PedidoTattoo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessaoDesmarcada" ADD CONSTRAINT "SessaoDesmarcada_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "Profissional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

