import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Header from "@/components/Header";
import { db } from "@/lib/db";
import { agendaDoProfissional } from "@/lib/horarios";
import AgendarForm from "./AgendarForm";
import Muro from "./Muro";
import s from "./agendar.module.css";

export const metadata: Metadata = { title: "Agendar corte · Rebel" };

export default function AgendarPage() {
  return (
    <>
      <Header />
      <Muro palavra="Corte">
        <h1 className={s.titulo}>Agendar corte</h1>
        <p className={s.subtitulo}>
          <span className={s.soDesktop}>três passos e pronto, </span>menos de um minuto
        </p>
        <Suspense fallback={<p className={s.carregandoPagina}>Abrindo a agenda…</p>}>
          <Formulario />
        </Suspense>
      </Muro>
    </>
  );
}

async function Formulario() {
  await connection(); // horários mudam a cada pedido: sempre na hora
  const [servicos, barbeiros, config] = await Promise.all([
    // shortcut: cuid cresce com o tempo, então id = ordem do seed; quando o painel reordenar, criar campo "ordem".
    db.servico.findMany({ where: { ativoSite: true }, orderBy: { id: "asc" } }),
    db.profissional.findMany({ where: { funcao: "BARBEIRO", ativo: true }, orderBy: { nome: "asc" } }),
    db.configCasa.findUniqueOrThrow({ where: { id: 1 } }),
  ]);
  const agenda =
    servicos[0] && barbeiros[0] ? await agendaDoProfissional(db, barbeiros[0].id, servicos[0].id) : [];

  return (
    <AgendarForm
      servicos={servicos.map(({ id, nome, duracaoMin, precoCentavos }) => ({ id, nome, duracaoMin, precoCentavos }))}
      barbeiros={barbeiros.map(({ id, nome }) => ({ id, nome }))}
      agendaInicial={agenda}
      toleranciaMin={config.toleranciaMin}
      faltasParaCobrar={config.faltasParaCobrar}
      janelaDias={config.janelaDias}
      antecedenciaMinDias={config.antecedenciaMinDias}
    />
  );
}
