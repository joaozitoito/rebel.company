import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { lerDia } from "@/lib/painel/comum";
import { lerAgendaDoDia, lerPendentes } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import Topo from "../Topo";
import Agenda from "./Agenda";
import * as s from "../../ui";

export default function CabeloPage({ searchParams }: PageProps<"/painel/cabelo">) {
  return (
    <>
      <Topo titulo="Agenda · cabelo">
        <span className={s.soCelular}>toque num horário livre pra marcar</span>
        <span className={s.soComputador}>
          Toque num espaço vazio pra marcar alguém · toque num horário pra ver ou editar
        </span>
      </Topo>
      <Suspense fallback={<p className={s.vazio}>Abrindo a agenda…</p>}>
        <Dia searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Dia({ searchParams }: Pick<PageProps<"/painel/cabelo">, "searchParams">) {
  await exigeUsuario();
  const agora = new Date();
  const hoje = diaLocal(agora);
  const { dia } = await searchParams;
  const [agenda, pendentes] = await Promise.all([lerAgendaDoDia(diaDoEndereco(dia) ?? hoje), lerPendentes()]);
  return <Agenda {...agenda} pendentes={pendentes} agora={agora} hoje={hoje} />;
}

function diaDoEndereco(bruto: unknown) {
  try {
    return lerDia(bruto);
  } catch {
    return null; // endereço torto abre em hoje
  }
}
