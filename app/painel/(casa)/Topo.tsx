import { type ReactNode, Suspense } from "react";
import { exigeUsuario } from "@/lib/sessao";
import * as s from "../ui";

/** Título da tela: barra escura no celular, solto na página no computador. */
export default function Topo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-2.5 bg-tinta px-4 py-3.5 text-papel lg:bg-transparent lg:px-8 lg:pt-7 lg:pb-5 lg:text-tinta [&_h1]:font-serifa [&_h1]:text-[22px] [&_h1]:leading-[0.95] [&_h1]:font-black lg:[&_h1]:text-[34px] [&_p]:text-xs [&_p]:text-fita lg:[&_p]:mt-1 lg:[&_p]:text-[13px] lg:[&_p]:text-tinta-suave">
      <div>
        <h1>{titulo}</h1>
        <p>{children}</p>
      </div>
      <Suspense>
        <Inicial />
      </Suspense>
    </header>
  );
}

async function Inicial() {
  const { nome } = await exigeUsuario();
  return (
    <span className={`${s.avatar} ${s.soCelular}`} aria-hidden>
      {nome[0]}
    </span>
  );
}
