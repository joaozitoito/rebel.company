-- Nº sequencial da comanda (mostrado ao cliente e no painel)
ALTER TABLE "Agendamento" ADD COLUMN "numero" SERIAL NOT NULL;

CREATE UNIQUE INDEX "Agendamento_numero_key" ON "Agendamento"("numero");
