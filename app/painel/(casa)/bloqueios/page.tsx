import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { lerBloqueiosEFeriados } from "@/lib/painel/dados";
import Topo from "../Topo";
import Bloqueios from "./Bloqueios";
import * as s from "../../ui";

export default function BloqueiosPage() {
  return (
    <>
      <Topo titulo="Bloqueios e folgas">Fecha a agenda: ninguém marca nesses horários pelo site</Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Abrindo os bloqueios…</p>}>
        <Lista />
      </Suspense>
    </>
  );
}

async function Lista() {
  const tudo = await lerBloqueiosEFeriados();
  return <Bloqueios {...tudo} hoje={diaLocal(new Date())} />;
}
