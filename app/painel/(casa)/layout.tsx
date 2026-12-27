/* eslint-disable @next/next/no-img-element -- logo em SVG */
import { type ReactNode, Suspense } from "react";
import { lerContadores } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import { sair } from "../acoes";
import { ABAS, AGENDA, CASA, type Item } from "./menu";
import Navegacao, { Atualiza } from "./Navegacao";
import * as s from "../ui";

export default function CasaLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh pb-[88px] lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:pb-0">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-tinta px-4 py-6 text-papel lg:flex">
        <img src="/rebel/home/logo-papel.svg" alt="Rebel" className="mx-auto mt-1 h-auto w-[129px]" />
        <p className="mt-1.5 pb-[18px] text-center text-[10px] font-semibold tracking-[0.02em] text-[#d9ccb2] uppercase">painel da casa</p>
        <nav aria-label="Painel" className="flex flex-col gap-1">
          <p className="px-3.5 pt-3.5 pb-1 text-[10px] font-semibold tracking-[0.02em] text-[#d9ccb2]/70 uppercase">Agenda</p>
          <ComContas itens={AGENDA} />
          <p className="px-3.5 pt-1.5 text-[11px] text-[#d9ccb2]/75"><span className="text-ambar">●</span> número amarelo = pedidos esperando aprovação</p>
          <p className="px-3.5 pt-3.5 pb-1 text-[10px] font-semibold tracking-[0.02em] text-[#d9ccb2]/70 uppercase">Casa</p>
          <Navegacao itens={CASA} />
        </nav>
        <Suspense>
          <Pessoa />
        </Suspense>
      </aside>
      <main className="min-w-0">{children}</main>
      <nav aria-label="Abas" className="fixed inset-x-0 bottom-0 z-10 flex h-[calc(72px+var(--selo))] bg-tinta pt-1 pb-[calc(max(18px,env(safe-area-inset-bottom))+var(--selo))] lg:hidden">
        <ComContas itens={ABAS} abas />
      </nav>
      <Atualiza />
    </div>
  );
}

function ComContas(p: { itens: Item[]; abas?: boolean }) {
  return (
    <Suspense fallback={<Navegacao {...p} />}>
      <Contado {...p} />
    </Suspense>
  );
}
async function Contado(p: { itens: Item[]; abas?: boolean }) {
  return <Navegacao {...p} contas={await lerContadores()} />;
}

async function Pessoa() {
  const { nome } = await exigeUsuario();
  return (
    <div className="mt-auto flex items-center gap-2.5 px-2.5 pt-6 text-[13px] [&_b]:block [&_b]:font-semibold [&_small]:text-[11px] [&_small]:text-fita">
      <span className={s.avatar} aria-hidden>
        {nome[0]}
      </span>
      <div>
        <b>{nome}</b>
        <small>admin</small>
      </div>
      <form action={sair}>
        <button className="p-2 text-xs text-fita underline">sair</button>
      </form>
    </div>
  );
}
