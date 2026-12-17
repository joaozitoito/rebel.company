-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Funcao" AS ENUM ('BARBEIRO', 'TATUADOR');

-- CreateEnum
CREATE TYPE "StatusAgendamento" AS ENUM ('PENDENTE', 'CONFIRMADO', 'CONCLUIDO', 'CANCELADO', 'RECUSADO', 'FALTOU');

-- CreateEnum
CREATE TYPE "Origem" AS ENUM ('SITE', 'WHATSAPP', 'LIGOU', 'PRESENCIAL');

-- CreateEnum
CREATE TYPE "FormaPagamento" AS ENUM ('PIX', 'DINHEIRO', 'DEBITO', 'CREDITO');

-- CreateEnum
CREATE TYPE "StatusPedidoTattoo" AS ENUM ('NOVO', 'EM_CONVERSA', 'ESPERANDO_SINAL', 'MARCADO');

-- CreateTable
CREATE TABLE "Profissional" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "funcao" "Funcao" NOT NULL,
    "whatsapp" TEXT,
    "instagram" TEXT,
    "diasTrabalho" INTEGER[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Profissional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Servico" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "duracaoMin" INTEGER NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "ativoSite" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plano" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "inclui" TEXT NOT NULL,
    "precoCentavos" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Plano_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "aniversarioDia" INTEGER,
    "aniversarioMes" INTEGER,
    "observacao" TEXT,
    "faltas" INTEGER NOT NULL DEFAULT 0,
    "planoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agendamento" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "status" "StatusAgendamento" NOT NULL DEFAULT 'PENDENTE',
    "origem" "Origem" NOT NULL DEFAULT 'SITE',
    "formaPagamento" "FormaPagamento",
    "valorCentavos" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agendamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bloqueio" (
    "id" TEXT NOT NULL,
    "profissionalId" TEXT,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "motivo" TEXT,

    CONSTRAINT "Bloqueio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PedidoTattoo" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "ideia" TEXT NOT NULL,
    "fotoUrl" TEXT,
    "localCorpo" TEXT NOT NULL,
    "tamanho" TEXT NOT NULL,
    "colorida" BOOLEAN NOT NULL,
    "primeiraTattoo" BOOLEAN NOT NULL,
    "status" "StatusPedidoTattoo" NOT NULL DEFAULT 'NOVO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PedidoTattoo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessaoTattoo" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3) NOT NULL,
    "sinalPago" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SessaoTattoo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigCasa" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "horarios" JSONB NOT NULL,
    "almocoInicio" TEXT NOT NULL,
    "almocoFim" TEXT NOT NULL,
    "intervaloSlotsMin" INTEGER NOT NULL DEFAULT 45,
    "antecedenciaMinDias" INTEGER NOT NULL DEFAULT 1,
    "janelaDias" INTEGER NOT NULL DEFAULT 30,
    "toleranciaMin" INTEGER NOT NULL DEFAULT 5,
    "faltasParaCobrar" INTEGER NOT NULL DEFAULT 2,
    "whatsappCasa" TEXT NOT NULL,

    CONSTRAINT "ConfigCasa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Profissional_nome_key" ON "Profissional"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Servico_nome_key" ON "Servico"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Plano_nome_key" ON "Plano"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_whatsapp_key" ON "Cliente"("whatsapp");

-- CreateIndex
CREATE INDEX "Agendamento_profissionalId_inicio_idx" ON "Agendamento"("profissionalId", "inicio");

-- CreateIndex
CREATE INDEX "Bloqueio_inicio_idx" ON "Bloqueio"("inicio");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- AddForeignKey
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "Plano"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "Profissional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "Servico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bloqueio" ADD CONSTRAINT "Bloqueio_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "Profissional"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoTattoo" ADD CONSTRAINT "PedidoTattoo_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessaoTattoo" ADD CONSTRAINT "SessaoTattoo_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "PedidoTattoo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Regra de negócio: um profissional não tem dois agendamentos ativos sobrepostos.
-- PENDENTE conta (pedido do site segura o horário); recusar/cancelar libera o slot.
-- No insert concorrente o segundo leva erro 23P01 -> tela "Opa, esse horário voou".
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_fim_depois_inicio" CHECK ("fim" > "inicio");

ALTER TABLE "Agendamento" ADD CONSTRAINT "Agendamento_sem_sobreposicao"
  EXCLUDE USING gist ("profissionalId" WITH =, tstzrange("inicio", "fim", '[)') WITH &&)
  WHERE ("status" IN ('PENDENTE', 'CONFIRMADO'));
