-- CreateEnum
CREATE TYPE "TipoImagem" AS ENUM ('REFERENCIA', 'ARTE');

-- CreateTable
CREATE TABLE "ImagemTattoo" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tipo" "TipoImagem" NOT NULL,
    "jpeg" BYTEA NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImagemTattoo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImagemTattoo_pedidoId_idx" ON "ImagemTattoo"("pedidoId");

-- AddForeignKey
ALTER TABLE "ImagemTattoo" ADD CONSTRAINT "ImagemTattoo_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "PedidoTattoo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

