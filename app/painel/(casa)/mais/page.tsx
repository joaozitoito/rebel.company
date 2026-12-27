import { sair } from "../../acoes";
import { CASA } from "../menu";
import Navegacao from "../Navegacao";
import Topo from "../Topo";
import * as s from "../../ui";

export default function MaisPage() {
  return (
    <>
      <Topo titulo="Mais">tudo da casa</Topo>
      <div className={s.conteudo}>
        <nav aria-label="Casa" className="flex flex-col divide-y divide-tinta/15 border-[1.5px] border-tinta bg-papel-claro [&>*]:min-h-[60px] [&>*]:px-4 [&>*]:text-base [&>*]:font-semibold [&>*]:text-tinta [&>[data-breve]]:text-tinta/40 [&>[data-breve]]:after:text-xs [&>[data-breve]]:after:font-normal [&>[data-breve]]:after:content-['em_breve']">
          <Navegacao itens={CASA} />
        </nav>
        <form action={sair}>
          <button className={s.linkVermelho}>Sair do painel</button>
        </form>
      </div>
    </>
  );
}
