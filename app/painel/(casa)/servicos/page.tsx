import { Suspense } from "react";
import { lerCasa } from "@/lib/painel/dados";
import Topo from "../Topo";
import Servicos from "./Servicos";
import * as s from "../../ui";

export default function ServicosPage() {
  return (
    <>
      <Topo titulo="Serviços & preços">O que muda aqui aparece no site na hora</Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Abrindo a tabela da casa…</p>}>
        <Tabela />
      </Suspense>
    </>
  );
}

async function Tabela() {
  return <Servicos casa={await lerCasa()} />;
}
