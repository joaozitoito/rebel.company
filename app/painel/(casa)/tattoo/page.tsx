import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { doEndereco, lerDia } from "@/lib/painel/comum";
import { lerOrcamentos, lerSemanaDeTattoo } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import Topo from "../Topo";
import Tattoo from "./Tattoo";
import * as s from "../../ui";

export default function TattooPage({ searchParams }: PageProps<"/painel/tattoo">) {
  return (
    <>
      <Topo titulo="Agenda · tattoo">
        <span className={s.soCelular}>semana e orçamentos</span>
        <span className={s.soComputador}>As tattoos marcadas na semana e os pedidos de orçamento do site</span>
      </Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Abrindo as tattoos…</p>}>
        <Semana searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Semana({ searchParams }: Pick<PageProps<"/painel/tattoo">, "searchParams">) {
  await exigeUsuario();
  const agora = new Date();
  const hoje = diaLocal(agora);
  const { dia: bruto, sessao } = await searchParams;
  const dia = doEndereco(lerDia, bruto) ?? hoje;
  const [semana, quadro] = await Promise.all([lerSemanaDeTattoo(dia), lerOrcamentos()]);
  return <Tattoo key={String(sessao)} {...semana} sessao={sessao} quadro={quadro} agora={agora} hoje={hoje} />;
}
