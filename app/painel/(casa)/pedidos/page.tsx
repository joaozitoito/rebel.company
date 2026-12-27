import { Suspense } from "react";
import { diaLocal } from "@/lib/horarios";
import { lerPendentes } from "@/lib/painel/dados";
import Pedidos from "../Pedidos";
import Topo from "../Topo";
import * as s from "../../ui";

export default function PedidosPage() {
  return (
    <>
      <Topo titulo="Pra aprovar">pedidos de corte feitos pelo site</Topo>
      <div className={s.conteudo}>
        <p className="text-sm text-tinta-suave">O cliente só recebe a confirmação no WhatsApp depois que alguém aprova aqui.</p>
        <Suspense fallback={<p className={s.vazio}>Abrindo os pedidos…</p>}>
          <Lista />
        </Suspense>
        <p className={s.nota}>Pedidos de tattoo ficam na aba Tattoo.</p>
      </div>
    </>
  );
}

async function Lista() {
  const pendentes = await lerPendentes();
  const agora = new Date();
  return <Pedidos pendentes={pendentes} agora={agora} hoje={diaLocal(agora)} />;
}
