import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { doEndereco, lerMes } from "@/lib/painel/comum";
import { lerFinanceiro } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import Topo from "../Topo";
import Financeiro from "./Financeiro";
import * as s from "../../ui";

export default function FinanceiroPage({ searchParams }: PageProps<"/painel/financeiro">) {
  return (
    <>
      <Topo titulo="Financeiro">Conta quando o atendimento é concluído</Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Somando o mês…</p>}>
        <DoMes searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DoMes({ searchParams }: Pick<PageProps<"/painel/financeiro">, "searchParams">) {
  await exigeUsuario();
  const mesAtual = diaLocal(new Date()).slice(0, 7);
  const mes = doEndereco(lerMes, (await searchParams).mes) ?? mesAtual;
  return <Financeiro {...await lerFinanceiro(mes)} mesAtual={mesAtual} />;
}
