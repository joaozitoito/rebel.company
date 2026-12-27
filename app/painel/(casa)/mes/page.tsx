import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { doEndereco, lerMes } from "@/lib/painel/comum";
import { lerAgendaDoMes, lerFinanceiro } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import Topo from "../Topo";
import Mes from "./Mes";
import * as s from "../../ui";

export default function MesPage({ searchParams }: PageProps<"/painel/mes">) {
  return (
    <>
      <Topo titulo="Agenda · mês">
        <span className={s.soCelular}>toque num dia pra ver os detalhes</span>
        <span className={s.soComputador}>O mês todo de cabelo e tatuagem. Veja rápido quais dias ainda têm horário livre.</span>
      </Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Abrindo o mês…</p>}>
        <DoMes searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DoMes({ searchParams }: Pick<PageProps<"/painel/mes">, "searchParams">) {
  await exigeUsuario();
  const agora = new Date();
  const hoje = diaLocal(agora);
  const mes = doEndereco(lerMes, (await searchParams).mes) ?? hoje.slice(0, 7);
  const [agenda, { faturado, previsto }] = await Promise.all([lerAgendaDoMes(mes), lerFinanceiro(mes)]);
  return <Mes key={mes} {...agenda} faturado={faturado} previsto={previsto} agora={agora} hoje={hoje} />;
}
